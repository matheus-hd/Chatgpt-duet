// The real extension in two browser profiles, with a page that imitates ChatGPT.
// Run with: python testes/rodar.py extensao
const { chromium } = require("playwright-core");
const fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const app = "http://127.0.0.1:8799",
  contexts = [],
  logs = [],
  requests = [];
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "dueto-teste-"));
const remote = "http://127.0.0.1:8789",
  extension = path.join(temp, "extensao");
fs.mkdirSync(extension);
const original = path.join(__dirname, "../extensao");
for (const f of fs.readdirSync(original)) {
  let src = fs
    .readFileSync(path.join(original, f), "utf8")
    .replaceAll("https://chatgpt.com", remote)
    .replaceAll("876[56]", "8799");
  if (f === "manifest.json") src = src.replace(remote + "/*", "http://127.0.0.1/*");
  fs.writeFileSync(path.join(extension, f), src);
}
const http = require("node:http");
let server;
const browser = process.env.CHROMIUM || chromium.executablePath();
// Reproduces the interface measured on 2026-12-11: no data-testid, only the last turn mounted,
// "complete" state before the reply and draft restored in new conversations.
const fixture = `<!doctype html><meta charset="utf-8"><main></main>
<form data-chatgpt-composer><div contenteditable="true" role="textbox" style="white-space:pre-wrap;min-height:20px"></div>
<button type="button" data-composer-navigation-target="reasoning">Modelo do teste</button><span></span></form>
<script>
const area=document.querySelector("[role=textbox]"), transcript=document.querySelector("main"), slot=document.querySelector("span");let count=0;
if(location.pathname==="/")area.innerText=localStorage.draft||"";
const button=()=>{slot.innerHTML=area.innerText.trim()?'<button type="submit" aria-label="Enviar">↑</button>':'<button type="button" aria-label="Voz">~</button>';};
button();area.oninput=()=>{if(location.pathname==="/")localStorage.draft=area.innerText;setTimeout(button,50);};
document.querySelector("form").onsubmit=(event)=>{
  event.preventDefault();
  const prompt=area.innerText;area.innerText="";window.recordPrompt?.(prompt);
  slot.innerHTML='<button type="button" aria-label="Parar">■</button>';
  transcript.innerHTML='<div data-turn-key="'+crypto.randomUUID()+'"><div data-talvt-turn-state="complete"><div data-user-message-bubble></div></div></div>';
  const state=transcript.querySelector("[data-talvt-turn-state]");state.firstChild.innerText=prompt;
  history.replaceState({},"","/c/local-chatgpt%3Ateste");
  setTimeout(()=>{state.dataset.talvtTurnState="in_progress";state.insertAdjacentHTML("beforeend",'<div data-chatgpt-assistant-response><div data-dil-response>(parcial)</div></div>');history.replaceState({},"","/c/sala-de-teste");},500);
  setTimeout(()=>{state.querySelector("[data-dil-response]").textContent="Resposta "+(++count)+" para: "+prompt;state.dataset.talvtTurnState="complete";button();},2400);
};
</script>`;
async function profile() {
  const context = await chromium.launchPersistentContext(fs.mkdtempSync(path.join(temp, "perfil-")), {
    executablePath: browser,
    headless: true,
    locale: "pt-BR",
    ignoreDefaultArgs: ["--disable-extensions"],
    args: ["--disable-extensions-except=" + extension, "--load-extension=" + extension],
  });
  contexts.push(context);
  context.on("page", (p) => p.on("pageerror", (e) => logs.push(e.message)));
  await context.exposeBinding("recordPrompt", ({ page }, prompt) => requests.push({ page, prompt }));
  return context;
}
(async () => {
  try {
    server = http.createServer((req, res) => {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(fixture);
    });
    await new Promise((resolve) => server.listen(8789, "127.0.0.1", resolve));
    while (Object.values(await fetch(app + "/api/web/status").then((r) => r.json())).some(Boolean))
      await new Promise((r) => setTimeout(r, 2000));
    const c1 = await profile(),
      c2 = await profile();
    const p1 = await c1.newPage(),
      p2 = await c2.newPage();
    const ui = p1,
      turns = (n) =>
        ui.waitForFunction((n) => parseInt(document.querySelector("#count").textContent) === n, n, {
          timeout: 65000,
        }),
      // Every tab of the first profile, as the browser itself sees them.
      tabs = () =>
        c1
          .serviceWorkers()[0]
          .evaluate(() =>
            chrome.tabs.query({}).then((l) => l.map((t) => ({ url: t.url, active: t.active }))),
          ),
      notice = (text) =>
        ui.waitForFunction((t) => document.querySelector("#notice").textContent.includes(t), text, {
          timeout: 35000,
        }),
      startNew = async () => {
        await ui.locator("#new").click();
        await ui.waitForFunction(() => document.querySelector("#room").classList.contains("fresh"));
      },
      linked = (text) =>
        ui.waitForFunction((t) => document.querySelector("#tabsCount").textContent === t, text),
      allow = ui.getByRole("button", { name: "Autorizar e conectar" }),
      refuse = ui.getByRole("button", { name: "Não autorizar" });
    // Outdated extension: the room explains and does not offer to connect.
    await ui.route("**/api/web/setup", (r) => r.fulfill({ json: { folder: "x", version: "9.9.9" } }));
    await ui.goto(app);
    await ui.locator("#tabs:not(:disabled)").click();
    await ui.waitForFunction(() => document.querySelector("#dialogBody").textContent.includes("9.9.9"));
    assert.equal(await allow.count(), 0);
    await ui.unroute("**/api/web/setup");
    await ui.keyboard.press("Escape");
    // Refusing opens nothing, whether by the button, by Esc or by just sending a message.
    const before = await tabs();
    await ui.locator("#tabs").click();
    await refuse.waitFor();
    await ui.screenshot({ path: path.join(__dirname, "capturas/autorizar.png") });
    await refuse.click();
    await notice("Nenhuma aba do ChatGPT foi aberta");
    await ui.locator("#tabs").click();
    await allow.waitFor();
    await ui.keyboard.press("Escape");
    await notice("Nenhuma aba do ChatGPT foi aberta");
    await ui.locator("#draft").fill("Sem autorização");
    await ui.locator("#send").click();
    await notice("desconectado");
    await p2.goto(app + "/ponte");
    p2.once("dialog", (d) => d.dismiss());
    await p2.locator("#bindB").click();
    await p2.waitForFunction(() => document.querySelector("#msg").textContent.startsWith("Nenhuma aba"));
    await ui.waitForTimeout(1500);
    assert.deepEqual(await tabs(), before);
    assert.equal(c2.pages().filter((p) => p.url().startsWith(remote)).length, 0);
    assert.equal(requests.length, 0);
    // Second account on /ponte takes B; the room asks only for A, and opens it behind.
    p2.on("dialog", (d) => d.accept());
    await p2.locator("#bindB").click();
    await p2.waitForFunction(() => document.querySelector("#stateB").textContent === "Conectado");
    await ui.locator("#tabs").click();
    await allow.waitFor();
    assert((await ui.locator("#dialogBody").innerText()).includes("1 (Chat A)"));
    await allow.click();
    await linked("1/2");
    const opened = (await tabs()).filter((t) => t.url?.startsWith(remote));
    assert.equal(opened.length, 1);
    assert(!opened[0].active, "a aba abre em segundo plano");
    await startNew();
    await ui.locator("#limit").fill("0");
    await ui.locator("#draft").fill("Qual é a primeira ideia?");
    await ui.locator("#send").click();
    await turns(1);
    await ui.locator("#send").click();
    await turns(2);
    assert.equal(requests.length, 2);
    assert.equal(requests[0].page.context(), c1);
    assert.equal(requests[1].page.context(), c2);
    assert.equal(requests[1].prompt, "Resposta 1 para: Qual é a primeira ideia?");

    await ui.locator("#draft").fill("Inclua um exemplo.");
    await ui.locator("#send").click();
    await turns(3);
    assert.equal(requests[0].page, requests[2].page);
    assert(requests[2].prompt.endsWith("\n\nInclua um exemplo."));
    assert(!requests[2].prompt.includes("Intervenção"));
    assert(!requests.some((r) => r.prompt.includes("(parcial)")));
    await p2.locator("#offB").click();
    await p2.waitForFunction(() => document.querySelector("#stateB").textContent === "Desconectado");
    await startNew();
    await ui.locator("#limit").fill("0");
    await ui.locator("#add").click();
    await ui.locator("#edit-name").fill("Caio");
    await ui.getByRole("button", { name: "Concluir" }).click();
    await linked("1/3");
    await ui.locator("#tabs").click();
    await allow.click();
    await linked("3/3");
    // Reloading the room takes the same tabs back without opening any.
    const three = (await tabs()).length;
    await ui.reload();
    await linked("3/3");
    assert.equal((await tabs()).length, three);
    await ui.locator("#tabs").click();
    await ui.locator(".tabRow").first().waitFor();
    assert.equal(await allow.count(), 0);
    await ui.screenshot({ path: path.join(__dirname, "capturas/conectadas.png") });
    await ui.keyboard.press("Escape");
    await ui.locator("#draft").fill("Nova sala");
    await ui.locator("#send").click();
    await turns(1);
    await ui.locator("#send").click();
    await turns(2);
    await ui.locator("#send").click();
    await turns(3);
    assert.equal(requests.length, 6);
    assert.equal(new Set(requests.slice(3).map((r) => r.page)).size, 3);
    assert(requests[5].prompt.startsWith("Você é Caio em uma conversa com Chat A e Chat B."));
    assert(
      requests[5].prompt.includes("Chat A: Resposta") && requests[5].prompt.includes("Chat B: Resposta"),
    );
    assert.equal(requests[3].page.context(), c1);
    assert.equal(requests[4].page.context(), c1);
    assert.notEqual(requests[3].page, requests[4].page);
    const cut = async (side) => {
      await ui.locator("#tabs").click();
      await ui.locator(`[data-off=${side}]`).click();
      await ui.waitForFunction((s) => !document.querySelector(`[data-off=${s}]`), side);
      await allow.waitFor();
      await ui.keyboard.press("Escape");
    };
    await cut("A");
    // A draft the bridge did not type must be preserved.
    const other = await c1.newPage();
    await other.goto(remote);
    await other.evaluate(() => {
      localStorage.draft = "rascunho do usuário";
    });
    await ui.locator("#tabs").click();
    await allow.click();
    await linked("3/3");
    await startNew();
    await ui.locator("#draft").fill("Terceira sala");
    await ui.locator("#send").click();
    await ui.waitForFunction(
      () => document.querySelector("#notice").textContent.includes("Há um rascunho"),
      null,
      { timeout: 35000 },
    );
    assert.equal(requests.length, 6);
    // Shutting down mid-turn: releases the tabs and stops the server.
    await other.evaluate(() => localStorage.removeItem("draft"));
    await cut("A");
    await ui.locator("#tabs").click();
    await allow.click();
    await linked("3/3");
    await ui.locator("#send").click();
    await ui.waitForFunction(
      () => document.querySelector(".seat[data-side=A] .face").dataset.mood === "think",
    );
    await ui.waitForTimeout(800);
    await ui.locator("#power").click();
    await ui.waitForFunction(() => document.querySelector("#status").textContent === "Desligado");
    await linked("0/3");
    assert.deepEqual(await ui.evaluate(() => Object.keys(sessionStorage)), []);
    assert((await ui.locator("#notice").innerText()).startsWith("Dueto desligado"));
    assert(await ui.locator("#send").isDisabled());
    let up = true;
    for (let k = 0; k < 20 && up; k++) {
      await new Promise((r) => setTimeout(r, 500));
      up = await fetch(app, { signal: AbortSignal.timeout(400) }).then(
        () => true,
        () => false,
      );
    }
    assert(!up);
    await ui.screenshot({ path: path.join(__dirname, "capturas/desligado.png") });
    assert.deepEqual(logs, []);
    console.log(
      "OK: recusa não abre nada; abas em segundo plano; extensão real em dois perfis; A → B → A; intervenção; três chats em um perfil; recarregar; desvínculo; desligar.",
    );
  } catch (e) {
    for (const c of contexts)
      for (const p of c.pages())
        console.error(
          p.url(),
          (
            await p
              .locator("body")
              .innerText()
              .catch(() => "")
          ).slice(-750),
        );
    throw e;
  } finally {
    await Promise.all(contexts.map((c) => c.close()));
    server?.close();
    fs.rmSync(temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
