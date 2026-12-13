"use strict";
// Face drawings. To create a new face or colour, add an item to bodies or colors (and its name to pt-BR.js).

const disc = '<path class="skin" d="M50 12C78 12 93 28 93 53S77 92 50 92 7 78 7 53 22 12 50 12Z"/>',
  bodies = [
    [
      "Antenna",
      '<g class="extra"><path class="stem" d="M50 10V-5"/><circle class="skin" cx="50" cy="-8" r="6"/></g><path class="skin" d="M50 8C82 8 92 18 92 50S82 92 50 92 8 82 8 50 18 8 50 8Z"/>',
    ],
    [
      "Curl",
      '<g class="extra"><path class="stem" d="M50 14C48 2 56-8 66-5c7 3 4 12-3 10"/></g><path class="skin" d="M50 10C76 10 94 28 94 54S76 92 50 92 6 80 6 54 24 10 50 10Z"/>',
    ],
    [
      "Cat",
      '<g class="extra"><path class="skin" d="M9 44 11 2Q12-4 17 0L46 20ZM91 44 89 2Q88-4 83 0L54 20Z"/></g>' +
        disc,
    ],
    [
      "Bear",
      '<g class="extra"><circle class="skin" cx="19" cy="17" r="15"/><circle class="skin" cx="81" cy="17" r="15"/></g>' +
        disc,
    ],
    [
      "Cloud",
      '<circle class="skin" cx="50" cy="52" r="34"/>' +
        Array.from({ length: 8 }, (_, k) => {
          const a = (k * Math.PI) / 4;
          return (
            '<circle class="skin" cx="' +
            (50 + 29 * Math.cos(a)) +
            '" cy="' +
            (51 + 27 * Math.sin(a)) +
            '" r="16"/>'
          );
        }).join(""),
    ],
    ["Drop", '<path class="skin" d="M50-8C56 14 95 28 95 58 95 82 76 92 50 92S5 82 5 58C5 28 44 14 50-8Z"/>'],
    [
      "Crystal",
      '<g class="extra"><path class="stem" d="M38 14 30-4M62 14 70-4"/></g><path class="skin" d="M42 9Q50 4 58 9L86 25Q95 30 95 40V63Q95 72 86 77L58 91Q50 95 42 91L14 77Q5 72 5 63V40Q5 30 14 25Z"/>',
    ],
    [
      "Bunny",
      '<g class="extra"><ellipse class="skin" cx="33" cy="1" rx="10" ry="24" transform="rotate(-8 33 1)"/><ellipse class="skin" cx="67" cy="1" rx="10" ry="24" transform="rotate(8 67 1)"/></g>' +
        disc,
    ],
  ],
  colors = [
    ["Green", "#b5ee88"],
    ["Orange", "#ffab82"],
    ["Blue", "#8ec5ff"],
    ["Yellow", "#ffd968"],
    ["Lilac", "#cfa8ff"],
    ["Pink", "#ff9fc6"],
    ["Turquoise", "#74e0cb"],
    ["Cream", "#f1e7d3"],
  ];

function eye(x) {
  return (
    '<g class="eye"><ellipse class="white" cx="' +
    x +
    '" cy="46" rx="12" ry="13.500"/><g class="pupil"><circle cx="' +
    x +
    '" cy="46" r="7"/><circle class="glint" cx="' +
    (x + 2.5) +
    '" cy="43" r="2.300"/></g></g>'
  );
}

function makeFace(p, cls = "face") {
  const n = el("div", cls);
  n.setAttribute("aria-hidden", "true");
  n.style.setProperty("--skin", tint(p));
  n.innerHTML =
    '<svg viewBox="-6 -18 112 114"><g class="dots"><circle cx="0" cy="8" r="4"/><circle cx="-1" cy="-5" r="5.500"/><circle cx="6" cy="-19" r="7"/></g><g class="body">' +
    bodies[p.shape][1] +
    '<g class="features">' +
    eye(34) +
    eye(66) +
    '<path class="lids" d="M24 48q10 8 20 0M56 48q10 8 20 0"/><path class="brow" d="M25 27q9-5 18-1"/><path class="brow right" d="M57 26q9-4 18 1"/><path class="mouth" d="M40 68Q50 76 60 68Q50 76 40 68Z"/></g></g></svg>';
  return n;
}
