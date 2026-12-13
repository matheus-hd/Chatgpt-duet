// Functions executed inside the ChatGPT tabs opened by the bridge, and only there.
// Each one is copied to the tab on its own: it cannot use anything defined outside itself.
// IF CHATGPT CHANGES ITS LAYOUT, THIS IS THE FILE TO FIX. Selectors used:
//   [data-turn-key]                      one message exchange
//   [data-talvt-turn-state]              "in_progress" or "complete"
//   [data-chatgpt-assistant-response]    the reply; its text is in [data-dil-response]
//   form[data-chatgpt-composer]          the message box, which holds:
//     [contenteditable][role="textbox"]    the editor
//     button[type="submit"]                the send button
//     [data-composer-navigation-target]    the model name
//   button[aria-pressed]                 the read-aloud button, inside [data-talvt-turn-state]

// Types the message, sends it and waits for the final reply.
async function speakInChat({ prompt, path, previous, fresh, sent }) {
  let attempted = false;
  try {
    if (
      location.origin !== "https://chatgpt.com" ||
      (!fresh && location.pathname !== path) ||
      (fresh && location.pathname !== "/")
    )
      throw Error("The tab moved to another conversation. Disconnect it and connect again.");
    // Structural anchors of ChatGPT: they do not depend on the account language.
    const visible = (element) => element && element.getClientRects().length > 0;
    const normalize = (text) => text.replace(/\s+/g, " ").trim();
    // The site unmounts old turns; only the last one is always on the page.
    const lastTurn = () => [...document.querySelectorAll("[data-turn-key]")].at(-1);
    const turnState = (turn) => turn?.querySelector("[data-talvt-turn-state]")?.dataset.talvtTurnState;
    const answerText = (turn) =>
      [...(turn?.querySelectorAll("[data-chatgpt-assistant-response] [data-dil-response]") || [])]
        .map((el) => el.innerText)
        .join("\n\n")
        .trim();
    const wait = (test, milliseconds, failure) =>
      new Promise((resolve, reject) => {
        const check = () => {
          try {
            const value = test();
            if (value) {
              end();
              resolve(value);
            }
          } catch (error) {
            end();
            reject(error);
          }
        };
        const observer = new MutationObserver(check);
        const interval = setInterval(check, 450);
        const timeout = setTimeout(() => {
          end();
          reject(Error(failure));
        }, milliseconds);
        function end() {
          observer.disconnect();
          clearInterval(interval);
          clearTimeout(timeout);
        }
        observer.observe(document.documentElement, {
          subtree: true,
          childList: true,
          characterData: true,
          attributes: true,
        });
        check();
      });
    const editor = await wait(
      () =>
        [
          ...document.querySelectorAll(
            'form[data-chatgpt-composer] [contenteditable="true"][role="textbox"]',
          ),
        ].find(visible),
      20000,
      "Open the tab, sign in to ChatGPT and check that the message box is available.",
    );
    const before = lastTurn(),
      beforeKey = before?.dataset.turnKey;
    if (turnState(before) === "in_progress") throw Error("The tab is already writing a reply.");
    if ((fresh && before) || (!fresh && normalize(answerText(before)) !== normalize(previous)))
      throw Error(
        "The tab's history changed. Disconnect it and connect again to continue with the room's context.",
      );
    const draft = normalize(editor.innerText);
    // In new conversations the site restores the last typed text, even if it was already sent.
    if (draft && ![prompt, ...sent].some((text) => normalize(text) === draft))
      throw Error("There is a draft in the tab. Save or remove it before continuing.");
    editor.focus();
    document.execCommand("selectAll");
    if (
      !document.execCommand("insertText", false, prompt) ||
      normalize(editor.innerText) !== normalize(prompt)
    )
      throw Error("The ChatGPT editor did not accept the message.");
    const send = await wait(
      () => {
        const button = editor.closest("form").querySelector('button[type="submit"]');
        return visible(button) && !button.disabled && button;
      },
      10000,
      "The Send button is not available in the tab.",
    );
    attempted = true;
    send.click();
    const key = await wait(
      () => {
        const current = lastTurn()?.dataset.turnKey;
        return current !== beforeKey && current;
      },
      20000,
      "The tab did not confirm that the message was sent.",
    );
    let finalText = "",
      stableSince = 0;
    const text = await wait(
      () => {
        const turn = lastTurn();
        if (turn?.dataset.turnKey !== key)
          throw Error("Another message was sent in the tab during the turn.");
        if (turnState(turn) !== "complete" || location.pathname.includes("local-chatgpt")) return false;
        const value = answerText(turn);
        if (value !== finalText) {
          finalText = value;
          stableSince = Date.now();
          return false;
        }
        return value && Date.now() - stableSince >= 800 && value;
      },
      195000,
      "The tab did not confirm a final reply. Check whether ChatGPT showed a limit, an error or a login request.",
    );
    const model = document
      .querySelector('form[data-chatgpt-composer] [data-composer-navigation-target="reasoning"]')
      ?.innerText?.trim();
    return { text, path: location.pathname, model: model || "ChatGPT web" };
  } catch (error) {
    return { error: error.message, attempted };
  }
}
// Uses the read-aloud button of the last reply: it is the voice the account already uses in ChatGPT.
// aria-pressed stays on while the speech plays.
async function readAloud({ path }) {
  const button = () =>
      [...document.querySelectorAll("[data-turn-key]")]
        .at(-1)
        ?.querySelector("[data-talvt-turn-state] button[aria-pressed]"),
    on = () => button()?.getAttribute("aria-pressed") === "true",
    until = (test, milliseconds) =>
      new Promise((resolve) => {
        const check = () => {
            const value = test();
            if (value) end(value);
          },
          observer = new MutationObserver(check),
          interval = setInterval(check, 450),
          timeout = setTimeout(() => end(false), milliseconds);
        function end(value) {
          observer.disconnect();
          clearInterval(interval);
          clearTimeout(timeout);
          resolve(value);
        }
        observer.observe(document.documentElement, {
          subtree: true,
          childList: true,
          attributes: true,
        });
        check();
      });
  if (location.pathname !== path)
    return { error: "The tab moved to another conversation. Disconnect it and connect again." };
  globalThis.duetoHush = false;
  if (!(await until(() => button() && !button().disabled, 10000)))
    return { error: "The tab did not show the read-aloud button." };
  if (!on()) button().click();
  // Without sound permission, the button loads and goes back to the start without ever turning on.
  let loading = false;
  const start = await until(() => {
    if (on()) return "on";
    if (button()?.disabled) loading = true;
    else if (loading) return "off";
  }, 25000);
  if (start !== "on")
    return {
      error:
        "The browser blocked this tab's voice. Click Continue to unlock it. On the second-account page, use Unlock voice.",
    };
  // shortcut: speeches over 4.5 min are cut off, since the bridge turn expires in 5; raise both together.
  await until(() => !on() || globalThis.duetoHush, 270000);
  if (on()) button().click();
  return { text: "ok" };
}
// Makes readAloud stop reading.
function stopReading() {
  globalThis.duetoHush = true;
}
