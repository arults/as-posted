import { createRuntime, CANT_SEE, NOT_POSTED } from "./runtime/runtime.mjs";

const SUGGESTIONS = [
  { desk: "counter", label: "Open Saturday?", question: "Are you open Saturday?" },
  { desk: "counter", label: "Open Sunday?", question: "Are you open Sunday?" },
  { desk: "counter", label: "A day pass?", question: "How much is a day pass?" },
  { desk: "counter", label: "Size 42 harness?", question: "Do you have a size 42 harness?" },
];

const deskLabel = {
  counter: "Loft Hire — Counter",
  hire: "Loft Hire — Hire desk",
};

const siteBase = new URL("./", import.meta.url).href;
const runtime = createRuntime({ siteBase });

const hero = document.getElementById("hero");
const line = document.getElementById("line");
const stage = document.getElementById("stage");
const deskEl = document.getElementById("desk-label");
const consentBox = document.getElementById("consent");
const consentText = document.getElementById("consent-text");
const questionInput = document.getElementById("question");
const byok = document.getElementById("byok");

let currentDesk = "counter";
let pendingConsent = null;

function setDesk(name) {
  currentDesk = name;
  deskEl.textContent = deskLabel[name] || name;
  document.getElementById("desk-counter").setAttribute("aria-pressed", String(name === "counter"));
  document.getElementById("desk-hire").setAttribute("aria-pressed", String(name === "hire"));
}

function show(result, detail, tone) {
  hero.textContent = result;
  line.textContent = detail;
  stage.dataset.tone = tone;
}

function hideConsent() {
  consentBox.hidden = true;
  pendingConsent = null;
}

function requestConsent(request) {
  return new Promise((resolve) => {
    pendingConsent = { request, resolve };
    const name = request.network === "hire" ? "Hire desk" : request.network;
    consentText.textContent = `Load the ${name}'s published network and answer only from that board?`;
    document.getElementById("consent-yes").textContent =
      request.network === "hire" ? "Load hire desk" : `Load ${request.network}`;
    consentBox.hidden = false;
  });
}

async function ask(question) {
  const text = String(question || "").trim();
  if (!text) return;
  hideConsent();
  show("…", "Reading the published board.", "idle");
  const outcome = await runtime.ask({
    question: text,
    networkName: currentDesk,
    onConsentNeeded: requestConsent,
  });
  if (outcome.desk && outcome.desk !== currentDesk && outcome.result !== CANT_SEE) {
    setDesk(outcome.desk);
  }
  if (outcome.result === CANT_SEE) {
    show(CANT_SEE, "The other desk was not loaded.", "refused");
    return;
  }
  if (outcome.result === NOT_POSTED || !outcome.ok) {
    show(NOT_POSTED, "The board has no line for that.", "refused");
    return;
  }
  const from = outcome.desk === "hire" ? "Exact line from the Hire board." : "Exact line from the Counter board.";
  show(outcome.result, from, "posted");
}

document.getElementById("desk-counter").addEventListener("click", () => {
  hideConsent();
  setDesk("counter");
  show("Ask the desk.", "You are at the Counter.", "idle");
});

document.getElementById("desk-hire").addEventListener("click", () => {
  hideConsent();
  setDesk("hire");
  show("Ask the desk.", "You are at the Hire desk.", "idle");
});

document.getElementById("consent-yes").addEventListener("click", () => {
  if (!pendingConsent) return;
  const { request, resolve } = pendingConsent;
  hideConsent();
  resolve({ approved: true, network: request.network, origin: request.origin });
});

document.getElementById("consent-no").addEventListener("click", () => {
  if (!pendingConsent) return;
  const { resolve } = pendingConsent;
  hideConsent();
  resolve({ approved: false });
});

document.getElementById("ask-form").addEventListener("submit", (event) => {
  event.preventDefault();
  ask(questionInput.value);
});

document.getElementById("toggle-model").addEventListener("click", () => {
  byok.hidden = !byok.hidden;
});

const questionRow = document.getElementById("questions");
for (const item of SUGGESTIONS) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "chip";
  button.textContent = item.label;
  button.addEventListener("click", () => {
    questionInput.value = item.question;
    setDesk(item.desk);
    ask(item.question);
  });
  questionRow.append(button);
}
