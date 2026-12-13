"use strict";
// History, messages and text box. render() redraws everything from the state.

function title(r) {
  return r.seed || tr("New conversation");
}

function renderNav() {
  $("history").replaceChildren(
    ...rooms.map((r) => {
      const item = el("div", r === room ? "item current" : "item"),
        b = button("", () => switchRoom(r), ""),
        bin = twice(icon("trash"), tr("Delete?"), () => remove(r), "bin");
      b.disabled = busy;
      const mark = el("span", "icon");
      mark.innerHTML = icon("chat");
      b.append(mark, el("span", "", title(r)));
      b.title = title(r);
      bin.title = tr("Delete conversation");
      bin.setAttribute("aria-label", tr("Delete conversation: {title}", { title: title(r) }));
      bin.disabled = busy && r === room;
      item.append(b, bin);
      return item;
    }),
  );
}

function remove(r) {
  sfx.trash();
  rooms = rooms.filter((x) => x !== r);
  if (!rooms.length) rooms.push(makeRoom(r.people));
  if (r === room) switchRoom(rooms[0]);
  else render();
  save();
  say(tr("Conversation deleted from Dueto."));
}

function switchRoom(r) {
  if (busy) return;
  stop();
  hush();
  failed = null;
  room = r;
  $("draft").value = r.draft || "";
  say();
  $("side").classList.remove("open");
  render();
}

function bubble(text) {
  const b = el("div", "bubble");
  b.append(el("span", "sr", tr("You: ")), document.createTextNode(text));
  return b;
}

function reply(p, ...content) {
  const n = el("div", "reply"),
    body = el("div");
  body.append(el("strong", "", p.name), ...content);
  n.append(makeFace(p, "face mini"), body);
  return n;
}

// Only appends what is new, so a long conversation is not rebuilt on every turn.
function renderFeed() {
  const feed = $("feed"),
    base = JSON.stringify([
      prefs.lang,
      room.id,
      room.seed,
      room.people.map((p) => [p.id, p.name, p.shape, p.color]),
    ]),
    fresh = feed.base !== base,
    pinned = fresh || feed.scrollHeight - feed.scrollTop - feed.clientHeight < 60;
  feed.querySelectorAll(".pending").forEach((n) => n.remove());
  if (fresh) {
    feed.base = base;
    feed.count = 0;
    feed.replaceChildren(...(room.seed ? [bubble(room.seed)] : []));
  }
  for (const t of room.turns.slice(feed.count)) {
    if (t.aside) feed.append(bubble(t.aside));
    feed.append(reply(author(t), el("p", "", t.text), el("p", "added", t.extra), el("small", "", t.model)));
  }
  const latest = [...feed.querySelectorAll(".added")].at(-1);
  if (latest) latest.textContent = room.turns.at(-1).extra || "";
  feed.count = room.turns.length;
  if (waiting) {
    const row = reply(
      room.people.find((p) => p.id === waiting),
      el("div", "thinking", tr("Thinking")),
      el("p", "added", room.pending),
    );
    row.classList.add("pending");
    feed.append(row);
  }
  // app.css shows this label above what you added.
  feed.style.setProperty("--added", JSON.stringify(tr("You added")));
  if (pinned) feed.scrollTop = feed.scrollHeight;
}

function render() {
  const started = !!room.seed,
    draft = $("draft").value.trim(),
    active = running || busy;
  $("room").classList.toggle("fresh", !started);
  $("greet").hidden = started;
  $("title").textContent = title(room);
  $("status").textContent = tr(
    off
      ? "Shut off"
      : busy && !running
        ? "Pausing"
        : running
          ? "In conversation"
          : started
            ? "Paused"
            : "On hold",
  );
  $("status").classList.toggle("active", active);
  setTable();
  renderFeed();
  $("draft").placeholder = tr(started ? "Step in secretly" : "Write the first message");
  $("count").textContent = tr(room.turns.length === 1 ? "{n} turn" : "{n} turns", { n: room.turns.length });
  $("hint").textContent = !started
    ? tr("{name} speaks first. Click a face to edit.", { name: next().name })
    : passing && draft
      ? tr("The table is waiting for you to send.")
      : tr("What you send joins {name}'s speech, without the others knowing.", { name: target().name });
  const at = level(room.limit),
    endless = at === 7;
  $("limit").value = at;
  $("limit").setAttribute(
    "aria-valuetext",
    endless ? tr("No limit") : tr(at ? "{n} turns" : "{n} turn", { n: steps[at] }),
  );
  $("turns").style.setProperty("--at", at / 7);
  $("turns").classList.toggle("endless", endless);
  $("amount").innerHTML = endless ? icon("endless") : steps[at];
  $("unit").textContent = tr(endless ? "until you pause" : at ? "turns per sequence" : "turn per sequence");
  $("voice").setAttribute("aria-pressed", prefs.voice);
  $("connect").disabled = $("power").disabled = off;
  const send = $("send"),
    label = tr(
      !started ? "Start the conversation" : draft ? "Step in and continue" : "Continue the conversation",
    ),
    resume = started && !draft;
  if (send.title !== label) {
    send.title = label;
    send.setAttribute("aria-label", label);
    send.innerHTML = icon(resume ? "play" : "up") + (resume ? tr("Continue") : "");
    send.classList.toggle("wide", resume);
  }
  send.disabled = !ready || (!draft && (!started || active));
  send.hidden = active && !draft;
  $("pause").hidden = !active;
  $("pause").disabled = busy && !running;
  $("new").disabled = busy;
  $("options").disabled = busy;
  renderTabs();
  renderNav();
}
