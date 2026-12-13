"use strict";
// Builds the page, fetches the models from the server and unlocks the room. Always loaded last.

function build() {
  $("pause").innerHTML = icon("pause");
  for (let k = 0; k < 8; k++) {
    const dot = el("span", "dot");
    dot.style.setProperty("--k", k / 7);
    if (k === 7) dot.innerHTML = icon("endless");
    $("dots").append(dot);
  }
  for (let k = 0; k < 14; k++) {
    const star = el("i");
    star.style.left = 4 + ((k * 37) % 89) + "%";
    star.style.top = 16 + ((k * 53) % 68) + "%";
    star.style.setProperty("--s", 2 + (k % 3) + "px");
    star.style.animationDelay = -k * 0.43 + "s";
    $("stars").append(star);
  }
}

async function init() {
  build();
  translatePage();
  $("draft").value = room.draft || "";
  render();
  try {
    const res = await fetch("/api/models");
    if (!res.ok) throw Error();
    info = await res.json();
  } catch {
    info = {
      models: [],
      notes: [["Local server unavailable. Restart Dueto."]],
    };
  }
  catalog = info.models.map((m) => ({ ...m, value: m.source + ":" + m.id }));
  catalog.push({
    source: "web",
    id: "aba",
    name: "ChatGPT web · automatic",
    value: webValue,
  });
  for (const r of rooms) r.limit = steps[level(r.limit)];
  for (const p of rooms.flatMap((r) => r.people)) {
    if (!p.model || p.model === "web:manual") p.model = webValue;
    if (!catalog.some((m) => m.value === p.model))
      catalog.unshift({
        source: "unavailable",
        value: p.model,
        name: p.model.split(":").slice(1).join(":"),
      });
  }
  ready = true;
  render();
  if (info.notes?.length) say(info.notes.map(([text, values]) => tr(text, values)).join(" "));
  reclaim(letters);
}

init();
