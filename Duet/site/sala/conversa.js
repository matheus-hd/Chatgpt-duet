"use strict";
// The conversation cycle: builds the message, asks for the reply, waits for the speech and passes the turn.
// Path of a turn: startLoop → turn → accept → endSpeech → deliver → turn…

// Stops the sequence. Whoever is already thinking still finishes.
function stop() {
  running = false;
  clearTimeout(timer);
  timer = 0;
  passing = null;
}

// Interrupts the current speech; the reply is already saved.
function hush() {
  talkId++;
  clearTimeout(speech);
  if (aloud) post("hush", {}, true).catch(() => {});
  aloud = false;
  speaking = null;
}

// The conversation from p's point of view: what they heard is "user", what they said is "assistant".
function historyFor(p, input) {
  return [
    ...room.turns
      .filter((t) => t.who === p.id)
      .flatMap((t) => [
        { role: "user", content: t.brief ? t.brief + "\n\n" + t.heard : t.heard },
        { role: "assistant", content: t.text },
      ]),
    { role: "user", content: input },
  ];
}

// Name, company and initial prompt. Only sent again when one of them changes.
function briefFor(p) {
  const last = room.turns.findLast((t) => t.who === p.id && t.brief)?.brief,
    others = room.people.filter((q) => q !== p).map((q) => q.name);
  if (!last && others.length === 1 && !p.prompt && room.people.every((q) => q.name === "Chat " + q.side))
    return "";
  const text = [
    tr("You are {name} in a conversation with {others}.", {
      name: p.name,
      others: new Intl.ListFormat(document.documentElement.lang).format(others),
    }),
    p.prompt,
    (others.length > 1 ? tr("Each line arrives with the name of whoever said it.") + " " : "") +
      tr("Reply only with your next line, without writing your name before it."),
  ]
    .filter(Boolean)
    .join("\n\n");
  if (last?.endsWith(text)) return "";
  return (last ? tr("From now on, follow these instructions.") + "\n\n" : "") + text;
}

// The speech as the others receive it, including what you added.
function said(t) {
  return t.extra ? t.text + "\n\n" + t.extra : t.text;
}

// Your message becomes part of the current speech; if that is still being written, it waits.
function inject(value) {
  const t = room.turns.at(-1),
    join = (before) => [before, value].filter(Boolean).join("\n\n");
  if (waiting || !t) room.pending = join(room.pending);
  else t.extra = join(t.extra);
}

// Whose speech receives your message.
function target() {
  return waiting || room.pending || !room.turns.length ? next() : author(room.turns.at(-1));
}

// Everything said since this person last spoke.
function incoming(p) {
  const last = room.turns.findLastIndex((t) => t.who === p.id),
    since = room.turns.slice(last + 1),
    heard =
      room.people.length > 2 || since.length > 1
        ? [last < 0 && room.seed, ...since.map((t) => author(t).name + ": " + said(t))]
        : [since[0] ? said(since[0]) : last < 0 && room.seed],
    own = room.turns[last]?.extra,
    all = [own && tr("In your last line, you also said: {text}", { text: own }), ...heard]
      .filter(Boolean)
      .join("\n\n");
  // Nothing new when the others left the table since the last speech.
  return all || tr("Continue the conversation.");
}

function startLoop() {
  if (!running) done = 0;
  failed = null;
  running = true;
  say();
  if (passing && !timer) deliver();
  // Whoever is thinking or speaking finishes first.
  if (busy || speaking || passing) render();
  else turn();
}

// The table only spins after the message reaches the next person.
function deliver() {
  const p = room.people.find((q) => q.id === passing);
  fly(seats.get(p.id).face, next(), tint(p));
  timer = setTimeout(turn, 620);
}

// Saves the reply, shows the speech and passes the turn when it ends.
function accept(p, heard, brief, text, model) {
  if (text.startsWith(p.name + ":")) text = text.slice(p.name.length + 1).trim() || text;
  room.turns.push({
    who: p.id,
    name: p.name,
    shape: p.shape,
    color: p.color,
    heard,
    brief,
    extra: room.pending,
    text,
    model,
  });
  room.pending = "";
  room.at = (room.people.indexOf(p) + 1) % room.people.length;
  done++;
  const limit = room.limit,
    finished = limit > 0 && done >= limit,
    spoken = prefs.voice && selection(p).source === "web",
    duration = spoken ? text.length * 62 : Math.min(2600, 500 + text.length * 7);
  if (finished) {
    stop();
    say(tr(limit === 1 ? "Sequence finished: {n} turn." : "Sequence finished: {n} turns.", { n: limit }));
  }
  save();
  hush();
  speaking = p.id;
  const id = talkId;
  render();
  if (!calm.matches) reveal($("feed").querySelector(".reply:last-child p"), text, duration);
  const end = (endSpeech = () => {
    if (id !== talkId) return;
    hush();
    if (running) {
      passing = p.id;
      // The table waits while you type.
      if (!$("draft").value.trim()) deliver();
    } else if (finished) {
      sfx.done();
      room.people.forEach((q) => react(q, "joy"));
    }
    render();
  });
  if (!spoken) {
    speech = setTimeout(end, duration);
    return;
  }
  // The ChatGPT tab reads the reply; the request only returns when the speech ends.
  aloud = true;
  post("speak", { side: p.side, room: room.id })
    .catch((error) => {
      if (id !== talkId) return;
      stop();
      sfx.error();
      say(error.message.replace("Chat " + p.side, p.name));
    })
    .finally(() => {
      if (id === talkId) aloud = false;
      end();
    });
}

// Asks the server for the next speech.
async function turn() {
  if (!running || busy) return;
  const p = next(),
    m = selection(p),
    heard = incoming(p),
    brief = briefFor(p),
    messages = historyFor(p, brief ? brief + "\n\n" + heard : heard);
  passing = null;
  timer = 0;
  if (m.source === "unavailable") {
    stop();
    say(tr("{name}'s model is unavailable. Click their face to choose another one.", { name: p.name }));
    render();
    return;
  }
  busy = true;
  hush();
  waiting = p.id;
  render();
  try {
    const response = await fetch("/api/turn", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        source: m.source,
        model: m.id,
        messages,
        side: p.side,
        room: room.id,
        lang: prefs.lang,
      }),
    });
    const data = await response.json();
    if (!response.ok || !data.text)
      throw Error(tr(data.error || "The model's reply came back empty.", data.values));
    busy = false;
    waiting = null;
    accept(p, heard, brief, data.text, data.model || m.name);
  } catch (error) {
    busy = false;
    waiting = null;
    stop();
    if (!off) {
      failed = p.id;
      sfx.error();
      react(p, "shake");
      say(error.message.replace("Chat " + p.side, p.name));
    }
    render();
  }
}
