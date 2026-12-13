"use strict";
// Face reactions, flying messages and text that appears gradually.

// People who asked the system for less motion do not see the animations.
const calm = matchMedia("(prefers-reduced-motion: reduce)");

// Short reactions play on top of the continuous animation of each state.
const moves = {
  hop: [["none", "scale(1.12,.84)", "translateY(-16%) scale(.93,1.1)", "scale(1.08,.9)", "none"], 520],
  joy: [
    ["none", "scale(1.14,.82)", "translateY(-12%) rotate(-7deg)", "scale(1.06,.93) rotate(5deg)", "none"],
    620,
  ],
  catch: [["none", "scale(1.16,.8)", "scale(.94,1.08)", "scale(1.03,.97)", "none"], 440],
  shake: [["none", "translateX(-7%)", "translateX(6%)", "translateX(-4%)", "translateX(2%)", "none"], 420],
};

function react(p, name) {
  const face = seats.get(p.id)?.face;
  if (!face) return;
  if (name === "joy") {
    face.classList.add("joy");
    setTimeout(() => face.classList.remove("joy"), 900);
  }
  if (calm.matches) return;
  const [frames, duration] = moves[name];
  face.firstChild.animate(
    frames.map((transform) => ({ transform })),
    { duration, easing: "ease-out" },
  );
}

function center(node) {
  const r = node.getBoundingClientRect();
  return [r.left + r.width / 2, r.top + r.height / 2];
}

// Makes every face look at a point on the screen.
function look(x, y) {
  for (const { face } of seats.values()) {
    const [cx, cy] = center(face),
      far = Math.max(140, Math.hypot(x - cx, y - cy));
    face.style.setProperty("--px", (x - cx) / far);
    face.style.setProperty("--py", (y - cy) / far);
  }
}

// The message flies in an arc to the face that will receive it.
function fly(from, p, color) {
  if (calm.matches || document.hidden) return;
  const [x0, y0] = center(from),
    [x1, y1] = center(seats.get(p.id).face),
    lift = 46 + Math.abs(x1 - x0) * 0.12,
    note = el("div", "note");
  note.style.background = color;
  document.body.append(note);
  const frames = Array.from({ length: 13 }, (_, k) => {
    const t = k / 12;
    return {
      transform:
        "translate(" +
        (x0 + (x1 - x0) * t) +
        "px," +
        (y0 + (y1 - y0) * t - lift * 4 * t * (1 - t)) +
        "px) rotate(" +
        (x1 >= x0 ? 1 : -1) * (t - 0.5) * 34 +
        "deg) scale(" +
        (0.5 + 0.7 * Math.sin(Math.PI * Math.min(1, t + 0.12))) +
        ")",
    };
  });
  note.animate(frames, { duration: 560, easing: "cubic-bezier(.45,.05,.4,1)" }).onfinish = () => {
    note.remove();
    sfx.pop();
    react(p, "catch");
    for (let k = 0; k < 7; k++) {
      const crumb = el("div", "crumb"),
        a = (k / 7) * Math.PI * 2 + 0.4,
        at = (d, s) =>
          "translate(" + (x1 + Math.cos(a) * d) + "px," + (y1 + Math.sin(a) * d) + "px) scale(" + s + ")";
      crumb.style.background = color;
      document.body.append(crumb);
      crumb.animate([{ transform: at(26, 1) }, { transform: at(66, 0) }], {
        duration: 420,
        easing: "cubic-bezier(.16,1,.3,1)",
      }).onfinish = () => crumb.remove();
    }
  };
}

// The text has already arrived in full and is saved; here it is only revealed.
function reveal(node, text, duration) {
  const feed = node.closest(".feed"),
    start = performance.now();
  node.textContent = "";
  requestAnimationFrame(function step(now) {
    if (!node.isConnected) return;
    const pinned = feed.scrollHeight - feed.scrollTop - feed.clientHeight < 60,
      t = !speaking ? 1 : Math.min(1, Math.max(0, now - start) / duration);
    node.textContent = text.slice(0, Math.ceil(text.length * t));
    if (pinned) feed.scrollTop = feed.scrollHeight;
    if (t < 1) requestAnimationFrame(step);
  });
}

// Switches screens with a transition when the browser allows it.
function morph(change) {
  if (calm.matches || document.hidden || !document.startViewTransition) return change();
  document.startViewTransition(change).ready.catch(() => {});
}
