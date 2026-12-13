"use strict";
// The ChatGPT tabs: asks for permission, opens them in the background and shows how each one is doing.

function webPeople() {
  // The catalogue is still empty on the first render.
  return room.people.filter((p) => selection(p)?.source === "web");
}

// Called by bridge.js. Errors in a turn are already shown by turn(); here, only lost links.
function bridgeChanged(side, problem) {
  if (problem && !slots[side] && !off) say(tr(problem));
  renderTabs();
}

function renderTabs() {
  const people = webPeople(),
    linked = people.filter((p) => slots[p.side]?.linked).length,
    opening = Object.values(slots).some((s) => s.state === "Connecting…"),
    all = linked > 0 && linked === people.length;
  $("tabsLabel").textContent = tr(opening ? "Connecting…" : all ? "Tabs connected" : "Connect tabs");
  $("tabsCount").textContent = people.length ? linked + "/" + people.length : "";
  $("tabs").classList.toggle("linked", all);
  $("tabs").disabled = off || !ready || opening;
  // Rows of the open dialog.
  for (const n of document.querySelectorAll("[data-tab]"))
    n.textContent = tr(slots[n.dataset.tab]?.state || "Disconnected");
  for (const n of document.querySelectorAll("[data-off]")) n.disabled = !!slots[n.dataset.off]?.busy;
}

// The sidebar button: checks the extension, then asks or shows the tabs.
async function openTabs() {
  const b = modal(tr("ChatGPT tabs")),
    loading = el("p", "", tr("Checking the extension in this browser…"));
  b.append(loading);
  try {
    const [setup, online, found] = await Promise.all([
      fetch("/api/web/setup").then((r) => r.json()),
      fetch("/api/web/status").then((r) => r.json()),
      extension("ping").catch(() => ({})),
    ]);
    // The person may have closed the dialog or opened another one meanwhile.
    if (!loading.isConnected || !$("dialog").open) return;
    b.replaceChildren();
    if (found.version === setup.version) showTabs(b, online);
    else showInstall(b, setup, found.version);
  } catch {
    loading.textContent = tr("Local server unavailable. Restart Dueto.");
  }
}

function showInstall(b, setup, old) {
  if (old)
    b.append(
      el(
        "p",
        "",
        tr(
          "This browser still has version {old} of the extension. On the browser's Extensions page, click reload ↻ on the Dueto card until version {version} appears. Then reload this page.",
          { old, version: setup.version },
        ),
      ),
    );
  else {
    const steps = el("ol");
    steps.append(
      el("li", "", tr("Open the Extensions page in Brave, Chrome or Edge and turn on Developer mode.")),
      el("li", "", tr("Click Load unpacked and select this folder: {folder}", { folder: setup.folder })),
      el("li", "", tr("Come back here and reload the page.")),
    );
    b.append(el("p", "", tr("To talk to ChatGPT, Dueto needs its extension in this browser.")), steps);
  }
  b.append(button(tr("Reload the page"), () => location.reload(), "primary"));
}

function showTabs(b, online) {
  const people = webPeople(),
    missing = people.filter((p) => !slots[p.side] && !online[p.side]);
  if (!people.length)
    b.append(
      el("p", "", tr("Nobody at the table uses ChatGPT web. Click a face and choose it as the model.")),
    );
  if (missing.length) {
    const row = el("div", "actions");
    row.append(
      button(tr("Don't allow"), () => $("dialog").close()),
      button(
        tr("Allow and connect"),
        () => {
          $("dialog").onclose = null;
          $("dialog").close();
          connectAll(missing);
        },
        "primary",
      ),
    );
    b.append(
      el("h3", "", tr("Open ChatGPT in the background?")),
      el(
        "p",
        "",
        tr("Tabs to open: {n} ({names}).", {
          n: missing.length,
          names: missing.map((p) => p.name).join(", "),
        }),
      ),
      el(
        "p",
        "",
        tr(
          "Dueto will write and send messages in these tabs, with the ChatGPT account signed in to this browser. This page stays in front, except for an instant when you turn on voice, which needs to show each tab once. If you don't allow it, nothing is opened.",
        ),
      ),
      row,
    );
    // Closing the dialog in any other way is also a no.
    $("dialog").onclose = () => say(tr("No ChatGPT tab was opened."));
  }
  for (const p of people) {
    if (missing.includes(p)) continue;
    const row = el("div", "tabRow"),
      state = el("span");
    row.append(el("strong", "", p.name), state);
    if (slots[p.side]) {
      const cut = button(tr("Disconnect"), async () => {
        await disconnect(p.side).catch((e) => say(tr(e.message)));
        openTabs();
      });
      state.dataset.tab = cut.dataset.off = p.side;
      row.append(
        button(tr("View tab"), async () => {
          const result = await extension("focus", { side: p.side }).catch((e) => ({ error: e.message }));
          if (result.error) say(tr(result.error));
        }),
        cut,
      );
    } else state.textContent = tr("Connected on another page");
    b.append(row);
  }
  renderTabs();
}

// Runs only after "Allow and connect".
async function connectAll(people) {
  try {
    for (const p of people) await connect(p.side);
    sfx.done();
    say(tr("ChatGPT tabs connected in the background."));
  } catch (e) {
    sfx.error();
    say(tr(e.message));
  }
}

$("tabs").onclick = openTabs;
