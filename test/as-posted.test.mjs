import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { test } from "node:test";

import {
  CANT_SEE,
  NOT_POSTED,
  citeBoard,
  classifyDesk,
  pickLine,
  requiredKeys,
} from "../src/board.mjs";
import {
  parseLinks,
  parseManifest,
  parsePeerNetworkUrl,
  resolveNamedPeer,
  validateNetworkDefinition,
} from "../src/manifest.mjs";
import { createRuntime } from "../src/runtime.mjs";
import { validate_network } from "./official/validation.gen.mjs";
import { registerActions } from "../site/runtime/site-actions.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const site = path.join(root, "site");

async function readSite(rel) {
  return JSON.parse(await readFile(path.join(site, rel), "utf8"));
}

function fileFetch(siteBase = "https://asposted.example/") {
  return async (url) => {
    const href = String(url);
    const base = siteBase.endsWith("/") ? siteBase : `${siteBase}/`;
    if (!href.startsWith(base)) {
      return new Response("not on this origin", { status: 403, headers: { "content-type": "text/plain" } });
    }
    const rel = decodeURIComponent(href.slice(base.length).split("?")[0]);
    try {
      const body = await readFile(path.join(site, rel));
      return new Response(body, {
        status: 200,
        headers: {
          "content-type": rel.endsWith(".json") ? "application/json" : "text/plain",
          "access-control-allow-origin": "*",
        },
      });
    } catch {
      return new Response("missing", { status: 404 });
    }
  };
}

function runtime(opts = {}) {
  return createRuntime({
    siteBase: "https://asposted.example/",
    fetchImpl: fileFetch("https://asposted.example/"),
    ...opts,
  });
}

const counterBoard = await readSite("boards/counter.json");
const hireBoard = await readSite("boards/hire.json");

const SATURDAY = "Saturday we are open 10am\u20134pm.";
const WEEKDAYS = "Weekdays we are open 10am\u20136pm.";

test("cite gate allows an exact board line", () => {
  const cited = citeBoard(SATURDAY, counterBoard);
  assert.equal(cited.ok, true);
  assert.equal(cited.result, SATURDAY);
});

test("cite gate refuses a paraphrase", () => {
  const cited = citeBoard("We are open on Saturday until 4.", counterBoard);
  assert.equal(cited.ok, false);
  assert.equal(cited.result, NOT_POSTED);
});

test("cite gate refuses an invented sentence", () => {
  const cited = citeBoard("Sunday we are open 10am\u20134pm.", counterBoard);
  assert.equal(cited.ok, false);
  assert.equal(cited.result, NOT_POSTED);
});

test("cite gate allows the fixed Not posted refusal", () => {
  const cited = citeBoard("Not posted.", counterBoard);
  assert.equal(cited.ok, false);
  assert.equal(cited.result, NOT_POSTED);
});

test("matcher returns the Saturday line", () => {
  const picked = pickLine("Are you open Saturday?", counterBoard);
  assert.equal(picked.ok, true);
  assert.equal(picked.result, SATURDAY);
});

test("matcher returns Not posted for Sunday", () => {
  assert.deepEqual(requiredKeys("Are you open Sunday?"), ["sunday"]);
  const picked = pickLine("Are you open Sunday?", counterBoard);
  assert.equal(picked.ok, false);
  assert.equal(picked.result, NOT_POSTED);
});

test("matcher finds size 42 on the hire board", () => {
  const picked = pickLine("Do you have a size 42 harness?", hireBoard);
  assert.equal(picked.ok, true);
  assert.equal(picked.result, "Size 42 sit harness is on the hire board.");
});

test("matcher returns Not posted for a size that is not listed", () => {
  const picked = pickLine("Do you have a size 39 harness?", hireBoard);
  assert.equal(picked.ok, false);
  assert.equal(picked.result, NOT_POSTED);
});

