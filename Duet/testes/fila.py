"""Tests the ponte.py queue without a browser: python testes/fila.py"""
import sys
import threading
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from ponte import Ponte, SIDES


def background(function):
    """Runs in parallel; returns the thread and the list that will receive the result."""
    result = []
    thread = threading.Thread(target=lambda: result.append(function()))
    thread.start()
    time.sleep(0.2)
    return thread, result


# Eight sides on a single page: each reply goes back to whoever asked.
bridge = Ponte()
tokens = {side: bridge.command("connect", {"side": side})["token"] for side in SIDES}
claims = [{"side": side, "token": token} for side, token in tokens.items()]


def answer_two():
    for _ in range(2):
        job = bridge.command("poll", {"slots": claims})["job"]
        side = job["side"]
        bridge.command("result", {"side": side, "token": tokens[side], "id": job["id"], "text": "ok " + side})


page, _ = background(answer_two)
for side in "HC":
    message = {"role": "user", "content": side}
    assert bridge.turn({"side": side, "room": "r", "messages": [message]})["text"] == "ok " + side
page.join()

# Connecting or shutting down during a poll releases the page right away.
waiting, answer = background(lambda: bridge.command("poll", {"slots": claims[:2]}))
bridge.command("connect", {"side": "C", "token": tokens["C"]})
waiting.join(2)
assert answer == [{"lost": [], "hush": []}], answer
waiting, answer = background(lambda: bridge.command("poll", {"slots": claims}))
bridge.close()
waiting.join(2)
assert answer == [{"lost": list(SIDES), "hush": []}], answer

# The speech only returns when the tab finishes; hush reaches the page even between two polls.
bridge = Ponte()
token = bridge.command("connect", {"side": "A"})["token"]
claim = [{"side": "A", "token": token}]
speaking, answer = background(lambda: bridge.speak({"side": "A", "room": "r"}))
job = bridge.command("poll", {"slots": claim})["job"]
assert job["speak"] and not answer
bridge.hush()
assert bridge.command("poll", {"slots": claim})["hush"] == ["A"]
bridge.command("result", {"side": "A", "token": token, "id": job["id"], "text": "ok"})
speaking.join(2)
assert len(answer) == 1

# Malformed links are rejected.
for bad in (None, [], [{"side": "Z", "token": ""}], [{"side": "AB", "token": ""}], [{"side": "A"}], ["A"]):
    try:
        bridge.command("poll", {"slots": bad})
    except ValueError:
        continue
    raise SystemExit("aceitou " + repr(bad))
print("fila OK")
