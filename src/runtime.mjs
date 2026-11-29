import {
  CANT_SEE,
  NOT_POSTED,
  citeBoard,
  classifyDesk,
  pickLine,
  validateBoard,
} from "./board.mjs";
import {
  getNetworkEntry,
  originAllowed,
  parseLinks,
  parseManifest,
  parsePeerNetworkUrl,
  resolveAgainstBase,
  resolveNamedPeer,
  validateNetworkDefinition,
} from "./manifest.mjs";

export { CANT_SEE, NOT_POSTED, citeBoard, classifyDesk, pickLine } from "./board.mjs";
export {
  parseLinks,
  parseManifest,
  parsePeerNetworkUrl,
  resolveNamedPeer,
  validateNetworkDefinition,
} from "./manifest.mjs";

const DEFAULT_LIMITS = {
  maxInvocations: 8,
  maxPeerHops: 2,
  maxDepth: 4,
  maxMs: 8000,
};

async function getJson(fetchImpl, url, { headers } = {}) {
  const response = await fetchImpl(url, { headers: headers || {}, method: "GET" });
  if (!response.ok) {
    throw new Error(`Could not fetch ${url} (${response.status}).`);
  }
  return response.json();
}

function sameOrigin(a, b) {
  try {
    return new URL(a).origin === new URL(b).origin;
  } catch {
    return false;
  }
}

