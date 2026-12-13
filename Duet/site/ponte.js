"use strict";
// Second-account page: links tabs of another browser profile to the same room.
// The room links its own tabs (sala/tabs.js); both use bridge.js.

let wanted = [...letters].filter((l) => (location.hash.slice(1) || "AB").includes(l));

function note(text) {
  $("msg").textContent = text;
}

function bridgeChanged(side, problem) {
  const s = slots[side];
  $("state" + side).textContent = tr(s?.state || "Disconnected");
  $("bind" + side).hidden = !!s;
  $("focus" + side).hidden = $("off" + side).hidden = !s;
  $("off" + side).disabled = !!s?.busy;
  $("both").disabled = wanted.every((l) => slots[l]);
  $("sound").hidden = !Object.values(slots).some((s) => s.linked);
  $("more").hidden = wanted.length === letters.length;
  if (problem) note("Chat " + side + " · " + tr(problem));
}

// Opens nothing without a yes.
async function ask(sides) {
  if (!sides.length) return;
  const names = sides.map((side) => "Chat " + side).join(", ");
  const question = [
    tr("Open ChatGPT in the background?"),
    tr("Tabs to open: {n} ({names}).", { n: sides.length, names }),
  ];
  if (!confirm(question.join("\n\n"))) return note(tr("No ChatGPT tab was opened."));
  for (const side of sides) await connect(side);
}

function action(id, label, run) {
  const b = document.createElement("button");
  b.id = id;
  b.textContent = tr(label);
  b.className = "outline";
  b.onclick = () => run().catch((e) => note(tr(e.message)));
  return b;
}

// One chat row on the page.
function addRow(side) {
  const row = document.createElement("section"),
    title = document.createElement("strong"),
    state = document.createElement("span");
  row.className = "tabRow";
  title.textContent = "Chat " + side;
  state.id = "state" + side;
  row.append(
    title,
    state,
    action("bind" + side, "Connect here", () => ask([side])),
    action("focus" + side, "View tab", async () => {
      const r = await extension("focus", { side });
      if (r.error) throw Error(r.error);
    }),
    action("off" + side, "Disconnect", () => disconnect(side)),
  );
  $("slots").append(row);
  bridgeChanged(side);
}

async function init() {
  translatePage();
  $("reload").onclick = () => location.reload();
  wanted.forEach(addRow);
  $("more").onclick = () => {
    const side = [...letters].find((l) => !wanted.includes(l));
    wanted.push(side);
    addRow(side);
  };
  $("sound").onclick = () =>
    unlockVoice().then(
      () => note(tr("Voice unlocked. Go back to the room and turn on the waves button.")),
      (e) => note(tr(e.message)),
    );
  $("both").onclick = async () => {
    try {
      const online = await fetch("/api/web/status").then((r) => r.json());
      // Links held by another page stay with it.
      await ask(wanted.filter((side) => !slots[side] && !online[side]));
    } catch (e) {
      note(tr(e.message));
    }
  };
  const { folder, version } = await fetch("/api/web/setup").then((r) => r.json()),
    found = await extension("ping").catch(() => ({}));
  if (!found.installed) {
    $("intro").textContent = tr("To talk to ChatGPT, Dueto needs its extension in this browser.");
    $("install").hidden = false;
    $("folder").textContent = folder;
  } else if (found.version !== version)
    $("intro").textContent = tr(
      "This browser still has version {old} of the extension. On the browser's Extensions page, click reload ↻ on the Dueto card until version {version} appears. Then reload this page.",
      { old: found.version, version },
    );
  else {
    $("intro").textContent = tr(
      "Use this page in another browser profile, signed in to another ChatGPT account. Keep it open.",
    );
    $("setup").hidden = false;
    await reclaim(wanted);
  }
}

init();
