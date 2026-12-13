"use strict";
// What each button and field in the room does.

$("draft").oninput = () => {
  room.draft = $("draft").value;
  save();
  if (passing && !timer && !room.draft.trim()) deliver();
  look(...center($("draft")));
  render();
};

addEventListener("pointermove", (e) => look(e.clientX, e.clientY), { passive: true });

$("send").onclick = () => {
  if ($("send").disabled) return;
  if (prefs.voice) unlockVoice().catch((e) => say(tr(e.message)));
  const value = $("draft").value.trim();
  const first = !room.seed;
  sfx.send();
  if (first) room.seed = value;
  else if (value) {
    const p = room.people.find((q) => q === target());
    inject(value);
    if (p) fly($("send"), p, "#fff");
  }
  room.draft = "";
  $("draft").value = "";
  save();
  if (first) morph(startLoop);
  else startLoop();
};

$("draft").onkeydown = (e) => {
  if (e.key !== "Enter" || e.shiftKey || e.isComposing) return;
  e.preventDefault();
  $("send").click();
};

$("limit").oninput = () => {
  const at = $("limit").valueAsNumber;
  if (steps[at] === room.limit) return;
  room.limit = steps[at];
  if (at === 7) {
    sfx.endless();
    room.people.forEach((p) => react(p, "joy"));
  } else sfx.tick(at);
  save();
  render();
};

$("voice").onclick = () => {
  const web = webPeople().length;
  if (!prefs.voice && !web)
    return say(tr("The voice comes from the ChatGPT tabs. Choose ChatGPT web as someone's model."));
  prefs.voice = !prefs.voice;
  if (prefs.voice) unlockVoice().catch((e) => say(tr(e.message)));
  savePrefs();
  say(
    tr(
      !prefs.voice
        ? "Voice conversation off."
        : web < room.people.length
          ? "Voice conversation on. Only participants using ChatGPT web speak."
          : "Voice conversation on, with ChatGPT's own voice.",
    ),
  );
  // Turning voice off mid-speech only mutes it; the conversation goes on.
  if (!prefs.voice && speaking) endSpeech();
  render();
};

$("pause").onclick = () => {
  stop();
  if (!busy) hush();
  say(tr(busy ? "The reply in progress will finish before the pause." : "Conversation paused."));
  render();
};

$("new").onclick = () => {
  if (!room.seed && !room.draft) {
    $("side").classList.remove("open");
    $("draft").focus();
    return;
  }
  const r = makeRoom(room.people);
  rooms.unshift(r);
  morph(() => switchRoom(r));
  save();
  $("draft").focus();
};

$("menu").onclick = () => $("side").classList.add("open");

$("closeSide").onclick = () => $("side").classList.remove("open");

$("power").onclick = async () => {
  stop();
  hush();
  try {
    off = true; // before asking, so the tabs let go without a warning
    await post("shutdown");
    ready = false;
    say(tr("Dueto is off and the tabs are disconnected. Open Iniciar.cmd to come back."));
  } catch (e) {
    off = false;
    say(tr("Could not shut down.") + " " + e.message);
  }
  render();
};
