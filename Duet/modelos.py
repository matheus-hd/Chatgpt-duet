"""Model connections: installed Codex, OpenAI API and ChatGPT tabs."""
import glob
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen
from ponte import Problem

INSTRUCTIONS = ("You are taking part in a conversation. Reply to the last message you received, in the "
                "language of the conversation, only with your own line. Take your previous messages "
                "into account. Be concise, move the subject forward and avoid repetition. "
                "Your only task is to talk through text.")
NO_WINDOW = getattr(subprocess, "CREATE_NO_WINDOW", 0)
CODEX = shutil.which("codex.exe") or shutil.which("codex")
if not CODEX and os.name == "nt":
    # Windows blocks listing WindowsApps outside Codex; the user's copy covers that case.
    candidates = sorted(glob.glob(os.path.expandvars(r"%LOCALAPPDATA%\OpenAI\Codex\bin\*\codex.exe")), key=os.path.getmtime)
    candidates += sorted(glob.glob(r"C:\Program Files\WindowsApps\OpenAI.Codex_*\app\resources\codex.exe"))
    CODEX = candidates[-1] if candidates else None


def openai(path, payload=None):
    """Calls the OpenAI API. The key comes only from the environment and is never saved."""
    key = os.getenv("OPENAI_API_KEY")
    if not key:
        raise Problem("Set OPENAI_API_KEY in the environment and restart Dueto.")
    req = Request("https://api.openai.com/v1/" + path,
                  data=json.dumps(payload).encode() if payload is not None else None,
                  headers={"Authorization": "Bearer " + key, "Content-Type": "application/json"})
    try:
        with urlopen(req, timeout=120) as res:
            return json.load(res)
    except HTTPError as exc:
        raise Problem({
            401: "OpenAI ({code}). Check the API key.",
            429: "OpenAI ({code}). Check the quota or try again later.",
            403: "OpenAI ({code}). Check your access to the model.",
            400: "OpenAI ({code}). Check the model and the size of the conversation.",
            404: "OpenAI ({code}). Choose another model from your account.",
        }.get(exc.code, "OpenAI ({code}). Try again."), code=exc.code) from exc
    except URLError as exc:
        raise Problem("Could not reach OpenAI. Check your network.") from exc


def catalog():
    """Models shown in the room's selector, with notes about anything missing: [phrase, values]."""
    options, notes = [], []
    if CODEX:
        try:
            raw = subprocess.run([CODEX, "debug", "models"], capture_output=True, timeout=20,
                                 check=True, creationflags=NO_WINDOW)
            models = json.loads(raw.stdout)["models"]
            options.extend({"source": "codex", "id": m["slug"], "name": m.get("display_name") or m["slug"]}
                           for m in models if m.get("visibility") == "list")
        except (OSError, ValueError, KeyError, subprocess.SubprocessError):
            notes.append(["Codex catalogue unavailable. Check the installation and the login."])
    else:
        notes.append(["To use Codex automatically, install the CLI and run codex login."])
    if os.getenv("OPENAI_API_KEY"):
        try:
            for m in sorted(openai("models")["data"], key=lambda m: m["id"]):
                name = m["id"]
                if re.match(r"^(gpt-|chatgpt-|o[1-9]|ft:)", name) and not re.search(
                        r"audio|realtime|image|transcribe|search-preview|tts|embedding", name):
                    options.append({"source": "api", "id": name, "name": name})
        except (ValueError, KeyError) as exc:
            notes.append([str(exc), getattr(exc, "values", {})])
    return {"models": options, "notes": notes, "api": bool(os.getenv("OPENAI_API_KEY"))}


def reply(body, bridge):
    """Produces the next speech. body: {source, model, messages, side, room}."""
    source, model, messages = body.get("source"), body.get("model"), body.get("messages")
    if not isinstance(model, str) or not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_.:/-]{0,180}", model):
        raise Problem("Invalid model.")
    if not isinstance(messages, list) or not messages or any(
        not isinstance(m, dict) or m.get("role") not in ("user", "assistant") or
        not isinstance(m.get("content"), str) or not m["content"].strip() for m in messages
    ) or messages[-1]["role"] != "user":
        raise Problem("The message history is invalid.")
    if source == "web":
        return bridge.turn(body)
    if source == "api":
        data = openai("responses", {"model": model, "instructions": INSTRUCTIONS, "input": messages,
                                    "store": False, "max_output_tokens": 2048})
        if data.get("status") != "completed":
            raise Problem("The API did not finish the reply. Try a shorter message or another model.")
        result = "\n".join(c.get("text") or c.get("refusal", "") for item in data.get("output", [])
                           for c in item.get("content", []) if c.get("type") in ("output_text", "refusal"))
    elif source == "codex" and CODEX:
        with tempfile.TemporaryDirectory(prefix="dueto-") as directory:
            policy = Path(directory, "dialogo.txt")
            policy.write_text(INSTRUCTIONS + " The input is a JSON history. user is the other person "
                              "and assistant is what you said. Never use tools.", encoding="utf8")
            command = [CODEX, "--no-daemon", "exec", "--ignore-user-config", "--ephemeral",
                       "--skip-git-repo-check", "-s", "read-only", "-c", 'approval_policy="never"',
                       "-c", 'web_search="disabled"', "-c", 'model_reasoning_effort="low"',
                       "-c", "model_instructions_file=" + json.dumps(policy.as_posix()),
                       "--json", "-m", model]
            for feature in ("shell_tool", "unified_exec", "apps", "plugins", "multi_agent", "multi_agent_v2"):
                command.extend(["--disable", feature])
            proc = subprocess.run(command + ["-"], cwd=directory, capture_output=True,
                                  input=json.dumps(messages, ensure_ascii=False).encode(), timeout=180,
                                  creationflags=NO_WINDOW)
            events = [json.loads(line) for line in proc.stdout.splitlines() if line.startswith(b"{")]
            if proc.returncode or not any(e.get("type") == "turn.completed" for e in events):
                error = next((e.get("error", {}).get("message") or e.get("message") for e in reversed(events)
                              if e.get("type") in ("turn.failed", "error")), "")
                raise Problem("Codex did not finish the turn. Check the login, the quota or the model. {detail}",
                              detail=(error or "")[:420])
            result = "\n".join(e["item"]["text"] for e in events if e.get("type") == "item.completed"
                               and e.get("item", {}).get("type") == "agent_message")
    else:
        raise Problem("Connection unavailable. Choose a model from the list.")
    if not result.strip():
        raise Problem("The model's reply came back empty.")
    return {"text": result.strip()}