test("classifier sends hours to the counter and a harness to hire", () => {
  const desks = [counterBoard, { desk: "hire", topics: hireBoard.topics, lines: [] }];
  assert.equal(classifyDesk("Are you open Saturday?", desks).desk, "counter");
  assert.equal(classifyDesk("Do you have a size 42 harness?", desks).desk, "hire");
});

test("published manifest lists two networks with front_man and hocon", async () => {
  const parsed = parseManifest(await readSite("agent-manifest.json"));
  assert.equal(parsed.ok, true);
  assert.equal(parsed.networks.length, 2);
  assert.deepEqual(
    parsed.networks.map((n) => n.name),
    ["counter", "hire"]
  );
  for (const entry of parsed.networks) {
    assert.ok(entry.front_man);
    assert.ok(entry.hocon.endsWith(".network.json"));
  }
});

test("resolved networks validate against their front agents", async () => {
  const manifest = parseManifest(await readSite("agent-manifest.json"));
  for (const entry of manifest.networks) {
    const definition = await readSite(entry.hocon.replace("./", ""));
    const checked = validateNetworkDefinition(definition, entry.front_man);
    assert.equal(checked.ok, true, checked.error);
  }
});

test("an invalid network is rejected before any answer", () => {
  const missingFront = validateNetworkDefinition(
    { metadata: { description: "Broken" }, tools: [{ name: "other", function: { description: "x" } }] },
    "front"
  );
  assert.equal(missingFront.ok, false);
  const duplicate = validateNetworkDefinition(
    {
      metadata: { description: "Broken" },
      tools: [
        { name: "front", function: { description: "x" } },
        { name: "front", function: { description: "y" } },
      ],
    },
    "front"
  );
  assert.equal(duplicate.ok, false);
});

test("peer URLs use the last path component as the exact network name", () => {
  const parsed = parsePeerNetworkUrl("https://asposted.example/hire");
  assert.equal(parsed.ok, true);
  assert.equal(parsed.name, "hire");
  assert.equal(parsed.siteBase, "https://asposted.example/");
});

test("links.json maps the counter's hire reference", async () => {
  const links = parseLinks(await readSite("links.json"));
  assert.equal(resolveNamedPeer(links, "counter", "hire"), "/hire");
});

test("the counter answers Saturday from its own board, with no peer hop", async () => {
  const outcome = await runtime().ask({
    question: "Are you open Saturday?",
    networkName: "counter",
    onConsentNeeded: async () => {
      throw new Error("should not ask to load a peer");
    },
  });
  assert.equal(outcome.ok, true);
  assert.equal(outcome.result, SATURDAY);
  assert.equal(outcome.desk, "counter");
  assert.deepEqual(outcome.hops, []);
});

test("Sunday is Not posted and does not load the hire desk", async () => {
  const outcome = await runtime().ask({
    question: "Are you open Sunday?",
    networkName: "counter",
    onConsentNeeded: async () => {
      throw new Error("Sunday is a counter question and must not load hire");
    },
  });
  assert.equal(outcome.ok, false);
  assert.equal(outcome.result, NOT_POSTED);
  assert.deepEqual(outcome.hops, []);
});

test("a harness question asks for consent before using the hire board", async () => {
  const outcome = await runtime().ask({
    question: "Do you have a size 42 harness?",
    networkName: "counter",
    onConsentNeeded: async () => ({ approved: false }),
  });
  assert.equal(outcome.result, CANT_SEE);
  assert.equal(outcome.reason, "consent-denied");
  assert.equal(outcome.needed, "hire");
});

test("after consent, the hire line is returned and still exact", async () => {
  const outcome = await runtime().ask({
    question: "Do you have a size 42 harness?",
    networkName: "counter",
    onConsentNeeded: async (request) => {
      assert.equal(request.network, "hire");
      return { approved: true, network: "hire", origin: "https://asposted.example" };
    },
  });
  assert.equal(outcome.ok, true);
  assert.equal(outcome.result, "Size 42 sit harness is on the hire board.");
  assert.equal(outcome.desk, "hire");
  assert.deepEqual(outcome.hops, ["hire"]);
});

