// Messenger between the Dueto pages (room and /ponte) and worker.js: a page cannot talk to the extension directly.
if (/^http:\/\/127\.0\.0\.1:876[56]\/(ponte)?$/.test(location.href.split("#")[0])) {
  window.addEventListener("message", async (event) => {
    if (event.source !== window || event.origin !== location.origin || event.data?.kind !== "dueto.request")
      return;
    const { id, action, data } = event.data;
    try {
      const result = await chrome.runtime.sendMessage({ action, data });
      window.postMessage({ kind: "dueto.response", id, ...result }, location.origin);
    } catch {
      window.postMessage(
        {
          kind: "dueto.response",
          id,
          error: "Extension unavailable. Reload this page.",
        },
        location.origin,
      );
    }
  });
}
