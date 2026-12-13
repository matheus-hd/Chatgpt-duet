"use strict";
// Small pieces used by every other file: icons and element creation.

const paths = {
  settings:
    '<path d="M4 8h16M4 16h16"/><circle cx="9" cy="8" r="2.5" fill="currentColor"/><circle cx="15" cy="16" r="2.5" fill="currentColor"/>',
  sliders: '<path d="M5 5v14m7-14v14m7-14v14M2 10h6m1 4h6m1-7h6"/>',
  pen: '<path d="m4 16-1 5 5-1L20 8l-4-4zM13 7l4 4"/>',
  power: '<path d="M12 3v9M6.5 6.5a8 8 0 1 0 11 0"/>',
  menu: '<path d="M4 8h16M4 16h11"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  up: '<path d="M12 19V5m-6 6 6-6 6 6"/>',
  play: '<path d="M8 5.500v13l10.500-6.500z" fill="currentColor"/>',
  pause: '<path d="M9 6v12m6-12v12"/>',
  trash: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10.500 11v5m3-5v5"/>',
  voice: '<path d="M4 10v4m4-8v12m4-15v18m4-14v10m4-7v4"/>',
  endless:
    '<path d="M12 12C10 9.300 8.200 8 6.200 8a4 4 0 1 0 0 8c2 0 3.800-1.300 5.800-4Zm0 0c2 2.700 3.800 4 5.800 4a4 4 0 1 0 0-8c-2 0-3.800 1.300-5.800 4Z"/>',
  link: '<path d="m9.500 14.500 5-5M8 11l-2.500 2.500a3.900 3.900 0 0 0 5.500 5.500L13.500 16.500M16 13l2.500-2.500A3.900 3.900 0 0 0 13 5L10.500 7.500"/>',
  chat: '<path d="M20 14a3 3 0 0 1-3 3H9l-5 4V6a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3z"/>',
};

function icon(key) {
  return '<svg aria-hidden="true" viewBox="0 0 24 24">' + paths[key] + "</svg>";
}
document.querySelectorAll("[data-icon]").forEach((e) => (e.innerHTML = icon(e.dataset.icon)));

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
}

function button(label, fn, cls = "outline") {
  const b = el("button", cls, label);
  b.type = "button";
  b.onclick = fn;
  return b;
}

// A button that only acts on the second click.
function twice(content, ask, act, cls) {
  const b = button(
    "",
    () => {
      if (b.classList.contains("sure")) return act();
      b.classList.add("sure");
      b.textContent = ask;
    },
    cls,
  );
  b.innerHTML = content;
  b.onblur = b.onpointerleave = () => {
    b.classList.remove("sure");
    b.innerHTML = content;
  };
  return b;
}