test("peer load fails closed when the requested name is not published", async () => {
  const result = await runtime().loadPeer({
    peerUrl: "https://asposted.example/warehouse",
    consent: { approved: true, network: "warehouse" },
    callerOrigin: "https://asposted.example",
    allowedPeers: [],
    peerPolicy: { mode: "closed", deny_origins: [] },
  });
  assert.equal(result.ok, false);
  assert.equal(result.reason, "no-exact-name");
});

test("a closed peer policy refuses a different origin even with consent", async () => {
  const result = await runtime().loadPeer({
    peerUrl: "https://other.example/hire",
    consent: { approved: true, network: "hire", origin: "https://other.example" },
    callerOrigin: "https://asposted.example",
    allowedPeers: [],
    peerPolicy: { mode: "closed", deny_origins: [] },
  });
  assert.equal(result.ok, false);
  assert.equal(result.reason, "origin-denied");
});

test("peer artifact fetches do not carry the visitor key", async () => {
  const seen = [];
  const inner = fileFetch("https://asposted.example/");
  const fetchImpl = async (url, init = {}) => {
    seen.push({ url: String(url), headers: init.headers || {} });
    return inner(url, init);
  };
  const rt = createRuntime({ siteBase: "https://asposted.example/", fetchImpl });
  const result = await rt.loadPeer({
    peerUrl: "https://asposted.example/hire",
    consent: { approved: true, network: "hire", origin: "https://asposted.example" },
    callerOrigin: "https://asposted.example",
    allowedPeers: [],
    peerPolicy: { mode: "closed" },
    keyHeaders: { Authorization: "Bearer secret-visitor-key" },
  });
  assert.equal(result.ok, true);
  assert.ok(seen.length > 0);
  for (const call of seen) {
    const headers = call.headers;
    const values = Object.values(headers).join(" ");
    assert.equal("Authorization" in headers || "authorization" in headers, false);
    assert.equal(values.includes("secret-visitor-key"), false);
  }
});

test("standing at the hire desk answers a rope question without extra consent", async () => {
  const outcome = await runtime().ask({
    question: "Is a 60 m rope on the hire board?",
    networkName: "hire",
    onConsentNeeded: async () => {
      throw new Error("already at the hire desk");
    },
  });
  assert.equal(outcome.ok, true);
  assert.equal(outcome.result, "A 60 m rope is on the hire board.");
});

test("execution limits fail closed", async () => {
  const outcome = await runtime({ limits: { maxInvocations: 0 } }).ask({
    question: "Are you open Saturday?",
    networkName: "counter",
  });
  // invocations starts at 1 and then exceeds 0
  assert.equal(outcome.ok, false);
  assert.equal(outcome.result, NOT_POSTED);
  assert.match(outcome.error || "", /too many steps/);
});

test("counter hours read as times of day and the page shows the board", async () => {
  assert.equal(counterBoard.lines[0], WEEKDAYS);
  assert.equal(counterBoard.lines[1], SATURDAY);
  assert.equal(counterBoard.lines.some((line) => /\d-\d/.test(line)), false);
  const html = await readFile(path.join(site, "index.html"), "utf8");
  assert.match(html, /id="board"/);
  assert.match(html, /id="board-lines"/);
  assert.match(html, /Counter board/);
});

