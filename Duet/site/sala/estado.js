"use strict";
// Room data: saved conversations, participants and what is happening right now.

const key = "dueto.sessoes.v1", // where conversations live in localStorage
  webValue = "web:aba",
  seats = new Map(); // participant id → their elements on the table

// What came from the server.
let catalog = [], // available models
  info = {}, // response from /api/models
  ready = false,
  off = false; // the server was shut down

// Where the conversation stands. waiting, speaking, passing and failed hold a participant id.
let running = false, // the sequence continues on its own until the limit or a pause
  busy = false, // a reply request is in progress
  waiting = null, // who is thinking
  speaking = null, // who is speaking
  passing = null, // who just spoke and is about to pass the turn
  failed = null, // who had an error
  done = 0, // turns already done in this sequence
  timer = 0, // delay before the next turn
  spin = 0; // accumulated table angle, in degrees

// The current speech.
let talkId = 0, // changes with every speech; callbacks holding an old number are ignored
  speech = 0, // timer for a speech without voice
  endSpeech = null, // ends the current speech
  aloud = false; // a ChatGPT tab is reading aloud

let rooms = [],
  storageFailed = false;

const steps = [1, 3, 5, 10, 20, 25, 30, 0]; // 0 = no limit

function level(limit) {
  if (limit === 0) return 7;
  const k = steps.findIndex((n) => n >= limit);
  return k < 0 ? 6 : k;
}

try {
  rooms = JSON.parse(localStorage.getItem(key) || "[]");
  if (!Array.isArray(rooms)) rooms = [];
} catch {
  rooms = [];
}

// side is the bridge channel; shape and color are indexes into bodies and colors.
function person(k, model = webValue) {
  return {
    id: crypto.randomUUID(),
    side: letters[k],
    name: "Chat " + letters[k],
    prompt: "",
    shape: k,
    color: k,
    model,
  };
}

// turns: { who, name, shape, color, heard, brief, text, extra, model }
//   heard = what the person received; brief = prompt sent along with it; extra = what you added.
//   Old conversations have aside instead of extra: the intervention stood alone, before the speech.
// at = index of who speaks next; limit = turns per sequence (0 = no limit).
function makeRoom(people = [person(0), person(1)]) {
  return {
    id: crypto.randomUUID(),
    seed: "",
    turns: [],
    people: structuredClone(people),
    at: 0,
    limit: 10,
    draft: "",
    pending: "",
  };
}

// Conversations saved when the room only had chats A and B.
for (const r of rooms) {
  if (r.people) continue;
  r.people = [0, 1].map((k) => person(k, r.models?.[k]));
  r.at = r.turns.length % 2;
  r.turns.forEach((t, k) => {
    const p = r.people[t.who],
      before = (r.turns[k - 1]?.text || r.seed) + "\n\n";
    if (t.heard.startsWith(before)) t.aside = t.heard.slice(before.length);
    Object.assign(t, { who: p.id, name: p.name, shape: p.shape, color: p.color });
  });
  delete r.models;
}

let room = rooms[0] || makeRoom();
if (!rooms.length) rooms.push(room);

function save() {
  try {
    localStorage.setItem(key, JSON.stringify(rooms));
    storageFailed = false;
  } catch {
    storageFailed = true;
    $("notice").textContent = tr(
      "The browser could not save the history. The session continues in this tab.",
    );
  }
}

function say(s = "") {
  $("notice").textContent = s || (storageFailed ? tr("This tab's history is only in memory.") : "");
}

// Model chosen for a participant.
function selection(p) {
  return catalog.find((x) => x.value === p.model) || catalog.at(-1);
}

function tint(p) {
  return colors[p.color][1];
}

// Who speaks next.
function next() {
  return room.people[room.at];
}

// Someone who left the table stays in the conversation as they were when they spoke.
function author(t) {
  return room.people.find((p) => p.id === t.who) || t;
}
