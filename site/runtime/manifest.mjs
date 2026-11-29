/**
 * Parse and validate an Open Agentic Web site manifest (MVP Profile 0.3).
 * A conforming manifest lists one or more networks with name, front_man, and hocon.
 */

export function validateNetworkDefinition(network, frontMan) {
  if (!network || typeof network !== "object") {
    return { ok: false, error: "The network definition is missing." };
  }
  if (!network.metadata || typeof network.metadata.description !== "string" || !network.metadata.description.trim()) {
    return { ok: false, error: "The network has no description." };
  }
  if (!Array.isArray(network.tools) || network.tools.length === 0) {
    return { ok: false, error: "The network has no agents." };
  }
  const names = new Set();
  for (const agent of network.tools) {
    if (!agent || typeof agent.name !== "string" || !agent.name.trim()) {
      return { ok: false, error: "An agent is missing a name." };
    }
    if (names.has(agent.name)) {
      return { ok: false, error: `Duplicate agent name: ${agent.name}` };
    }
    names.add(agent.name);
    if (!agent.function || typeof agent.function.description !== "string") {
      return { ok: false, error: `Agent ${agent.name} has no function description.` };
    }
    if (agent.instructions != null && typeof agent.instructions !== "string") {
      return { ok: false, error: `Agent ${agent.name} has invalid instructions.` };
    }
  }
  if (!frontMan || !names.has(frontMan)) {
    return { ok: false, error: "The front agent is missing or is not in the network." };
  }
  for (const agent of network.tools) {
    const refs = Array.isArray(agent.tools) ? agent.tools : [];
    for (const ref of refs) {
      if (typeof ref === "string") {
        // Same-network agent, symbolic peer, site action, or a URL.
        continue;
      }
      if (ref && typeof ref === "object" && (ref.url || ref.name)) continue;
      return { ok: false, error: `Agent ${agent.name} has an unsupported tool reference.` };
    }
  }
  return { ok: true, agents: [...names] };
}

export function parseManifest(raw) {
  if (!raw || typeof raw !== "object") {
    return { ok: false, error: "The agent manifest is missing." };
  }
  if (!Array.isArray(raw.networks) || raw.networks.length === 0) {
    return { ok: false, error: "The manifest lists no networks." };
  }
  const names = new Set();
  for (const entry of raw.networks) {
    if (!entry || typeof entry.name !== "string" || !entry.name.trim()) {
      return { ok: false, error: "A network is missing a name." };
    }
    if (names.has(entry.name)) {
      return { ok: false, error: `Duplicate network name: ${entry.name}` };
    }
    names.add(entry.name);
    if (!entry.front_man || typeof entry.front_man !== "string") {
      return { ok: false, error: `Network ${entry.name} has no front_man.` };
    }
    if (!entry.hocon || typeof entry.hocon !== "string") {
      return { ok: false, error: `Network ${entry.name} has no network definition location.` };
    }
  }
  const peerPolicy = raw.peer_policy && typeof raw.peer_policy === "object" ? raw.peer_policy : { mode: "closed" };
  const allowedPeers = Array.isArray(raw.allowed_peers) ? raw.allowed_peers : [];
  return {
    ok: true,
    brand: typeof raw.brand === "string" ? raw.brand : "",
    networks: raw.networks,
    llmRouter: raw.llm_router && typeof raw.llm_router === "object" ? raw.llm_router : {},
    allowedPeers,
    peerPolicy,
    actions: raw.actions && typeof raw.actions === "object" ? raw.actions : {},
    linking: raw.linking && typeof raw.linking === "object" ? raw.linking : {},
    deployment: raw.deployment && typeof raw.deployment === "object" ? raw.deployment : {},
    raw,
  };
}

export function getNetworkEntry(manifest, name) {
  if (!manifest?.ok) return null;
  return manifest.networks.find((entry) => entry.name === name) || null;
}

export function resolveAgainstBase(base, pathOrUrl) {
  if (!pathOrUrl) throw new Error("Missing path.");
  return new URL(pathOrUrl, base.endsWith("/") ? base : `${base}/`).href;
}

/**
 * A peer-network URL's final path component is the network name.
 * The preceding path is the site base, from which agent-manifest.json is fetched.
 * Example: https://example.org/hire → base https://example.org/ , name hire
 */
export function parsePeerNetworkUrl(peerUrl, fallbackBase) {
  const url = new URL(peerUrl, fallbackBase);
  const parts = url.pathname.replace(/\/+$/, "").split("/").filter(Boolean);
  const name = parts[parts.length - 1];
  if (!name) {
    return { ok: false, error: "The peer URL has no network name." };
  }
  const basePath = parts.length > 1 ? `/${parts.slice(0, -1).join("/")}/` : "/";
  const siteBase = `${url.origin}${basePath}`;
  return { ok: true, name, siteBase, href: url.href };
}

export function originAllowed(origin, allowedPeers, peerPolicy) {
  const mode = peerPolicy?.mode || "closed";
  const deny = Array.isArray(peerPolicy?.deny_origins) ? peerPolicy.deny_origins : [];
  if (deny.includes(origin)) return false;
  if (mode === "open") return true;
  return allowedPeers.includes(origin);
}

export function parseLinks(raw) {
  if (!raw || raw.version !== 1 || !raw.networks || typeof raw.networks !== "object") {
    return { ok: false, error: "links.json is not a version 1 peer-network map." };
  }
  return { ok: true, networks: raw.networks };
}

export function resolveNamedPeer(links, localNetwork, symbolicName) {
  if (!links?.ok) return null;
  const map = links.networks[localNetwork];
  if (!map || typeof map !== "object") return null;
  const target = map[symbolicName];
  return typeof target === "string" && target ? target : null;
}