// Pinned to cognizant-ai-labs/agentic-web 90d561d6185d3b5625f9d8055da4d259074af745.
test("official validateNetwork accepts both published networks", async () => {
  const manifest = await readSite("agent-manifest.json");
  assert.equal(manifest.actions.version, 1);
  assert.equal(manifest.actions.bridge, "./action-bridge.html");
  assert.deepEqual(manifest.actions.agentTools, ["read_board"]);
  for (const file of ["counter.network.json", "hire.network.json"]) {
    const errors = validate_network(await readSite(file));
    assert.deepEqual(errors, [], errors.join("\n"));
  }
  const bridge = await readFile(path.join(site, "action-bridge.html"), "utf8");
  assert.match(bridge, /<script\b[^>]*type=["']module["'][^>]*src=["'][^"']+["']/i);
  const script = bridge.match(/src=["']([^"']+)["']/i)[1];
  await readFile(path.join(site, script), "utf8");
  const registered = [];
  await registerActions({ register: (definition) => registered.push(definition) });
  assert.equal(registered.length, 1);
  assert.equal(registered[0].name, "read_board");
  assert.equal(registered[0].effect, "read");
  assert.deepEqual(registered[0].callerOrigins, ["*"]);
});

test("a visitor router is cited and its key stays off the board fetch", async () => {
  const seen = [];
  const inner = fileFetch("https://asposted.example/");
  const fetchImpl = async (url, init = {}) => {
    seen.push({ url: String(url), headers: init.headers || {} });
    if (String(url).startsWith("https://router.example/")) {
      return new Response(
        JSON.stringify({ choices: [{ message: { content: SATURDAY } }] }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    }
    return inner(url, init);
  };
  const outcome = await createRuntime({ siteBase: "https://asposted.example/", fetchImpl }).ask({
    question: "Are you open Saturday?",
    networkName: "counter",
    router: {
      kind: "visitor-router",
      url: "https://router.example/v1",
      model: "example-model",
      key: "secret-visitor-key",
    },
  });
  assert.equal(outcome.ok, true);
  assert.equal(outcome.result, SATURDAY);
  assert.equal(outcome.router, "visitor-router");
  const routerCalls = seen.filter((call) => call.url.startsWith("https://router.example/"));
  assert.equal(routerCalls.length, 1);
  assert.equal(routerCalls[0].url, "https://router.example/v1/chat/completions");
  assert.equal(routerCalls[0].headers.authorization, "Bearer secret-visitor-key");
  for (const call of seen) {
    if (call.url.startsWith("https://router.example/")) continue;
    assert.equal(Object.values(call.headers).join(" ").includes("secret-visitor-key"), false);
  }
});

test("a visitor router paraphrase is Not posted", async () => {
  const fetchImpl = async (url, init = {}) => {
    if (String(url).startsWith("https://router.example/")) {
      return new Response(
        JSON.stringify({ choices: [{ message: { content: "We are open on Saturday until 4." } }] }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    }
    return fileFetch("https://asposted.example/")(url, init);
  };
  const outcome = await createRuntime({ siteBase: "https://asposted.example/", fetchImpl }).ask({
    question: "Are you open Saturday?",
    networkName: "counter",
    router: { kind: "visitor-router", url: "https://router.example/v1", model: "example-model", key: "secret-visitor-key" },
  });
  assert.equal(outcome.ok, false);
  assert.equal(outcome.result, NOT_POSTED);
});

test("a first visit names one posted example and one Not posted example", async () => {
  const html = await readFile(path.join(site, "index.html"), "utf8");
  const app = await readFile(path.join(site, "app.mjs"), "utf8");
  const css = await readFile(path.join(site, "styles.css"), "utf8");
  assert.match(html, /Only what's posted\./);
  assert.match(html, /Try Open Saturday\? Sunday is not on the board\./);
  assert.match(html, /id="stage"[^>]*tabindex="-1"/);
  assert.match(html, /aria-live="polite"/);
  assert.match(html, /aria-atomic="true"/);
  assert.match(app, /focusAnswer/);
  assert.match(app, /stage\.focus/);
  assert.match(css, /a:focus-visible/);
  assert.match(css, /#stage:focus/);
});

test("site files are reachable as local URLs for the static bundle", async () => {
  const manifestUrl = pathToFileURL(path.join(site, "agent-manifest.json")).href;
  assert.match(manifestUrl, /agent-manifest\.json$/);
  const manifest = await readSite("agent-manifest.json");
  assert.equal(manifest.deployment.self_contained_runtime, true);
  assert.equal(manifest.llm_router.kind, "local-board-reader");
});
