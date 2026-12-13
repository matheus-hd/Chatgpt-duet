"use strict";
// Sounds, generated on the fly (there are no audio files).

let audio;

// A sound that slides from one frequency to another (Hz) over time seconds.
function tone(from, to, time, { type = "sine", gain = 0.07, at = 0 } = {}) {
  if (!prefs.sound) return;
  audio ||= new AudioContext();
  if (audio.state === "suspended") audio.resume();
  const osc = audio.createOscillator(),
    amp = audio.createGain(),
    t = audio.currentTime + at;
  osc.type = type;
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + time);
  amp.gain.setValueAtTime(0.0001, t);
  amp.gain.exponentialRampToValueAtTime(gain, t + 0.006);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + time);
  osc.connect(amp).connect(audio.destination);
  osc.start(t);
  osc.stop(t + time + 0.02);
}

const sfx = {
  down: () => tone(300, 170, 0.045, { type: "triangle", gain: 0.09 }),
  up: () => tone(520, 700, 0.05, { type: "triangle", gain: 0.06 }),
  tick: (k) => tone(420 + k * 75, 460 + k * 75, 0.06, { type: "triangle" }),
  endless: () =>
    [523, 659, 784, 1047, 1319].forEach((f, k) => tone(f, f * 1.01, 0.3, { gain: 0.05, at: k * 0.06 })),
  send: () => tone(280, 920, 0.16),
  pop: () => tone(460, 980, 0.08, { gain: 0.09 }),
  boing: () => tone(260, 620, 0.2, { gain: 0.09 }),
  spin: () => tone(130, 250, 0.5, { gain: 0.08 }),
  trash: () => tone(420, 110, 0.2, { type: "triangle" }),
  error: () => [0, 0.13].forEach((at) => tone(230, 170, 0.12, { type: "triangle", at })),
  done: () => [659, 880].forEach((f, k) => tone(f, f, 0.22, { gain: 0.06, at: k * 0.11 })),
};

// A click has a press and a release, like a key.
addEventListener("pointerdown", (e) => e.target.closest?.("button, select") && sfx.down());

addEventListener("click", (e) => e.target.closest?.("button") && sfx.up());
