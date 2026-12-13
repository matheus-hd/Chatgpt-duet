"""Local queue between the room and the ChatGPT tabs linked by the user.

1. A page (the room or /ponte) reserves a side (A to H) with connect and receives a token.
2. It waits for work in poll.
3. The room calls turn (or speak), which joins the queue and waits.
4. poll hands out the work; the page runs it in the tab and delivers it with result.
5. turn wakes up and answers the room.

Each side has a slot: {token, seen, job}. job["state"] goes from queued to working to done.
"""
import hashlib
import json
import secrets
import threading
import time


class Problem(ValueError):
    """An error to show in the room. The page translates the phrase (site/pt-BR.js) and fills in {values}."""

    def __init__(self, phrase, **values):
        super().__init__(phrase)
        self.values = values


# One side per participant at the table.
SIDES = tuple("ABCDEFGH")


class Ponte:
    def __init__(self):
        # Protects slots and wakes up whoever is waiting. Always use "with self.changed".
        self.changed = threading.Condition()
        self.slots = {}
        self.version = 0

    def status(self):
        with self.changed:
            return {side: self._online(self.slots.get(side)) for side in SIDES}

    @staticmethod
    def _online(slot):
        return bool(slot and (time.monotonic() - slot["seen"] < 55 or
                              (slot["job"] and slot["job"]["state"] == "working"
                               and time.monotonic() < slot["job"]["expires"])))

    def connect(self, side, token):
        """Reserves a side. With the previous token, resumes the reservation."""
        with self.changed:
            slot = self.slots.get(side)
            if slot and secrets.compare_digest(slot["token"], token):
                slot["seen"] = time.monotonic()
                self._touch()
                return {"token": token}
            if self._online(slot):
                raise Problem("Chat {side} is already connected on another page. Disconnect it there first.", side=side)
            token = secrets.token_urlsafe(32)
            self.slots[side] = {"token": token, "seen": time.monotonic(), "job": None}
            self._touch()
            return {"token": token}

    def _touch(self):
        # Releases the open polls so the page comes back with the current list of links.
        self.version += 1
        self.changed.notify_all()

    def close(self):
        """Releases every side when the server shuts down."""
        with self.changed:
            self.slots.clear()
            self._touch()

    def poll(self, claims):
        """A single wait per page: the browser limits simultaneous connections per address."""
        if not isinstance(claims, list) or not 1 <= len(claims) <= len(SIDES) or any(
            not isinstance(c, dict) or c.get("side") not in SIDES or not isinstance(c.get("token"), str) for c in claims):
            raise Problem("Invalid link.")
        with self.changed:
            def held():
                return {c["side"]: self.slots[c["side"]] for c in claims if c["side"] in self.slots
                        and secrets.compare_digest(self.slots[c["side"]]["token"], c["token"])}

            def ready():
                return [s for s in held().values() if s["job"] and s["job"]["state"] == "queued"]

            def hushed():
                return [side for side, s in held().items() if s.get("hush")]
            version = self.version
            for slot in held().values():
                slot["seen"] = time.monotonic()
            if len(held()) == len(claims):
                self.changed.wait_for(lambda: self.version != version or ready() or hushed(), 18)
            mine = held()
            for slot in mine.values():
                slot["seen"] = time.monotonic()
            answer = {"lost": [c["side"] for c in claims if c["side"] not in mine], "hush": hushed()}
            for side in answer["hush"]:
                del mine[side]["hush"]
            # If the list changed, the page may already be gone: the turn is kept for the next poll.
            if self.version == version:
                for slot in ready():
                    if time.monotonic() < slot["job"]["expires"]:
                        slot["job"]["state"] = "working"
                        return {**answer, "job": slot["job"]["payload"]}
            return answer

    def command(self, action, data):
        """Requests from the page that holds the tabs: poll, connect, disconnect and result."""
        if action == "poll":
            return self.poll(data.get("slots"))
        side, token = data.get("side"), data.get("token", "")
        if side not in SIDES or not isinstance(token, str):
            raise Problem("Invalid link.")
        if action == "connect":
            return self.connect(side, token)
        with self.changed:
            slot = self.slots.get(side)
            if not slot or not secrets.compare_digest(slot["token"], token):
                raise Problem("The link expired. Connect the tab again.")
            slot["seen"] = time.monotonic()
            if action == "disconnect":
                del self.slots[side]
                self._touch()
                return {}
            job = slot["job"]
            if action == "result" and job and data.get("id") == job["id"]:
                if job["state"] == "working":
                    text, error = data.get("text"), data.get("error")
                    if not error and not (isinstance(text, str) and text.strip()):
                        error = "The tab did not return a reply."
                    job.update(state="done", text=text, error=error, model=data.get("model"),
                               retry=bool(error and data.get("retry") is True))
                    self.changed.notify_all()
                return {}
            raise Problem("This turn has ended or is unknown.")

    def speak(self, data):
        """Asks the tab to read the last reply aloud; returns when the speech ends."""
        return self.turn({"side": data.get("side"), "room": data.get("room"), "messages": [],
                          "speak": secrets.token_hex(8)})

    def hush(self):
        """Interrupts every read-aloud."""
        with self.changed:
            for slot in self.slots.values():
                job = slot["job"]
                if job and job["state"] != "done" and job["payload"].get("speak"):
                    if job["state"] == "queued":
                        job.update(state="done", text="ok")
                    else:
                        slot["hush"] = True
            self.changed.notify_all()
        return {}

    def turn(self, data):
        """Delivers a message to the tab and waits for the reply. Repeating the same request does not resend it."""
        side, room = data.get("side"), data.get("room")
        if side not in SIDES or not isinstance(room, str) or not 1 <= len(room) <= 100:
            raise Problem("Invalid room.")
        messages = data["messages"]
        payload = {"room": room, "side": side, "messages": messages, "lang": "pt" if data.get("lang") == "pt" else "en"}
        if data.get("speak"):
            payload["speak"] = data["speak"]
        key = hashlib.sha256(json.dumps(payload, sort_keys=True).encode()).hexdigest()
        payload["id"] = key
        with self.changed:
            slot = self.slots.get(side)
            if not self._online(slot):
                raise Problem("Chat {side} is disconnected. Click Connect tabs in the sidebar.", side=side)
            job = slot["job"]
            if job and job["state"] != "done" and job["id"] != key:
                raise Problem("This tab already has a turn in progress.")
            if not job or job["id"] != key or (job["state"] == "done" and job.get("retry")):
                job = {"id": key, "state": "queued", "payload": payload, "expires": time.monotonic()+310}
                slot["job"] = job
                self.changed.notify_all()
            self.changed.wait_for(lambda: job["state"] == "done" or self.slots.get(side) is not slot,
                                  max(0, job["expires"] - time.monotonic()))
            if self.slots.get(side) is not slot:
                raise Problem("The tab was disconnected during the turn.")
            if job["state"] != "done":
                queued = job["state"] == "queued"
                job.update(state="done", retry=queued, error="The tab took too long to reply. Check it. If the message was "
                           "already sent, disconnect and connect again before retrying.")
            if job.get("error"):
                raise Problem(str(job["error"]))
            return {"text": job["text"], "model": job.get("model") or "ChatGPT web"}
