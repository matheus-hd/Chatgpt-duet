"use strict";
// The round table: position of each seat, spin and expression of each face.

// Who is at the front of the table.
function front() {
  return speaking || waiting || passing || next().id;
}

// Face state; each name has its animation in app.css ([data-mood=…]).
function mood(p) {
  if (off) return "sleep";
  if (waiting) return waiting === p.id ? "think" : "listen";
  if (speaking) return speaking === p.id ? "talk" : "listen";
  if (failed === p.id) return "worry";
  return running ? "listen" : "idle";
}

function caption(p, state) {
  return tr(
    {
      sleep: "Shut off",
      think: "Thinking…",
      talk: "Replying…",
      listen: "Listening",
      worry: "Needs attention",
      idle: next() !== p ? "Paused" : room.seed ? "Speaks next" : "Opens the conversation",
    }[state],
  );
}

function makeSeat(p) {
  const { id } = p,
    seat = button(
      "",
      () => {
        react(p, "joy");
        edit(room.people.find((q) => q.id === id));
      },
      "seat",
    ),
    name = el("strong"),
    foot = el("small"),
    tag = el("span", "tag"),
    mat = el("i", "mat"),
    s = { seat, name, foot, mat };
  tag.append(name, foot);
  seat.append(tag);
  $("arena").append(seat);
  $("tabletop").append(mat);
  seats.set(id, s);
  return s;
}

// Lays out the seats and spins until the speaker is at the front, at the bottom.
function setTable() {
  const { people } = room,
    ahead = front(),
    step = 360 / people.length,
    f = people.findIndex((p) => p.id === ahead);
  let delta = (((-f * step - spin) % 360) + 360) % 360;
  // Half turns always go the same way, so two chats do not swing back and forth.
  if (delta > 179.9) delta -= 360;
  if (Math.abs(delta) > 1 && busy) sfx.spin();
  spin += delta;
  for (const [id, s] of seats)
    if (!people.some((p) => p.id === id)) {
      s.seat.remove();
      s.mat.remove();
      seats.delete(id);
    }
  people.forEach((p, k) => {
    const s = seats.get(p.id) || makeSeat(p),
      angle = k * step + spin,
      x = Math.sin((angle * Math.PI) / 180),
      y = 1 - Math.cos((angle * Math.PI) / 180),
      far = Math.hypot(x, y) || 1,
      first = k === f,
      state = mood(p),
      looks = p.shape + "," + p.color;
    if (s.looks !== looks) {
      const face = makeFace(p);
      if (s.face) s.face.replaceWith(face);
      else s.seat.prepend(face);
      s.face = face;
      s.looks = looks;
    }
    s.seat.dataset.side = p.side;
    s.seat.style.setProperty("--angle", angle + "deg");
    s.seat.classList.toggle("front", first);
    s.mat.style.setProperty("--angle", k * step + "deg");
    s.mat.style.background = tint(p);
    s.mat.classList.toggle("lit", first);
    s.face.dataset.mood = state;
    // Listeners look at whoever is at the front; the speaker looks at the group.
    s.face.style.setProperty("--tx", first ? 0 : x / far);
    s.face.style.setProperty("--ty", first ? -0.35 : y / far);
    s.face.style.setProperty("--side", x < 0 ? -1 : 1);
    s.name.textContent = p.name;
    s.foot.textContent = caption(p, state);
    s.seat.title = tr("Edit {name}", { name: p.name });
    s.seat.setAttribute("aria-label", s.seat.title + ". " + caption(p, state));
  });
  $("tabletop").style.setProperty("--angle", spin + "deg");
  $("arena").style.setProperty("--lamp", tint(people[f]));
  $("seated").textContent = tr("{n} of 8", { n: people.length });
  $("add").disabled = !ready || people.length === 8;
  $("add").hidden = running || busy || off;
}
