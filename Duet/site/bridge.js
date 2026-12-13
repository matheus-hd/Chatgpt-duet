"use strict";
// Links ChatGPT tabs to the room. Used by the room itself and by the second-account page.
// Server (ponte.py) ⇄ this file ⇄ extensao/local.js ⇄ extensao/worker.js ⇄ ChatGPT tab
// Each page defines bridgeChanged(side, problem), called whenever a link changes.
// connect() opens a tab: only call it after the person has allowed it.

const awaiting = new Map(), // requests to the extension still waiting for an answer
  slots = {}; // side → { state, busy, token, linked, tabId, loud }

let polling = false;

window.addEventListener("message", (event) => {
  if (event.origin !== location.origin || event.source !== window || event.data?.kind !== "dueto.response")
    return;
  awaiting.get(event.data.id)?.(event.data);
});

// Asks the extension for something and waits for the answer.
function extension(action, data = {}) {
  const id = crypto.randomUUID(),
    limits = { ping: 1300, find: 1300, turn: 290000, speak: 290000 };
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      awaiting.delete(id);
      reject(Error("The extension did not answer. Check that it is installed and look at the ChatGPT tab."));
    }, limits[action] || 30000);
    awaiting.set(id, (result) => {
      clearTimeout(timeout);
      awaiting.delete(id);
      resolve(result);
    });
    window.postMessage({ kind: "dueto.request", id, action, data }, location.origin);
  });
}

// Asks the server bridge (ponte.py) for something. keepalive lets it finish after the page closes.
async function post(action, body = {}, keepalive = false) {
  const res = await fetch("/api/web/" + action, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      keepalive,
    }),
    data = await res.json();
  if (!res.ok) throw Error(tr(data.error, data.values));
  return data;
}

// The link survives a reload of this page, but not closing it.
function remember(side, token) {
  if (token) sessionStorage.setItem("dueto." + side, token);
  else sessionStorage.removeItem("dueto." + side);
}

// Reserves the side on the server and opens a ChatGPT tab for it, in the background.
async function connect(side) {
  if (slots[side]) return;
  const s = { state: "Connecting…", busy: true };
  slots[side] = s;
  bridgeChanged(side);
  try {
    s.token = (await post("connect", { side, token: sessionStorage.getItem("dueto." + side) || "" })).token;
    remember(side, s.token);
    const result = await extension("create", { side });
    if (result.error) throw Error(result.error);
    Object.assign(s, { state: "Connected", busy: false, linked: true, tabId: result.tabId });
    bridgeChanged(side);
    // Presenting the link again releases the current poll, which did not include this side yet.
    if (polling) await post("connect", { side, token: s.token });
    listen();
  } catch (e) {
    if (s.token) await post("disconnect", { side, token: s.token }).catch(() => {});
    forget(side);
    throw e;
  }
}

// After a reload, takes back the tabs that are still open. Never opens a new one.
async function reclaim(sides) {
  for (const side of sides) {
    if (!sessionStorage.getItem("dueto." + side)) continue;
    const { tabId } = await extension("find", { side }).catch(() => ({}));
    if (tabId) await connect(side).catch(() => {});
    else remember(side, null);
  }
}

function forget(side, problem) {
  delete slots[side];
  remember(side, null);
  bridgeChanged(side, problem);
}

async function disconnect(side) {
  const s = slots[side];
  s.linked = false; // requested here, not a dropped connection
  await post("disconnect", { side, token: s.token });
  await extension("release", { side });
  forget(side);
}

// Link lost without the person asking for it.
async function drop(side) {
  forget(side, "The tab was disconnected. Connect it again to continue.");
  await extension("release", { side }).catch(() => {});
}

// One poll for every link on the page; turns run in parallel with it.
async function listen() {
  if (polling) return;
  polling = true;
  const claims = () =>
    Object.entries(slots)
      .filter(([, s]) => s.linked)
      .map(([side, s]) => ({ side, token: s.token }));
  try {
    while (claims().length) {
      const sent = claims(),
        { job, lost, hush } = await post("poll", { slots: sent });
      for (const { side, token } of sent)
        if (lost.includes(side) && slots[side]?.linked && slots[side].token === token) drop(side);
      for (const side of hush) extension("hush", { side }).catch(() => {});
      if (job) work(job);
    }
  } catch {
    for (const { side } of claims()) drop(side);
  }
  polling = false;
}

// Runs a turn (or a read-aloud) in the tab and delivers the result.
async function work(job) {
  const side = job.side,
    s = slots[side];
  Object.assign(s, { state: job.speak ? "Speaking" : "Waiting for the reply", busy: true });
  bridgeChanged(side);
  const result = await extension(job.speak ? "speak" : "turn", { side, job }).catch((e) => ({
    error: e.message,
    attempted: true,
  }));
  const delivery = {
    side,
    token: s.token,
    id: job.id,
    text: result.text,
    model: result.model,
    error: result.error,
    retry: result.attempted === false,
  };
  for (let i = 0; i < 3 && slots[side] === s; i++) {
    try {
      await post("result", delivery);
      break;
    } catch {
      if (i === 2) return drop(side);
      await new Promise((r) => setTimeout(r, 1000));
    }
  }
  if (slots[side] !== s) return;
  if (job.speak && result.error) s.loud = false;
  Object.assign(s, { state: result.error ? "Check the tab" : "Connected", busy: false });
  bridgeChanged(side, result.error);
}

// Call it straight from a click, with no await before it: the click is what unlocks sound in the tabs.
// The browser also needs to show each tab for a moment. Tabs already unlocked are skipped.
async function unlockVoice() {
  const silent = Object.values(slots).filter((s) => s.linked && !s.loud);
  if (!silent.length) return;
  const result = await extension("unlock", { tabs: silent.map((s) => s.tabId) });
  if (result.error) throw Error(result.error);
  silent.forEach((s) => (s.loud = true));
}

// Frees the sides right away when the page closes; after a reload, reclaim() takes them back.
addEventListener("pagehide", () => {
  for (const [side, { token }] of Object.entries(slots)) {
    // Forgotten here first, so the poll that is cut short does not count as a lost link.
    delete slots[side];
    if (token) post("disconnect", { side, token }, true).catch(() => {});
  }
});
