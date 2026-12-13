"""Runs every test: python testes/rodar.py [fila i18n mesa extensao voz]

Uses its own server on port 8799 and simulated ChatGPT pages on port 8789.
It does not access your account, use any quota or touch saved conversations.
"""
import subprocess
import sys
import threading
from http.server import ThreadingHTTPServer
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.dont_write_bytecode = True
sys.path.insert(0, str(HERE.parent))
import dueto

dueto.PORT, dueto.HOST, dueto.ORIGIN = 8799, "127.0.0.1:8799", "http://127.0.0.1:8799"
(HERE / "capturas").mkdir(exist_ok=True)
failed = []
for name in sys.argv[1:] or ["fila", "i18n", "mesa", "extensao", "voz"]:
    print("==", name, flush=True)
    if name == "fila":
        command = [sys.executable, "-B", "fila.py"]
    else:
        command = ["node", name + ".cjs"]
    # A fresh server per test, because the extension test ends by shutting its own down.
    dueto.BRIDGE = dueto.Ponte()
    with ThreadingHTTPServer(("127.0.0.1", dueto.PORT), dueto.Handler) as server:
        server.daemon_threads = True
        threading.Thread(target=server.serve_forever, daemon=True).start()
        if subprocess.run(command, cwd=HERE, timeout=400).returncode:
            failed.append(name)
        server.shutdown()
print("Failed: " + ", ".join(failed) if failed else "All good.")
sys.exit(bool(failed))