export function createRuntime({
  siteBase,
  fetchImpl = globalThis.fetch.bind(globalThis),
  limits = {},
} = {}) {
  const bound = { ...DEFAULT_LIMITS, ...limits };
  const base = siteBase.endsWith("/") ? siteBase : `${siteBase}/`;

  async function loadManifest(atBase = base) {
    const url = resolveAgainstBase(atBase, "agent-manifest.json");
    const raw = await getJson(fetchImpl, url);
    const parsed = parseManifest(raw);
    if (!parsed.ok) throw new Error(parsed.error);
    return parsed;
  }

  async function loadLinks(atBase = base) {
    const url = resolveAgainstBase(atBase, "links.json");
    try {
      const raw = await getJson(fetchImpl, url);
      const parsed = parseLinks(raw);
      if (!parsed.ok) throw new Error(parsed.error);
      return parsed;
    } catch (error) {
      if (String(error.message).includes("404")) return { ok: true, networks: {} };
      throw error;
    }
  }

  async function loadNetwork(manifest, name, atBase = base) {
    const entry = getNetworkEntry(manifest, name);
    if (!entry) throw new Error(`No published network named ${name}.`);
    const url = resolveAgainstBase(atBase, entry.hocon);
    const definition = await getJson(fetchImpl, url);
    const checked = validateNetworkDefinition(definition, entry.front_man);
    if (!checked.ok) throw new Error(checked.error);
    return { entry, definition, url };
  }

  async function loadBoard(desk, atBase = base) {
    const url = resolveAgainstBase(atBase, `boards/${desk}.json`);
    const board = await getJson(fetchImpl, url);
    const checked = validateBoard(board);
    if (!checked.ok) throw new Error(checked.error);
    return board;
  }

  /**
   * Load a named peer network after consent.
   * The visitor key, if any, is never sent to the peer origin.
   */
  async function loadPeer({ peerUrl, consent, callerOrigin, allowedPeers, peerPolicy, keyHeaders }) {
    if (!consent?.approved) {
      return { ok: false, result: CANT_SEE, reason: "consent-denied" };
    }
    const parsed = parsePeerNetworkUrl(peerUrl, base);
    if (!parsed.ok) return { ok: false, result: CANT_SEE, error: parsed.error };
    const peerOrigin = new URL(parsed.siteBase).origin;
    if (!sameOrigin(peerOrigin, callerOrigin) && !originAllowed(peerOrigin, allowedPeers, peerPolicy)) {
      return { ok: false, result: CANT_SEE, reason: "origin-denied", origin: peerOrigin };
    }
    if (!sameOrigin(peerOrigin, callerOrigin) && consent.origin && consent.origin !== peerOrigin) {
      return { ok: false, result: CANT_SEE, reason: "consent-origin-mismatch" };
    }
    if (consent.network && consent.network !== parsed.name) {
      return { ok: false, result: CANT_SEE, reason: "consent-network-mismatch" };
    }
    // Public artifacts only. Never attach the visitor's router key to a peer fetch.
    void keyHeaders;
    const manifest = await loadManifest(parsed.siteBase);
    const entry = getNetworkEntry(manifest, parsed.name);
    if (!entry) {
      return { ok: false, result: CANT_SEE, reason: "no-exact-name", error: `No published network named ${parsed.name}.` };
    }
    const loaded = await loadNetwork(manifest, parsed.name, parsed.siteBase);
    return {
      ok: true,
      name: parsed.name,
      siteBase: parsed.siteBase,
      manifest,
      ...loaded,
    };
  }

  async function ask({
    question,
    networkName,
    consent = null,
    loadedBoards = {},
    router = { kind: "local-board-reader" },
    onConsentNeeded = null,
  }) {
    const started = Date.now();
    const state = {
      invocations: 0,
      peerHops: 0,
      depth: 0,
      hops: [],
    };

    const manifest = await loadManifest(base);
    const links = await loadLinks(base);
    const callerOrigin = new URL(base).origin;

    async function runNetwork(name, atBase, boards, depth) {
      if (Date.now() - started > bound.maxMs) {
        return { ok: false, result: NOT_POSTED, error: "The request ran too long." };
      }
      if (depth > bound.maxDepth) {
        return { ok: false, result: NOT_POSTED, error: "The request went too deep." };
      }
      state.invocations += 1;
      if (state.invocations > bound.maxInvocations) {
        return { ok: false, result: NOT_POSTED, error: "The request used too many steps." };
      }

      const networkManifest = atBase === base ? manifest : await loadManifest(atBase);
      const loaded = await loadNetwork(networkManifest, name, atBase);
      const front = loaded.definition.tools.find((agent) => agent.name === loaded.entry.front_man);
      const toolRefs = Array.isArray(front.tools) ? front.tools : [];

      let board = boards[name];
      if (!board) {
        board = await loadBoard(name, atBase);
        boards[name] = board;
      }

      // If this network can call a named peer, and the question belongs there, ask to load it.
      // Classification may use a peer's published topics, but must not return a peer line before consent.
      const symbolicPeers = toolRefs.filter((ref) => typeof ref === "string" && ref !== "read_board" && !ref.startsWith("http") && ref !== name);
      if (symbolicPeers.length) {
        const desks = [
          { desk: name, topics: board.topics || [], lines: board.lines || [] },
        ];
        for (const peer of symbolicPeers) {
          const entry = getNetworkEntry(networkManifest, peer) || getNetworkEntry(manifest, peer);
          desks.push({
            desk: peer,
            topics: entry?.topics || [],
            lines: [],
          });
        }
        const classification = classifyDesk(question, desks);
        const peerName = symbolicPeers.find((peer) => peer === classification.desk);
        if (peerName && peerName !== name) {
          if (state.peerHops >= bound.maxPeerHops) {
            return { ok: false, result: CANT_SEE, error: "Too many peer hops." };
          }
          const boundUrl = resolveNamedPeer(links, name, peerName) || `/${peerName}`;
          const peerUrl = resolveAgainstBase(atBase, boundUrl);
          let granted = consent;
          if (!granted?.approved || (granted.network && granted.network !== peerName)) {
            if (typeof onConsentNeeded === "function") {
              granted = await onConsentNeeded({
                network: peerName,
                origin: new URL(parsePeerNetworkUrl(peerUrl, atBase).siteBase).origin,
                purpose: `Load the ${peerName} desk's published network and answer only from that board.`,
                url: peerUrl,
              });
            } else {
              granted = { approved: false };
            }
          }
          if (!granted?.approved) {
            return {
              ok: false,
              result: CANT_SEE,
              reason: "consent-denied",
              needed: peerName,
              desk: name,
            };
          }
          state.peerHops += 1;
          state.hops.push(peerName);
          const peer = await loadPeer({
            peerUrl,
            consent: { ...granted, network: peerName },
            callerOrigin,
            allowedPeers: manifest.allowedPeers,
            peerPolicy: manifest.peerPolicy,
            keyHeaders: router?.key ? { Authorization: "redacted" } : undefined,
          });
          if (!peer.ok) {
            return { ok: false, result: CANT_SEE, reason: peer.reason, error: peer.error, desk: name };
          }
          return runNetwork(peer.name, peer.siteBase, boards, depth + 1);
        }
      }

      const picked = pickLine(question, board);
      const cited = citeBoard(picked.result, board);
      // citeBoard maps Not posted to ok:false with result NOT_POSTED; posted lines stay exact.
      return {
        ok: cited.ok,
        result: cited.result,
        reason: cited.reason || picked.reason,
        desk: name,
        board: board.title || name,
        router: router.kind || "local-board-reader",
      };
    }

    const boards = { ...loadedBoards };
    try {
      const outcome = await runNetwork(networkName, base, boards, 0);
      return { ...outcome, hops: state.hops, invocations: state.invocations };
    } catch (error) {
      return {
        ok: false,
        result: NOT_POSTED,
        error: error.message,
        hops: state.hops,
        invocations: state.invocations,
      };
    }
  }

  return {
    siteBase: base,
    limits: bound,
    loadManifest,
    loadLinks,
    loadNetwork,
    loadBoard,
    loadPeer,
    ask,
  };
}
