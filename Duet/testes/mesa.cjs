// Table with 2 to 8 participants and a simulated /api/turn, using no quota.
// Run with: python testes/rodar.py mesa
const path = require("node:path"),
  assert = require("node:assert/strict"),
  { chromium } = require("playwright-core");
const exe = process.env.CHROMIUM || chromium.executablePath();
const out = path.join(__dirname, "capturas") + "/",
  app = "http://127.0.0.1:8799/",
  errors = [];
const texts = [
  "Acho que a melhor fruta para um piquenique é a uva: não precisa cortar, não escurece e todo mundo divide o mesmo cacho.\n\nE vocês, levariam o quê?",
  "Melancia, sem dúvida. Dá trabalho carregar, mas num dia quente ninguém reclama.",
  "Vocês esqueceram da tangerina. Ela já vem embalada e dividida em gomos.",
];
async function open(browser, opt, { seed, delay = 250, setup } = {}) {
  const c = await browser.newContext({ locale: "pt-BR", ...opt }),
    p = await c.newPage(),
    sent = [];
  p.fail = false;
  p.sent = sent;
  p.on("pageerror", (e) => errors.push(e.message));
  if (setup) await p.addInitScript(setup);
  if (seed) await p.addInitScript((r) => (localStorage["dueto.sessoes.v1"] ||= JSON.stringify(r)), seed);
  await p.route("**/api/turn", async (r) => {
    const body = r.request().postDataJSON();
    await new Promise((x) => setTimeout(x, delay));
    if (p.fail)
      return r
        .fulfill({
          status: 400,
          json: {
            error: "Chat {side} is disconnected. Click Connect tabs in the sidebar.",
            values: { side: body.side },
          },
        })
        .catch(() => {});
    sent.push(body);
    r.fulfill({ json: { model: "Instant", text: texts[(sent.length - 1) % 3] } }).catch(() => {});
  });
  await p.goto(app);
  await p.waitForFunction(
    () => !document.querySelector("#add").disabled || document.querySelectorAll(".seat").length === 8,
  );
  return p;
}
const count = (p, n) =>
  p.waitForFunction((n) => parseInt(document.querySelector("#count").textContent) >= n, n, {
    timeout: 60000,
  });
const status = (p, s) =>
  p.waitForFunction((s) => document.querySelector("#status").textContent === s, s, { timeout: 60000 });
const mood = (p, side, m) =>
  p.waitForFunction(
    ([s, m]) => document.querySelector(`.seat[data-side=${s}] .face`).dataset.mood === m,
    [side, m],
    { timeout: 60000 },
  );
