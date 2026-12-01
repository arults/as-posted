import { createRuntime, CANT_SEE, NOT_POSTED } from "./runtime/runtime.mjs";

const SUGGESTIONS = [
  { desk: "counter", label: "Open Saturday?", question: "Are you open Saturday?" },
  { desk: "counter", label: "Open Sunday?", question: "Are you open Sunday?" },
  { desk: "counter", label: "A day pass?", question: "How much is a day pass?" },
  { desk: "counter", label: "Size 42 harness?", question: "Do you have a size 42 harness?" },
  { desk: "hire", label: "Size 39 harness?", question: "Do you have a size 39 harness?" },
];

const deskLabel = {
  counter: "Loft Hire — Counter",
  hire: "Loft Hire — Hire desk",
};

const boardKicker = {
  counter: "Counter board",
  hire: "Hire board",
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
const boardLines = document.getElementById("board-lines");
const boardKickerEl = document.getElementById("board-kicker");

const HOURS = /\d{1,2}(?::\d{2})?\s*(?:am|pm)?\s*[–—-]\s*\d{1,2}(?::\d{2})?\s*(?:am|pm)?\.?/i;

let currentDesk = "counter";
let pendingConsent = null;
let pendingHit = null;
let boardRequest = 0;

function renderHero(text) {
  const value = String(text || "");
  const hours = value.match(HOURS);
  hero.replaceChildren();
  if (!hours) {
    hero.textContent = value;
    return;
  }
  const span = document.createElement("span");
  span.className = "hours";
  span.textContent = hours[0];
  hero.append(value.slice(0, hours.index), span, value.slice(hours.index + hours[0].length));
}

function fitHero() {
  const tone = stage.dataset.tone || "idle";
  const max = tone === "refused" ? 76 : tone === "posted" ? 48 : 36;
  const width = stage.clientWidth - 16;
  const narrow = width < 520;
  const oneLineFloor = narrow ? 16 : tone === "refused" ? 28 : 30;
  if (width < 40) return;
  hero.style.whiteSpace = "nowrap";
  let size = max;
  hero.style.fontSize = `${size}px`;
  while (size > oneLineFloor && hero.scrollWidth > width + 1) {
    size -= 1;
    hero.style.fontSize = `${size}px`;
  }
  if (hero.scrollWidth > width + 1) {
    hero.style.whiteSpace = "normal";
    const wrapSize = narrow ? 22 : Math.min(max, 40);
    hero.style.fontSize = `${wrapSize}px`;
  }
}

const IDLE_HERO = "Only what's posted.";
const IDLE_LINE = "Try Open Saturday? Sunday is not on the board.";

function show(result, detail, tone, hit) {
  renderHero(result);
  line.textContent = detail;
  stage.dataset.tone = tone;
  fitHero();
  if (hit !== undefined) markBoard(hit);
}

function focusAnswer() {
  stage.focus({ preventScroll: true });
}

function markBoard(hit) {
  pendingHit = hit || null;
  for (const item of boardLines.children) {
    const on = Boolean(pendingHit) && item.textContent === pendingHit;
    item.classList.toggle("is-hit", on);
    if (on) item.setAttribute("aria-current", "true");
    else item.removeAttribute("aria-current");
  }
}

function hideConsent() {
  consentBox.hidden = true;
  pendingConsent = null;
}

async function renderBoard(name) {
  const request = ++boardRequest;
  const board = await runtime.loadBoard(name);
  if (request !== boardRequest) return;
  boardKickerEl.textContent = boardKicker[name] || "On the board";
  boardLines.replaceChildren();
  for (const text of board.lines) {
    const item = document.createElement("li");
    item.textContent = text;
    boardLines.append(item);
  }
  markBoard(pendingHit);
}

async function setDesk(name) {
  currentDesk = name;
  deskEl.textContent = deskLabel[name] || name;
  document.getElementById("desk-counter").setAttribute("aria-pressed", String(name === "counter"));
  document.getElementById("desk-hire").setAttribute("aria-pressed", String(name === "hire"));
  await renderBoard(name);
}

function requestConsent(request) {
  return new Promise((resolve) => {
    pendingConsent = { request, resolve };
    const name = request.network === "hire" ? "Hire desk" : request.network;
    consentText.textContent = `Load the ${name} network? It may only say a line from its board.`;
    document.getElementById("consent-yes").textContent =
      request.network === "hire" ? "Load hire desk" : `Load ${request.network}`;
    show(`Load the ${name}?`, "It may only say a line from its board.", "idle", null);
    consentBox.hidden = false;
  });
}

function visitorRouter() {
  const url = document.getElementById("byok-url").value.trim();
  const model = document.getElementById("byok-model").value.trim();
  const key = document.getElementById("byok-key").value;
  if (!url && !model && !key) return { kind: "local-board-reader" };
  if (!url || !model || !key) return { incomplete: true };
  return { kind: "visitor-router", url, model, key };
}

async function ask(question) {
  const text = String(question || "").trim();
  if (!text) {
    show(IDLE_HERO, IDLE_LINE, "idle", null);
    focusAnswer();
    return;
  }
  const router = visitorRouter();
  if (router.incomplete) {
    show("Add all three.", "The router, the model, and the key, or leave them all empty.", "idle", null);
    return;
  }
  hideConsent();
  show("…", "Reading the published board.", "idle", null);
  const outcome = await runtime.ask({
    question: text,
    networkName: currentDesk,
    router,
    onConsentNeeded: requestConsent,
  });
  if (outcome.desk && outcome.desk !== currentDesk && outcome.result !== CANT_SEE) {
    await setDesk(outcome.desk);
  }
  if (outcome.result === CANT_SEE) {
    show(CANT_SEE, "The other desk was not loaded.", "refused", null);
    focusAnswer();
    return;
  }
  if (outcome.result === NOT_POSTED || !outcome.ok) {
    show(NOT_POSTED, "The board has no line for that.", "refused", null);
    focusAnswer();
    return;
  }
  const from = outcome.desk === "hire" ? "Exact line from the Hire board." : "Exact line from the Counter board.";
  show(outcome.result, from, "posted", outcome.result);
  focusAnswer();
}

document.getElementById("desk-counter").addEventListener("click", async () => {
  hideConsent();
  pendingHit = null;
  await setDesk("counter");
  show(IDLE_HERO, "You are at the Counter. Try Open Saturday?", "idle", null);
});

document.getElementById("desk-hire").addEventListener("click", async () => {
  hideConsent();
  pendingHit = null;
  await setDesk("hire");
  show(IDLE_HERO, "You are at the Hire desk. Try Size 42 harness? Size 39 is not posted.", "idle", null);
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
  button.addEventListener("click", async () => {
    questionInput.value = item.question;
    pendingHit = null;
    await setDesk(item.desk);
    ask(item.question);
  });
  questionRow.append(button);
}

window.addEventListener("resize", () => fitHero());
setDesk("counter").then(() => fitHero());
