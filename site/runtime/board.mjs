const DAYS = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
  "weekday",
  "weekdays",
  "weekend",
];

const STOP = new Set([
  "a",
  "an",
  "the",
  "is",
  "are",
  "am",
  "do",
  "does",
  "you",
  "we",
  "i",
  "me",
  "my",
  "your",
  "to",
  "of",
  "on",
  "in",
  "for",
  "and",
  "or",
  "at",
  "with",
  "from",
  "what",
  "when",
  "which",
  "that",
  "this",
  "it",
  "please",
  "can",
  "could",
  "would",
  "have",
  "has",
  "any",
  "there",
]);

export const NOT_POSTED = "Not posted.";
export const CANT_SEE = "Can't see that board.";

export function normalize(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[’']/g, "'")
    .replace(/[–—]/g, "-")
    .replace(/[^a-z0-9+$./-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function tokens(text) {
  return normalize(text)
    .split(" ")
    .filter((t) => t && !STOP.has(t));
}

export function requiredKeys(question) {
  const n = ` ${normalize(question)} `;
  const keys = [];
  for (const day of DAYS) {
    if (n.includes(` ${day} `) || n.includes(` ${day}s `)) keys.push(day.replace(/s$/, "") === "weekday" ? day : day);
  }
  // Keep the exact day token as written, including sunday vs weekdays.
  const unique = [];
  for (const key of keys) {
    if (!unique.includes(key)) unique.push(key);
  }
  const size = n.match(/\b(?:size\s+)?(\d{2})\b/);
  if (size) unique.push(size[1]);
  return unique;
}

export function lineHasKeys(line, keys) {
  const n = ` ${normalize(line)} `;
  return keys.every((key) => n.includes(` ${key} `) || n.includes(` ${key}s `));
}

export function scoreLine(question, line) {
  const q = tokens(question);
  const l = tokens(line);
  if (!q.length || !l.length) return 0;
  let hit = 0;
  for (const t of q) {
    if (l.includes(t)) hit += /^\d{2}$/.test(t) || DAYS.includes(t) ? 2 : 1;
  }
  return hit / (q.length + 0.5);
}

export function validateBoard(board) {
  if (!board || typeof board !== "object") {
    return { ok: false, error: "The board is missing." };
  }
  if (!board.desk || typeof board.desk !== "string") {
    return { ok: false, error: "The board has no desk name." };
  }
  if (!Array.isArray(board.lines) || board.lines.length === 0) {
    return { ok: false, error: "The board has no lines." };
  }
  if (board.lines.some((line) => typeof line !== "string" || !line.trim())) {
    return { ok: false, error: "The board has an empty line." };
  }
  return { ok: true };
}

/**
 * Only an exact published line, or the fixed refusal, may be shown.
 * A paraphrase, a nearby sentence, or a model invention is refused.
 */
export function citeBoard(proposed, board) {
  const checked = validateBoard(board);
  if (!checked.ok) return { ok: false, result: NOT_POSTED, error: checked.error };
  const text = String(proposed || "").trim();
  if (!text) return { ok: false, result: NOT_POSTED, reason: "empty" };
  if (normalize(text) === normalize(NOT_POSTED)) {
    return { ok: false, result: NOT_POSTED, reason: "not-posted" };
  }
  const match = board.lines.find((line) => normalize(line) === normalize(text));
  if (!match) return { ok: false, result: NOT_POSTED, reason: "not-on-board" };
  return { ok: true, result: match, reason: "exact-line" };
}

export function pickLine(question, board) {
  const checked = validateBoard(board);
  if (!checked.ok) return { ok: false, result: NOT_POSTED, error: checked.error };
  const keys = requiredKeys(question);
  let best = null;
  let bestScore = 0;
  for (const line of board.lines) {
    if (!lineHasKeys(line, keys)) continue;
    const score = scoreLine(question, line);
    if (score > bestScore) {
      bestScore = score;
      best = line;
    }
  }
  if (!best || bestScore < 0.4) {
    return { ok: false, result: NOT_POSTED, score: bestScore, keys };
  }
  return citeBoard(best, board);
}

export function classifyDesk(question, desks) {
  const q = tokens(question);
  let bestName = null;
  let bestScore = 0;
  const scores = {};
  for (const desk of desks) {
    const topics = Array.isArray(desk.topics) ? desk.topics : [];
    const hay = tokens([...topics, ...(desk.lines || [])].join(" "));
    let hit = 0;
    for (const t of q) {
      if (hay.includes(t)) hit += /^\d{2}$/.test(t) || DAYS.includes(t) || topics.map(normalize).includes(t) ? 2 : 1;
    }
    const score = hit / (q.length + 0.5);
    scores[desk.desk] = score;
    if (score > bestScore) {
      bestScore = score;
      bestName = desk.desk;
    }
  }
  if (!bestName || bestScore < 0.25) return { desk: "unknown", scores };
  return { desk: bestName, scores };
}
