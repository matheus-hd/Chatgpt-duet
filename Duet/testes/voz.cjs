// ChatGPT voice through the real extension, in Chromium without Playwright (it pretends every tab is visible).
// The audio is real and silent. Run with: python testes/rodar.py voz
const http = require("node:http"),
  path = require("node:path"),
  fs = require("node:fs"),
  os = require("node:os"),
  assert = require("node:assert/strict"),
  { spawn } = require("node:child_process"),
  { chromium } = require("playwright-core");
const app = "http://127.0.0.1:8799",
  remote = "http://127.0.0.1:8789",
  sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "dueto-voz-")),
  ext = path.join(tmp, "ext");
fs.mkdirSync(ext);
const original = path.join(__dirname, "../extensao");
for (const f of fs.readdirSync(original)) {
  let src = fs
    .readFileSync(path.join(original, f), "utf8")
    .replaceAll("https://chatgpt.com", remote)
    .replaceAll("876[56]", "8799");
  if (f === "manifest.json") src = src.replace(remote + "/*", "http://127.0.0.1/*");
  fs.writeFileSync(path.join(ext, f), src);
}
const wav = Buffer.alloc(44 + 16000, 128); // 2 s of silence
wav.write("RIFF", 0);
wav.writeUInt32LE(16036, 4);
wav.write("WAVEfmt ", 8);
wav.writeUInt32LE(16, 16);
wav.writeUInt16LE(1, 20);
wav.writeUInt16LE(1, 22);
wav.writeUInt32LE(8000, 24);
wav.writeUInt32LE(8000, 28);
wav.writeUInt16LE(1, 32);
wav.writeUInt16LE(8, 34);
wav.write("data", 36);
wav.writeUInt32LE(16000, 40);
// Same structure and button states measured in ChatGPT on 2026-12-12.
const chat = `<!doctype html><meta charset="utf-8"><main></main><form data-chatgpt-composer><div contenteditable="true" role="textbox" style="min-height:20px"></div><span></span></form><script>
const area=document.querySelector("[role=textbox]"),main=document.querySelector("main"),slot=document.querySelector("span");let n=0;
area.oninput=()=>slot.innerHTML=area.innerText.trim()?'<button type="submit">↑</button>':'';
const log=(e)=>fetch("/log?"+e+"="+location.pathname.length+"."+(window.who||""));
document.querySelector("form").onsubmit=(ev)=>{ev.preventDefault();const p=area.innerText;area.innerText="";slot.innerHTML="";window.who=/Caio em/.test(p)?"C":/Chat B em/.test(p)?"B":window.who||"A";
 main.innerHTML='<div data-turn-key="'+crypto.randomUUID()+'"><div data-talvt-turn-state="in_progress"><div data-chatgpt-assistant-response><div data-dil-response></div></div></div></div>';
 setTimeout(()=>{history.replaceState({},"","/c/sala");const s=main.querySelector("[data-talvt-turn-state]");s.querySelector("[data-dil-response]").textContent="Fala "+(++n)+" de "+who;s.dataset.talvtTurnState="complete";
 const b=document.createElement("button");b.type="button";b.setAttribute("aria-pressed","false");b.textContent="Ler";s.append(b);let a;
 b.onclick=async()=>{if(b.getAttribute("aria-pressed")==="true"){a.pause();log("parou");b.setAttribute("aria-pressed","false");return}
  b.disabled=true;a=new Audio(URL.createObjectURL(await(await fetch("/wav")).blob()));a.onended=()=>{b.setAttribute("aria-pressed","false");log("fim")};
  try{await a.play();b.setAttribute("aria-pressed","true");log("toca")}catch(e){log(e.name)}b.disabled=false}},600)};
</script>`;
const log = [];
const server = http.createServer((q, r) => {
  if (q.url.startsWith("/log")) {
    log.push(q.url.slice(5).replace(/=\d+/, ""));
    return r.end();
  }
  if (q.url === "/wav") {
    r.writeHead(200, { "Content-Type": "audio/wav" });
    return r.end(wav);
  }
  r.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
  r.end(chat);
});
async function attach(match) {
  let t;
  for (let k = 0; k < 50 && !t; k++) {
    await sleep(300);
    t = await fetch("http://127.0.0.1:9333/json")
      .then((r) => r.json())
      .then((l) => l.find((x) => x.type === "page" && match(x.url)))
      .catch(() => 0);
  }
  const ws = new WebSocket(t.webSocketDebuggerUrl),
    wait = new Map();
  let id = 0;
  await new Promise((r) => (ws.onopen = r));
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    wait.get(m.id)?.(m.result);
  };
  const cdp = (method, params = {}) =>
    new Promise((r) => {
      wait.set(++id, r);
      ws.send(JSON.stringify({ id, method, params }));
    });
  const ev = (expression) =>
    cdp("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true }).then((r) => {
      if (r.exceptionDetails) throw Error(expression + "\n" + r.exceptionDetails.exception?.description);
      return r.result.value;
    });
  const until = async (x, ms = 40000) => {
    for (const end = Date.now() + ms; Date.now() < end; await sleep(150)) if (await ev(x)) return;
    throw Error("esperando " + x + "\n" + (await ev("document.body.innerText")) + "\n" + log.join());
  };
  const click = async (sel) => {
    await cdp("Page.bringToFront");
    const [x, y] = await ev(
      `(()=>{const e=document.querySelector("${sel}");e.scrollIntoView({block:"center"});const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()`,
    );
    for (const type of ["mousePressed", "mouseReleased"])
      await cdp("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: 1 });
  };
  return { ev, until, click };
}
let chrome;
server.listen(8789, "127.0.0.1", async () => {
  let code = 1;
  try {
    chrome = spawn(process.env.CHROMIUM || chromium.executablePath(), [
      "--user-data-dir=" + path.join(tmp, "perfil"),
      "--remote-debugging-port=9333",
      "--no-first-run",
      "--no-default-browser-check",
      "--window-position=-3000,0",
      "--window-size=1200,900",
      "--disable-features=CalculateNativeWinOcclusion",
      "--disable-extensions-except=" + ext,
      "--load-extension=" + ext,
      app,
    ]);
    const sala = await attach((u) => u === app + "/");
    const ready = `document.querySelector("#tabs")?.disabled === false`;
    await sala.until(ready, 60000);
    await sala.ev(`localStorage["dueto.ajustes.v1"]='{"lang":"pt"}';location.reload()`);
    await sleep(1000);
    await sala.until(ready, 60000);
    await sala.ev(
      `(()=>{document.querySelector("#add").click();const n=document.querySelector("#edit-name");n.value="Caio";n.oninput();document.querySelector("dialog").close();const l=document.querySelector("#limit");l.value=1;l.oninput()})()`,
    );
    await sala.click("#tabs");
    await sala.until(`document.querySelector("#dialog .primary")?.textContent === "Autorizar e conectar"`);
    await sala.click("#dialog .primary");
    await sala.until(`document.querySelector("#tabsCount").textContent === "3/3"`);
    assert.equal(await sala.ev(`document.visibilityState`), "visible", "a sala continua na frente");
    const send = (t = "") =>
      sala
        .ev(`(()=>{const d=document.querySelector("#draft");d.value=${JSON.stringify(t)};d.oninput()})()`)
        .then(() => sala.click("#send"));
    const notice = `document.querySelector("#notice").textContent`,
      status = `document.querySelector("#status").textContent`;
    // One click on the waves unlocks every tab and comes back to the room.
    await sala.click("#voice");
    await sala.until(`Object.values(slots).every((s) => s.loud)`);
    assert.equal(await sala.ev(`document.visibilityState`), "visible");
    // Three turns: each speech ends before the next one starts.
    await send("Tema");
    await sala.until(
      `${notice}.startsWith("Sequência concluída: 3") && !document.querySelector("[data-mood=talk]")`,
      60000,
    );
    assert.deepEqual(log, ["toca.A", "fim.A", "toca.B", "fim.B", "toca.C", "fim.C"]);
    log.length = 0;
    // Pausing cuts the speech in the tab.
    await send();
    for (let k = 0; k < 100 && !log.length; k++) await sleep(100);
    await sala.ev(`document.querySelector("#pause").click()`);
    await sleep(1500);
    assert.deepEqual(log, ["toca.A", "parou.A"]);
    assert.equal(await sala.ev(status), "Em pausa");
    // A new conversation reuses the tabs and keeps the sound.
    const tabs = async () =>
      (await fetch("http://127.0.0.1:9333/json").then((r) => r.json())).filter(
        (t) => t.type === "page" && t.url.startsWith(remote),
      ).length;
    const before = await tabs();
    log.length = 0;
    await sala.ev(`document.querySelector("#new").click()`);
    await sala.until(`document.querySelector("#count").textContent==="0 turnos"`);
    await sleep(1200); // the buttons are still moving into place
    await sala.ev(`(()=>{const l=document.querySelector("#limit");l.value=1;l.oninput()})()`);
    await send("Outro tema");
    await sala.until(
      `${notice}.startsWith("Sequência concluída: 3") && !document.querySelector("[data-mood=talk]")`,
      60000,
    );
    assert.deepEqual(log, ["toca.A", "fim.A", "toca.B", "fim.B", "toca.C", "fim.C"]);
    assert.equal(await tabs(), before);
    console.log("voz OK");
    code = 0;
  } catch (e) {
    console.error(log, e);
  }
  chrome?.kill();
  await sleep(1200);
  fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5 });
  process.exit(code);
});
