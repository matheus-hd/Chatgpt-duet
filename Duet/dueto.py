"""Dueto local server: serves the pages in site/ and answers /api. Requires Python 3.10+.

GET  /api/models         available models
GET  /api/web/status     which bridge sides are connected
GET  /api/web/setup      extension folder and version
POST /api/turn           asks for the next speech
POST /api/web/<action>   bridge to the tabs (see ponte.py) and shutdown
"""
import json
from pathlib import Path
import subprocess
import sys
import threading
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from modelos import catalog, reply
from ponte import Ponte, Problem

ROOT = Path(__file__).resolve().parent
PORT = 8766 if "--side-by-side" in sys.argv else 8765
HOST = f"127.0.0.1:{PORT}"
ORIGIN = f"http://{HOST}"
BRIDGE = Ponte()
SITE = ROOT / "site"
MIME = {".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml"}
# Only what is in site/ is served. Restart the server after creating a new file.
ASSETS = {"/" + f.relative_to(SITE).as_posix(): f for f in SITE.rglob("*") if f.suffix in MIME}
ASSETS |= {"/": SITE / "index.html", "/ponte": SITE / "ponte.html"}


class Handler(BaseHTTPRequestHandler):
    def send_data(self, status, content, mime):
        self.send_response(status)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(content)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Security-Policy", "default-src 'self'; style-src 'self'; img-src 'self' data:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'")
        self.end_headers()
        self.wfile.write(content)

    def as_json(self, status, obj):
        self.send_data(status, json.dumps(obj, ensure_ascii=False).encode(), "application/json; charset=utf-8")

    def do_GET(self):
        if self.headers.get("Host") != HOST:
            return self.as_json(403, {"error": "Invalid host."})
        if self.path == "/api/models":
            return self.as_json(200, catalog())
        if self.path == "/api/web/status":
            return self.as_json(200, BRIDGE.status())
        if self.path == "/api/web/setup":
            manifest = json.loads((ROOT / "extensao" / "manifest.json").read_text(encoding="utf8"))
            return self.as_json(200, {"folder": str(ROOT / "extensao"), "version": manifest["version"]})
        file = ASSETS.get(self.path)
        if not file:
            return self.as_json(404, {"error": "Not found."})
        self.send_data(200, file.read_bytes(), MIME[file.suffix] + "; charset=utf-8")

    def do_POST(self):
        # Blocks requests coming from other sites open in the browser.
        if self.headers.get("Host") != HOST or self.headers.get("Origin") != ORIGIN:
            return self.as_json(403, {"error": "Invalid origin."})
        web_actions = ("connect", "disconnect", "poll", "result", "shutdown", "speak", "hush")
        action = self.path.removeprefix("/api/web/")
        if self.path != "/api/turn" and action not in web_actions:
            return self.as_json(404, {"error": "Not found."})
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if not 0 < size <= 2_000_000:
                raise Problem("The conversation is too long. Start a new one.")
            body = json.loads(self.rfile.read(size))
            if not isinstance(body, dict):
                raise Problem("Invalid request.")
            if self.path == "/api/turn":
                result = reply(body, BRIDGE)
            elif action == "speak":
                result = BRIDGE.speak(body)
            elif action == "hush":
                result = BRIDGE.hush()
            elif action == "shutdown":
                BRIDGE.close()
                # The bridges and the waiting turn get their answer before the process exits.
                threading.Timer(1, self.server.shutdown).start()
                result = {}
            else:
                result = BRIDGE.command(action, body)
            self.as_json(200, result)
        except subprocess.TimeoutExpired:
            self.as_json(504, {"error": "The model took too long to reply. Try again or change the model."})
        except ConnectionError:
            pass  # the page was closed or reloaded while waiting
        except (ValueError, OSError) as exc:
            self.as_json(400, {"error": str(exc), "values": getattr(exc, "values", {})})

    def log_message(self, *_):
        pass


if __name__ == "__main__":
    server = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    print(f"Dueto at {ORIGIN}. Ctrl+C stops the server.", flush=True)
    if "--no-browser" not in sys.argv:
        threading.Timer(0.4, lambda: webbrowser.open(ORIGIN)).start()
    server.serve_forever()
