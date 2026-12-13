// Every phrase shown on screen must exist in site/pt-BR.js, and every entry there must be in use.
// Run with: python testes/rodar.py i18n
const fs = require("node:fs"),
  path = require("node:path"),
  vm = require("node:vm");
const root = path.join(__dirname, "..");
const read = (name) => fs.readFileSync(path.join(root, name), "utf8");
const list = (folder, ext) =>
  fs
    .readdirSync(path.join(root, folder), { recursive: true })
    .filter((f) => f.endsWith(ext))
    .map((f) => path.join(folder, f));

const portuguese = vm.runInNewContext(read("site/pt-BR.js") + ";portuguese");
const used = new Set(),
  scripts = [...list("site", ".js"), ...list("extensao", ".js")].filter((f) => !f.endsWith("pt-BR.js")),
  python = ["dueto.py", "modelos.py", "ponte.py"].map(read).join("\n"),
  code = scripts.map(read).join("\n"),
  html = list("site", ".html").map(read).join("\n"),
  problems = [];

for (const [, text] of html.matchAll(/data-t(?:\s[^>]*)?>([^<]+)</g))
  used.add(text.replace(/\s+/g, " ").trim());
for (const [, text] of html.matchAll(/data-label="([^"]+)"/g)) used.add(text);
// Any string that matches a phrase counts as used; the checks below find phrases that are missing.
for (const [, text] of (code + python.replace(/"\s*\n\s*"/g, "")).matchAll(/"((?:[^"\\\n]|\\.)*)"/g))
  if (text in portuguese) used.add(text);
// Keys without quotes, such as the mood captions, are covered by the loop above.

// tr("…"), tr(x ? "…" : "…"), Error("…"), Problem("…"), error: "…" and "error": "…"
function* calls(source, name) {
  for (const { index } of source.matchAll(new RegExp("\\b" + name + "\\(", "g"))) {
    let depth = 0,
      end = index + name.length,
      quoted = false;
    for (; end < source.length; end++) {
      const c = source[end];
      if (c === '"' && source[end - 1] !== "\\") quoted = !quoted;
      if (quoted) continue;
      if (c === "(") depth++;
      if (c === ")" && !--depth) break;
    }
    yield source.slice(index, end);
  }
}
const joined = python.replace(/"\s*\n\s*"/g, "");
const needed = [
  ...[...calls(code, "tr"), ...calls(code, "Error"), ...calls(joined, "Problem")].flatMap((call) =>
    [...call.matchAll(/"((?:[^"\\\n]|\\.)*)"/g)].map((m) => m[1]).filter((s) => /^[A-Z{].*[a-z]/.test(s)),
  ),
  ...[...(code + joined).matchAll(/"?error"?\s*[:=]\s*"([A-Z][^"\n]+)"/g)].map((m) => m[1]),
  ...used,
];
for (const phrase of new Set(needed)) if (!(phrase in portuguese)) problems.push("falta traduzir: " + phrase);
for (const [phrase, text] of Object.entries(portuguese)) {
  if (!used.has(phrase)) problems.push("sem uso: " + phrase);
  const holes = (s) => (s.match(/\{\w+\}/g) || []).sort().join();
  if (holes(phrase) !== holes(text)) problems.push("{valores} diferentes: " + phrase);
}
// Portuguese left in the code itself.
for (const f of [...scripts, ...list("site", ".html"), "dueto.py", "modelos.py", "ponte.py"])
  read(f)
    .split("\n")
    .forEach((line, k) => {
      if (/[ãõçáéíóúâêô]/i.test(line) && !/Português|intro:|received:|yours:/.test(line))
        problems.push(`português em ${f}:${k + 1}: ${line.trim().slice(0, 90)}`);
    });
if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log("i18n OK:", Object.keys(portuguese).length, "frases");
