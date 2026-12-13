"use strict";
// Dialogs: connections, settings and participant editing.

function modal(name) {
  $("dialogTitle").textContent = name;
  const b = $("dialogBody");
  b.replaceChildren();
  $("dialog").onclose = null;
  if (!$("dialog").open) $("dialog").showModal();
  return b;
}

$("connect").onclick = () => {
  const b = modal(tr("Connections"));
  b.append(
    el("h3", "", tr("ChatGPT web")),
    el("p", "", tr("Each participant gets a ChatGPT tab, opened in the background with your permission.")),
    button(tr("Connect tabs"), openTabs, "primary"),
    el(
      "p",
      "second",
      tr("To use a second account, open this address in another browser profile: {address}", {
        address: location.origin + "/ponte",
      }),
    ),
    el("h3", "", tr("ChatGPT through Codex")),
    el(
      "p",
      "",
      tr(
        "Uses the CLI login on this computer. The catalogue models appear when you click a face. Access depends on your account.",
      ),
    ),
    el("h3", "", tr("OpenAI API")),
    el(
      "p",
      "",
      tr(
        info.api
          ? "Environment key found. The text models returned by the API appear in the selector."
          : "To use your key, set OPENAI_API_KEY in the environment and restart the program. The API is billed separately.",
      ),
    ),
    ...(info.notes || []).map(([text, values]) => el("p", "", tr(text, values))),
  );
};

$("options").onclick = () => {
  const b = modal(tr("Settings")),
    sound = el("input"),
    lab = el("label", "switch", tr("Button and animation sounds")),
    language = el("select"),
    name = el("label", "", tr("Language"));
  sound.type = "checkbox";
  sound.checked = prefs.sound;
  sound.onchange = () => {
    prefs.sound = sound.checked;
    savePrefs();
    sfx.up();
  };
  lab.append(sound);
  name.htmlFor = language.id = "language";
  for (const [code, { name }] of Object.entries(languages)) language.append(new Option(name, code));
  language.value = prefs.lang;
  language.onchange = () => {
    prefs.lang = language.value;
    savePrefs();
    translatePage();
    say();
    render();
    $("options").onclick();
    $("language").focus();
  };
  b.append(
    name,
    language,
    lab,
    el(
      "p",
      "",
      tr("Name, prompt, face and model belong to each participant: click their face at the table."),
    ),
    el("h3", "", tr("Start over")),
    el(
      "p",
      "",
      tr(
        "Deletes every conversation, participant, prompt and setting in this browser. It cannot be undone. The conversations on the ChatGPT site stay there.",
      ),
    ),
    twice(tr("Start over"), tr("Really delete everything?"), startOver, "outline danger"),
  );
};

// Reloading also discards a turn that is still on its way.
function startOver() {
  stop();
  hush();
  localStorage.removeItem(key);
  localStorage.removeItem(prefsKey);
  location.reload();
}

// First value from 0 to 7 that nobody at the table is using.
function free(used) {
  return [0, 1, 2, 3, 4, 5, 6, 7].find((k) => !used.includes(k));
}

$("add").onclick = () => {
  const { people } = room,
    p = person(free(people.map((q) => letters.indexOf(q.side))), people.at(-1).model);
  p.shape = free(people.map((q) => q.shape));
  p.color = free(people.map((q) => q.color));
  people.push(p);
  save();
  render();
  sfx.pop();
  react(p, "hop");
  edit(p);
};

function modelSelect(p) {
  const select = el("select");
  for (const [source, label] of [
    ["codex", "ChatGPT account · Codex"],
    ["api", "OpenAI API"],
    ["web", "In the browser"],
    ["unavailable", "Unavailable"],
  ]) {
    const group = el("optgroup");
    group.label = tr(label);
    for (const m of catalog) {
      if (m.source !== source || (source === "unavailable" && m.value !== p.model)) continue;
      const o = el(
        "option",
        "",
        source === "unavailable" ? tr("{name} · unavailable", { name: m.name }) : tr(m.name),
      );
      o.value = m.value;
      o.disabled = source === "unavailable";
      group.append(o);
    }
    if (group.children.length) select.append(group);
  }
  return select;
}

// Each field applies immediately; a new prompt goes out with the person's next message.
function edit(p) {
  if (!ready) return;
  if (running) {
    stop();
    say(tr("Conversation paused to edit {name}.", { name: p.name }));
    render();
  }
  const b = modal(p.name),
    changed = () => {
      save();
      render();
    },
    field = (label, node, key, fallback = "") => {
      const name = el("label", "", label);
      name.htmlFor = node.id = "edit-" + key;
      node.value = p[key];
      node.oninput = () => {
        p[key] = node.value.trim() || fallback;
        changed();
      };
      b.append(name, node);
      return node;
    },
    picker = (label, key, options, draw) => {
      const set = el("fieldset", "picker " + key);
      set.append(el("legend", "", label));
      options.forEach(([name], k) => {
        const box = el("label"),
          input = el("input", "sr");
        input.type = "radio";
        input.name = key;
        input.checked = p[key] === k;
        input.setAttribute("aria-label", tr(name));
        input.onchange = () => {
          p[key] = k;
          b.style.setProperty("--skin", tint(p));
          sfx.tick(k);
          changed();
          react(p, "joy");
        };
        box.title = tr(name);
        box.append(input, draw(k));
        set.append(box);
      });
      b.append(set);
    };
  b.style.setProperty("--skin", tint(p));
  const name = field(tr("Name"), el("input"), "name", "Chat " + p.side);
  name.maxLength = 24;
  name.addEventListener("input", () => ($("dialogTitle").textContent = p.name));
  const prompt = field(tr("Initial prompt"), el("textarea"), "prompt");
  prompt.rows = 3;
  prompt.maxLength = 8000;
  prompt.placeholder = tr(
    "Who they are, what they defend, how they talk. E.g.: you are a stubborn Italian chef.",
  );
  picker(tr("Face"), "shape", bodies, (k) => {
    const face = makeFace({ shape: k, color: p.color }, "face mini");
    // The colour comes from the dialog, so it follows the choice below.
    face.style.removeProperty("--skin");
    return face;
  });
  picker(tr("Colour"), "color", colors, (k) => {
    const dot = el("i", "swatch");
    dot.style.background = colors[k][1];
    return dot;
  });
  field(tr("Model"), modelSelect(p), "model");
  if (selection(p).source === "web")
    b.append(el("p", "", tr("On the second-account page, this is Chat {side}.", { side: p.side })));
  const row = el("div", "actions"),
    out = twice(tr("Remove from the table"), tr("Really remove?"), () => leave(p), "outline danger");
  // The conversation needs two people, and whoever is thinking will still reply.
  out.disabled = room.people.length < 3 || waiting === p.id;
  row.append(
    out,
    button(tr("Done"), () => $("dialog").close(), "primary"),
  );
  b.append(row);
}

function leave(p) {
  const k = room.people.indexOf(p);
  if (speaking === p.id) hush();
  if (failed === p.id) failed = null;
  room.people.splice(k, 1);
  if (k < room.at) room.at--;
  room.at %= room.people.length;
  $("dialog").close();
  sfx.trash();
  save();
  render();
  say(tr("{name} left the table.", { name: p.name }));
}