async function add(p, name, prompt) {
  await p.locator("#add").click();
  if (name) await p.locator("#edit-name").fill(name);
  if (prompt) await p.locator("#edit-prompt").fill(prompt);
  await p.getByRole("button", { name: "Concluir" }).click();
}
async function say(p, text) {
  await p.locator("#draft").fill(text);
  await p.locator("#send").click();
}
(async () => {
  const b = await chromium.launch({ executablePath: exe });
  const desk = { viewport: { width: 1440, height: 860 } };

  // Two without customisation: raw messages, as before.
  {
    const p = await open(b, desk);
    await p.waitForTimeout(400);
    await p.screenshot({ path: out + "m-2vazia.png" });
    await p.locator("#limit").fill("1");
    await say(p, "Tema");
    await count(p, 3);
    await status(p, "Em pausa");
    assert.deepEqual(
      p.sent.map((s) => s.side),
      ["A", "B", "A"],
    );
    assert.deepEqual(
      p.sent.map((s) => s.messages.at(-1).content),
      ["Tema", texts[0], texts[1]],
    );
    assert.equal(p.sent[2].messages.length, 3);
    await p.context().close();
  }

  // Three, with name and prompt; editing, intervention, leaving the table.
  {
    const p = await open(b, desk);
    await p.locator(".seat[data-side=A]").click();
    await p.locator("#edit-name").fill("Ana");
    await p.locator("#edit-prompt").fill("Defenda a uva.");
    await p.waitForTimeout(300);
    await p.screenshot({ path: out + "m-editor.png" });
    await p.locator(".shape input").nth(2).check({ force: true });
    assert(await p.getByRole("button", { name: "Tirar da mesa" }).isDisabled(), "a mesa precisa de dois");
    await p.getByRole("button", { name: "Concluir" }).click();
    await add(p, "Caio", "Seja do contra.");
    assert.equal(await p.locator(".seat").count(), 3);
    await p.locator("#limit").fill("1"); // 3 turns
    await say(p, "Tema");
    await status(p, "Em conversa");
    await count(p, 3);
    await status(p, "Em pausa");
    assert.deepEqual(
      p.sent.map((s) => s.side),
      ["A", "B", "C"],
    );
    const [a, , c] = p.sent.map((s) => s.messages[0].content);
    assert.equal(
      a,
      "Você é Ana em uma conversa com Chat B e Caio.\n\nDefenda a uva.\n\nAs falas chegam com o nome de quem falou. Responda apenas com a sua próxima fala, sem escrever seu nome antes dela.\n\nTema",
    );
    assert(
      c.includes("Seja do contra.") && c.endsWith(`\n\nTema\n\nAna: ${texts[0]}\n\nChat B: ${texts[1]}`),
      c,
    );
    // Second round: the prompt is not repeated; the intervention becomes Caio's speech and reaches everyone.
    await say(p, "Fale de preço.");
    await count(p, 6);
    await status(p, "Em pausa");
    const a2 = p.sent[3].messages,
      b2 = p.sent[4].messages;
    assert.equal(a2[0].content, a);
    assert.equal(a2.at(-1).content, `Chat B: ${texts[1]}\n\nCaio: ${texts[2]}\n\nFale de preço.`);
    assert.equal(b2.at(-1).content, `Caio: ${texts[2]}\n\nFale de preço.\n\nAna: ${texts[0]}`);
    assert(
      p.sent[5].messages
        .at(-1)
        .content.startsWith("Na sua última fala, você também disse: Fale de preço.\n\nAna: "),
    );
    assert.equal(await p.locator(".bubble").count(), 1);
    assert.deepEqual((await p.locator(".added").allInnerTexts()).filter(Boolean).length, 1);
    // A prompt edited midway goes out with the next message; whoever leaves stays in the conversation.
    await p.locator(".seat[data-side=A]").click();
    await p.locator("#edit-prompt").fill("Defenda a manga.");
    await p.getByRole("button", { name: "Concluir" }).click();
    await p.locator(".seat[data-side=B]").click();
    const bye = p.locator(".danger");
    await bye.click();
    assert.equal(await p.locator(".seat").count(), 3);
    await bye.click();
    assert.equal(await p.locator(".seat").count(), 2);
    assert.equal(await p.locator(".reply strong", { hasText: "Chat B" }).count(), 2);
    await p.locator("#send").click();
    await count(p, 7);
    assert.equal(p.sent[6].side, "A");
    assert(
      p.sent[6].messages
        .at(-1)
        .content.startsWith(
          "Daqui em diante, siga estas instruções.\n\nVocê é Ana em uma conversa com Caio.\n\nDefenda a manga.",
        ),
    );
    await count(p, 8);
    assert.equal(p.sent[7].side, "C");
    // Reloading keeps the table.
    await p.reload();
    await p.waitForFunction(() => !document.querySelector("#add").disabled);
    assert.deepEqual(await p.locator(".seat strong").allInnerTexts(), ["Ana", "Caio"]);
    await p.context().close();
  }

  // Eight: limit, spin always in the same direction, speaker at the front, error with the right name.
  for (const [tag, opt] of [
    ["desk", desk],
    ["mob", { viewport: { width: 390, height: 800 }, hasTouch: true }],
    ["calm", { viewport: { width: 1000, height: 700 }, reducedMotion: "reduce" }],
  ]) {
    const p = await open(b, opt, { delay: 1300 });
    const names = ["Ana", "Beto", "Caio", "Duda", "Elisa", "Fábio", "Maria Antonieta da Silva", "Hugo"];
    for (const n of names.slice(2)) await add(p, n);
    assert.equal(await p.locator(".seat").count(), 8);
    assert(await p.locator("#add").isDisabled());
    assert.equal(
      new Set(
        await p.locator(".seat .face").evaluateAll((l) => l.map((f) => f.style.getPropertyValue("--skin"))),
      ).size,
      8,
    );
    await p.waitForTimeout(1100);
    await p.screenshot({ path: out + `m-${tag}-8vazia.png` });
    await p.locator("#limit").fill("7");
    await say(p, "Qual é a melhor fruta para levar num piquenique?");
    const angles = [];
    for (const [k, side] of [..."ABC"].entries()) {
      await mood(p, side, "think");
      if (opt.reducedMotion !== "reduce") await p.waitForTimeout(k ? 480 : 1000);
      if (k === 1) await p.screenshot({ path: out + `m-${tag}-giro.png` });
      await mood(p, side, "talk");
      const pos = await p.locator(".seat").evaluateAll((l) =>
        l.map((n) => ({
          s: n.dataset.side,
          y: n.getBoundingClientRect().top,
          f: n.classList.contains("front"),
        })),
      );
      const low = pos.reduce((m, q) => (q.y > m.y ? q : m));
      assert(low.s === side && low.f, "quem fala fica embaixo: " + JSON.stringify(pos));
      angles.push(
        await p.evaluate(() =>
          parseFloat(document.querySelector("#tabletop").style.getPropertyValue("--angle")),
        ),
      );
      if (k === 1) {
        await p.waitForTimeout(500);
        await p.screenshot({ path: out + `m-${tag}-fala.png` });
      }
    }
    assert.deepEqual(
      angles.map((a) => Math.round(a - angles[0])),
      [0, -45, -90],
    );
    p.fail = true;
    await mood(p, "D", "worry");
    assert((await p.locator("#notice").innerText()).startsWith("Duda desconectado"));
    await p.waitForTimeout(300);
    await p.screenshot({ path: out + `m-${tag}-erro.png` });
    const o = await p.evaluate(() => [
      document.documentElement.scrollWidth - innerWidth,
      document.documentElement.scrollHeight - innerHeight,
    ]);
    assert.deepEqual(o, [0, 0], "sobra de rolagem");
    await p.context().close();
  }

  // Sending while someone thinks or speaks: it joins that speech, without cutting it or pausing.
  {
    const p = await open(b, desk, { delay: 2500 });
    await add(p, "Caio");
    await p.locator("#limit").fill("7");
    await say(p, "Tema");
    await mood(p, "A", "think");
    await say(p, "Extra um.");
    assert.equal(await p.locator(".pending .added").innerText(), "Extra um.");
    await mood(p, "A", "talk");
    assert.equal(await p.locator(".added").last().innerText(), "Extra um.");
    await mood(p, "B", "talk");
    await say(p, "Extra dois.");
    assert.equal(
      await p.locator(".seat[data-side=B] .face").getAttribute("data-mood"),
      "talk",
      "a fala não é cortada",
    );
    assert.equal(await p.locator("#status").innerText(), "Em conversa");
    await p.screenshot({ path: out + "m-extra.png" });
    // Typing during the speech holds the table until you send.
    await mood(p, "C", "talk");
    await p.locator("#draft").fill("Extra tr");
    await p.waitForTimeout(4000);
    assert.equal(p.sent.length, 3);
    assert.equal(await p.locator("#hint").innerText(), "A mesa espera você enviar.");
    assert(await p.locator(".seat[data-side=C]").evaluate((n) => n.classList.contains("front")));
    await say(p, "Extra três.");
    await count(p, 4);
    const at = (k) => p.sent[k].messages.at(-1).content;
    assert.equal(p.sent[3].side, "A");
    assert(at(1).endsWith(`Ana: ${texts[0]}\n\nExtra um.`.replace("Ana", "Chat A")));
    assert(at(2).endsWith(`Chat A: ${texts[0]}\n\nExtra um.\n\nChat B: ${texts[1]}\n\nExtra dois.`));
    assert.equal(
      at(3),
      `Na sua última fala, você também disse: Extra um.\n\nChat B: ${texts[1]}\n\nExtra dois.\n\nCaio: ${texts[2]}\n\nExtra três.`,
    );
    // Clearing the draft also releases the table.
    await p.locator("#draft").fill("desisti");
    await p.waitForTimeout(3500);
    const held = p.sent.length;
    await p.locator("#draft").fill("");
    await count(p, held + 1);
    // Start over, even with a turn on its way.
    await p.locator("#pause").click();
    await status(p, "Em pausa");
    await p.locator("#options").click();
    const reset = p.locator("#dialog .danger");
    await reset.click();
    assert.equal(await p.locator(".seat").count(), 3);
    await p.screenshot({ path: out + "m-zero.png" });
    await Promise.all([p.waitForNavigation(), reset.click()]);
    await p.waitForFunction(() => !document.querySelector("#add").disabled);
    assert.equal(await p.locator(".seat").count(), 2);
    assert.equal(await p.locator(".item").count(), 1);
    assert.equal(await p.locator("#count").innerText(), "0 turnos");
    await p.locator(".seat[data-side=A]").click();
    assert.equal(await p.locator("#edit-model").inputValue(), "web:aba");
    await p.context().close();
  }

  // A long conversation only scrolls inside its column.
  {
    const turns = Array.from({ length: 60 }, (_, k) => ({
      who: k % 2,
      heard: k ? "Fala\n\nIntervenção" : "Tema",
      text: k % 3 ? "Fala longa. ".repeat(40) : "Fala",
      model: "x",
    }));
    const p = await open(b, desk, {
      seed: [
        {
          id: "longa",
          seed: "Tema",
          models: ["web:aba", "web:aba"],
          limit: 10,
          draft: "",
          pending: "",
          turns,
        },
      ],
    });
    const [page, win, feed] = await p.evaluate(() => [
      document.documentElement.scrollHeight,
      innerHeight,
      document.querySelector("#feed").scrollHeight,
    ]);
    assert.equal(page, win);
    assert(feed > win * 3);
    await p.context().close();
  }

  // Conversation saved by the two-chat version.
  {
    const old = [
      {
        id: "velha",
        seed: "Tema",
        models: ["web:aba", "codex:sumiu"],
        limit: 8,
        draft: "",
        pending: "",
        turns: [
          { who: 0, heard: "Tema", text: "Um", model: "x" },
          { who: 1, heard: "Um\n\nSegredo", text: "Dois", model: "x" },
          { who: 0, heard: "Dois", text: "Três", model: "x" },
        ],
      },
    ];
    const p = await open(b, desk, { seed: old });
    assert.deepEqual(await p.locator(".reply strong").allInnerTexts(), ["Chat A", "Chat B", "Chat A"]);
    assert.equal(
      await p
        .locator(".bubble")
        .nth(1)
        .innerText()
        .then((t) => t.replace("Você: ", "").trim()),
      "Segredo",
    );
    assert.equal(await p.locator("#limit").getAttribute("aria-valuetext"), "10 turnos");
    await p.locator("#send").click();
    await p.waitForFunction(() =>
      document.querySelector("#notice").textContent.includes("Chat B está indisponível"),
    );
    await p.locator(".seat[data-side=B]").click();
    await p.locator("#edit-model").selectOption("web:aba");
    await p.getByRole("button", { name: "Concluir" }).click();
    await p.locator("#limit").fill("0");
    await p.locator("#send").click();
    await count(p, 4);
    assert.deepEqual(
      p.sent[0].messages.map((m) => m.content),
      ["Um\n\nSegredo", "Dois", "Três"],
    );
    await p.context().close();
  }

  // ∞, sounds, deleting and voice: the next one waits for the speech.
  {
    const p = await open(b, desk, {
      setup: () => {
        window.tones = 0;
        const real = AudioContext.prototype.createOscillator;
        AudioContext.prototype.createOscillator = function () {
          tones++;
          return real.call(this);
        };
      },
    });
    const spoken = [];
    let hushes = 0,
      mute = false;
    await p.route("**/api/web/speak", async (r) => {
      spoken.push(r.request().postDataJSON().side);
      await new Promise((x) => setTimeout(x, 1000));
      r.fulfill(
        mute
          ? { status: 400, json: { error: "O navegador bloqueou a voz desta aba." } }
          : { json: { text: "ok" } },
      ).catch(() => {});
    });
    await p.route("**/api/web/hush", (r) => {
      hushes++;
      r.fulfill({ json: {} });
    });
    await add(p);
    const seen = [];
    for (let k = 0; k < 8; k++) {
      await p.locator("#limit").fill(String(k));
      seen.push(await p.locator("#limit").getAttribute("aria-valuetext"));
    }
    assert.deepEqual(seen, [
      "1 turno",
      "3 turnos",
      "5 turnos",
      "10 turnos",
      "20 turnos",
      "25 turnos",
      "30 turnos",
      "Sem limite",
    ]);
    assert((await p.evaluate(() => tones)) > 7);
    await p.locator("#voice").click();
    await say(p, "Oi");
    await count(p, 1);
    await p.waitForTimeout(400);
    assert.equal(p.sent.length, 1, "o próximo turno precisa esperar a fala");
    await count(p, 3);
    assert.deepEqual(spoken.slice(0, 3), ["A", "B", "C"]);
    assert.equal(hushes, 0);
    // Pausing midway silences the tab; blocked sound pauses and explains.
    await p.locator("#pause").click();
    await p.waitForFunction(() => document.querySelector("#status").textContent === "Em pausa");
    await p.waitForTimeout(300);
    assert.equal(hushes, 1);
    mute = true;
    await p.locator("#send").click();
    await p.waitForFunction(() => document.querySelector("#notice").textContent.includes("bloqueou a voz"));
    assert.equal(await p.locator("#status").innerText(), "Em pausa");
    await p.locator("#voice").click();
    await p.locator("#send").click();
    await count(p, 5);
    await p.locator("#limit").fill("0");
    await status(p, "Em pausa");
    await p.locator("#new").click();
    await p.waitForFunction(() => document.querySelectorAll(".item").length === 2);
    assert.equal(await p.locator(".seat").count(), 3, "a conversa nova mantém a mesa");
    await p.waitForTimeout(700);
    await p.locator(".item").nth(1).hover();
    await p.locator(".bin").nth(1).click();
    assert.equal(await p.locator(".item").count(), 2);
    await p.locator(".bin").nth(1).click();
    assert.equal(await p.locator(".item").count(), 1);
    await p.locator("#options").click();
    await p.locator("dialog input[type=checkbox]").uncheck();
    await p.keyboard.press("Escape");
    const before = await p.evaluate(() => tones);
    await p.locator("#voice").click();
    assert.equal(await p.evaluate(() => tones), before);
    await p.context().close();
  }
  // Two languages: the choice applies at once, is remembered and reaches the GPTs.
  {
    const p = await open(b, { ...desk, locale: "en-US" });
    assert.equal(await p.locator("#tabsLabel").innerText(), "Connect tabs");
    await p.locator(".seat[data-side=A]").click();
    await p.locator("#edit-prompt").fill("Defend grapes.");
    await p.getByRole("button", { name: "Done" }).click();
    await p.locator("#limit").fill("0");
    await say(p, "Topic");
    await status(p, "Paused");
    assert(p.sent[0].messages[0].content.startsWith("You are Chat A in a conversation with Chat B."));
    assert.equal(p.sent[0].lang, "en");
    await p.screenshot({ path: out + "m-en.png" });
    await p.locator("#options").click();
    await p.locator("#language").selectOption("pt");
    assert.equal(await p.locator("#dialogTitle").innerText(), "Ajustes");
    await p.screenshot({ path: out + "m-idioma.png" });
    await p.keyboard.press("Escape");
    assert.equal(await p.locator("#status").innerText(), "Em pausa");
    assert.equal(await p.locator("html").getAttribute("lang"), "pt-BR");
    await p.reload();
    await p.waitForFunction(() => !document.querySelector("#add").disabled);
    assert.equal(await p.locator("#tabsLabel").innerText(), "Conectar abas");
    await p.locator("#send").click();
    await count(p, 2);
    assert.equal(p.sent[1].lang, "pt");
    // Without the extension, the button explains how to install it.
    await p.locator("#tabs").click();
    await p.locator("#dialog ol").waitFor();
    await p.screenshot({ path: out + "m-instalar.png" });
    await p.context().close();
  }
  const p = await b.newPage({ viewport: { width: 1000, height: 900 }, locale: "pt-BR" });
  await p.goto(app + "ponte#ABCD");
  await p.waitForTimeout(1800);
  await p.screenshot({ path: out + "m-ponte.png" });
  assert.deepEqual(errors, []);
  await b.close();
  console.log("mesa OK");
})().catch((e) => {
  console.error(errors, e);
  process.exit(1);
});
