"use strict";
// Shared by the room and the second-account page: the $ shortcut, saved preferences and languages.

const $ = (id) => document.getElementById(id);

const letters = "ABCDEFGH"; // one bridge channel per participant

// To add a language, create a file like pt-BR.js, load it in both pages and list it here.
const languages = {
  en: { name: "English", locale: "en", phrases: {} },
  pt: { name: "Português (Brasil)", locale: "pt-BR", phrases: portuguese },
};

const prefsKey = "dueto.ajustes.v1",
  prefs = { sound: true, voice: false, lang: navigator.language.startsWith("pt") ? "pt" : "en" };

try {
  Object.assign(prefs, JSON.parse(localStorage.getItem(prefsKey)));
} catch {}
if (!languages[prefs.lang]) prefs.lang = "en";

function savePrefs() {
  try {
    localStorage.setItem(prefsKey, JSON.stringify(prefs));
  } catch {}
}

// Every phrase is written in English in the code; tr() shows it in the chosen language.
// {name} in the phrase is replaced by values.name. Unknown phrases are shown as they are.
function tr(phrase, values = {}) {
  const text = languages[prefs.lang].phrases[phrase] || phrase;
  return text.replace(/\{(\w+)\}/g, (all, name) => values[name] ?? all);
}

// Translates the HTML: data-t marks an element's text, data-label its accessible name and tooltip.
function translatePage() {
  document.documentElement.lang = languages[prefs.lang].locale;
  for (const n of document.querySelectorAll("[data-t]")) {
    n.dataset.t ||= n.textContent.replace(/\s+/g, " ").trim();
    n.textContent = tr(n.dataset.t);
  }
  for (const n of document.querySelectorAll("[data-label]")) {
    n.setAttribute("aria-label", tr(n.dataset.label));
    if (n.matches("button")) n.title = tr(n.dataset.label);
  }
}
