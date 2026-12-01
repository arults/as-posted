import { registerActions } from "./site-actions.js";

const protocol = "nsdeploy-actions-v1";
const entries = [];

await registerActions({
  register(definition) {
    entries.push(definition);
  },
});

const peer = window.parent !== window ? window.parent : window.opener;
if (!peer) {
  document.body.textContent = "This page answers another desk. Open the shop to ask a question.";
} else {
  let connected = false;
  const ready = () => {
    if (!connected) peer.postMessage({ protocol, type: "ready" }, "*");
  };
  const interval = setInterval(ready, 250);
  ready();
  window.addEventListener("pagehide", () => clearInterval(interval), { once: true });
  window.addEventListener("message", (event) => {
    if (connected || event.source !== peer || event.data?.protocol !== protocol || event.data?.type !== "connect" || event.ports?.length !== 1) {
      return;
    }
    connected = true;
    clearInterval(interval);
    const caller = event.origin;
    const allowed = entries.filter((entry) => {
      const origins = Array.isArray(entry.callerOrigins) ? entry.callerOrigins : [];
      return entry.availability !== "local-only" && (origins.includes(caller) || origins.includes("*"));
    });
    const port = event.ports[0];
    port.onmessage = async ({ data }) => {
      const id = data?.id;
      try {
        if (data?.type === "catalog") {
          port.postMessage({
            id,
            ok: true,
            value: allowed.map(({ name, description, inputSchema, effect, availability }) => ({
              name,
              description,
              inputSchema,
              effect,
              availability,
            })),
          });
          return;
        }
        if (data?.type !== "execute") throw new Error("Invalid action request.");
        const entry = allowed.find((item) => item.name === data.name);
        if (!entry) throw new Error("That action is not on this board.");
        const value = await entry.execute(data.args || {}, { callerOrigin: caller });
        port.postMessage({ id, ok: true, value });
      } catch (error) {
        port.postMessage({ id, ok: false, error: String(error.message || error) });
      }
    };
    port.start();
  });
}
