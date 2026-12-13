// Core of the extension: creates the ChatGPT tabs and runs in them what the bridge asks for.
// Keeps one link per "Dueto tab:side" in chrome.storage.session:
//   { tabId, windowId, room, count, path, previous, lastId, result, inflight }
// Actions in handle(): ping, unlock, find, create, release, focus, hush, speak and turn.
// When you change the extension, raise "version" in manifest.json: the bridge warns anyone on the old one.

importScripts("chat.js");
const dashboard = "http://127.0.0.1:8765/";
const home = "https://chatgpt.com/";
// Turns in progress, so a repeated request does not send the message twice.
const pending = new Map();
// Click on the extension icon: opens whichever Dueto is running.
chrome.action.onClicked.addListener(async (tab) => {
  const state = await chrome.storage.session.get("dashboard");
  const candidates = new Set([state.dashboard, dashboard, "http://127.0.0.1:8766/"]);
  for (const url of candidates) {
    if (!url) continue;
    try {
      const status = await fetch(new URL("/api/web/status", url), {
        signal: AbortSignal.timeout(1500),
      }).then((r) => r.json());
      if (typeof status.A !== "boolean") continue;
      await chrome.tabs.create({ url, windowId: tab.windowId });
      return;
    } catch {}
  }
  await chrome.tabs.create({ url: dashboard, windowId: tab.windowId });
});
function slotKey(tabId, side) {
  return tabId + ":" + side;
}
// A new conversation reuses the tab: it already has sound permission.
async function openChat(key, windowId, tabId) {
  const tab = tabId
    ? await chrome.tabs.update(tabId, { url: home })
    : await chrome.tabs.create({ url: home, windowId, active: false });
  // The browser must not put the tab to sleep while it waits in the background.
  await chrome.tabs.update(tab.id, { autoDiscardable: false });
  const binding = {
    tabId: tab.id,
    windowId,
    room: null,
    count: 0,
    path: "/",
    previous: "",
  };
  await chrome.storage.session.set({ [key]: binding });
  return binding;
}
// Waits for the tab to load; with fresh, requires the new conversation page.
async function waitLoaded(tabId, fresh) {
  const deadline = Date.now() + 25000;
  do {
    const t = await chrome.tabs.get(tabId);
    if (t.status === "complete" && !t.pendingUrl && (fresh ? t.url === home : t.url?.startsWith(home)))
      return;
    await new Promise((r) => setTimeout(r, 300));
  } while (Date.now() < deadline);
  throw Error(
    "The ChatGPT tab did not load. Check the login, the connection and the extension's access to the site.",
  );
}
// How the history is presented to a tab that has not seen it yet.
const resume = {
  en: {
    intro: "Continue the dialogue from the history below. Write only your next line.",
    yours: "Your line",
    received: "Message received",
  },
  pt: {
    intro: "Continue o diálogo a partir do histórico abaixo. Escreva apenas sua próxima fala.",
    yours: "Sua fala",
    received: "Mensagem recebida",
  },
};
// Sends a turn's message. If the conversation changed, opens another one and resends the history.
async function sendTurn(key, b, job) {
  if (b.lastId === job.id && b.result) return b.result;
  if (b.inflight)
    throw Error("The previous message was not confirmed. Disconnect the tab and connect again to continue.");
  const words = resume[job.lang],
    messages = job.messages,
    count = (messages.length - 1) / 2;
  if (b.room && (b.room !== job.room || b.count !== count)) {
    b = await openChat(key, b.windowId, b.tabId);
  }
  const fresh = !b.room;
  const prompt =
    fresh && count
      ? words.intro +
        "\n\n" +
        messages
          .map((m) => (m.role === "assistant" ? words.yours : words.received) + "\n" + m.content)
          .join("\n\n")
      : messages.at(-1).content;
  await waitLoaded(b.tabId, fresh);
  b.inflight = job.id;
  await chrome.storage.session.set({ [key]: b });
  const { sent = [] } = await chrome.storage.local.get("sent");
  if (fresh) await chrome.storage.local.set({ sent: [prompt, ...sent].slice(0, 16) });
  const result = (
    await chrome.scripting.executeScript({
      target: { tabId: b.tabId },
      func: speakInChat,
      args: [{ prompt, path: b.path, previous: b.previous, fresh, sent }],
    })
  )[0]?.result;
  if (!result) throw Error("The tab was closed or reloaded during the reply.");
  if (!result.error) {
    Object.assign(b, {
      room: job.room,
      count: count + 1,
      path: result.path,
      previous: result.text,
      lastId: job.id,
      result,
    });
  }
  if (!result.error || !result.attempted) delete b.inflight;
  await chrome.storage.session.set({ [key]: b });
  return result;
}
// Runs a chat.js function inside the tab.
async function inject(tabId, func, args = []) {
  return (await chrome.scripting.executeScript({ target: { tabId }, func, args }))[0]?.result;
}
// A moment of silence, as an 8 kHz WAV.
async function playSilence() {
  const bytes = new Uint8Array(844).fill(128),
    view = new DataView(bytes.buffer),
    text = (at, s) => [...s].forEach((c, k) => (bytes[at + k] = c.charCodeAt(0)));
  text(0, "RIFF");
  view.setUint32(4, 836, true);
  text(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, 8000, true);
  view.setUint32(28, 8000, true);
  view.setUint16(32, 1, true);
  view.setUint16(34, 8, true);
  text(36, "data");
  view.setUint32(40, 800, true);
  const url = URL.createObjectURL(new Blob([bytes], { type: "audio/wav" }));
  const played = await Promise.race([
    new Audio(url).play().then(
      () => true,
      () => false,
    ),
    new Promise((r) => setTimeout(() => r(false), 3000)),
  ]);
  URL.revokeObjectURL(url);
  return played;
}
// The browser only plays background sound in tabs that have received a click
// and have already played something while visible.
async function unlock(tabs) {
  // No await before this point: the click made on the page is only passed on at this instant.
  const marks = tabs.map((id) => inject(id, () => navigator.userActivation.hasBeenActive).catch(() => false));
  await Promise.all(marks);
  let unlocked = 0;
  for (const id of tabs) {
    const tab = await chrome.tabs.get(id).catch(() => null);
    if (!tab) continue;
    const [before] = await chrome.tabs.query({
      active: true,
      windowId: tab.windowId,
    });
    await chrome.tabs.update(id, { active: true });
    if (await inject(id, playSilence).catch(() => false)) unlocked++;
    if (before) await chrome.tabs.update(before.id, { active: true });
  }
  return unlocked === tabs.length
    ? {}
    : {
        error: "Some tabs did not accept sound. Click once inside each ChatGPT tab and try again.",
      };
}
// Only accepts requests from the room and from /ponte, on Dueto's ports.
async function handle({ action, data }, sender) {
  if (
    !/^http:\/\/127\.0\.0\.1:876[56]\/(ponte)?$/.test(sender.url?.split("#")[0]) ||
    !sender.tab ||
    sender.frameId !== 0
  )
    throw Error("Invalid origin.");
  if (action === "ping") {
    await chrome.storage.session.set({ dashboard: sender.url.split("#")[0] });
    return { installed: true, version: chrome.runtime.getManifest().version };
  }
  if (action === "unlock") return unlock(data.tabs);
  const { side } = data;
  if (!/^[A-H]$/.test(side)) throw Error("Invalid channel.");
  const key = slotKey(sender.tab.id, side);
  let b = (await chrome.storage.session.get(key))[key];
  const open = b && (await chrome.tabs.get(b.tabId).catch(() => null));
  if (action === "find") return { tabId: open?.id };
  // The page only asks for this after the person has allowed it.
  if (action === "create") return { tabId: (open ? b : await openChat(key, sender.tab.windowId)).tabId };
  if (action === "release") {
    if (b) await inject(b.tabId, stopReading).catch(() => {});
    await chrome.storage.session.remove(key);
    return {};
  }
  if (!b) throw Error("The tab lost its link. Disconnect and connect again.");
  if (action === "focus") {
    await chrome.windows.update(b.windowId, { focused: true });
    await chrome.tabs.update(b.tabId, { active: true });
    return {};
  }
  if (action === "hush") {
    await inject(b.tabId, stopReading);
    return {};
  }
  if (action === "speak") {
    if (b.room !== data.job.room) throw Error("This tab has not spoken in this conversation yet.");
    return (
      (await inject(b.tabId, readAloud, [{ path: b.path }])) || {
        error: "The tab was closed or reloaded during the speech.",
      }
    );
  }
  if (action !== "turn") throw Error("Invalid action.");
  if (pending.has(key)) {
    const p = pending.get(key);
    if (p.id !== data.job.id) throw Error("The tab is busy.");
    return p.work;
  }
  const work = sendTurn(key, b, data.job).finally(() => pending.delete(key));
  pending.set(key, { id: data.job.id, work });
  return work;
}
chrome.runtime.onMessage.addListener((request, sender, respond) => {
  handle(request, sender).then(respond, (error) => respond({ error: error.message }));
  return true;
});
// Tab closed: forget its links.
chrome.tabs.onRemoved.addListener(async (id) => {
  const bindings = await chrome.storage.session.get(null);
  const keys = Object.entries(bindings)
    .filter(([key, b]) => key.startsWith(id + ":") || b.tabId === id)
    .map(([key]) => key);
  if (keys.length) await chrome.storage.session.remove(keys);
});
