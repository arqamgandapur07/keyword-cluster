const STOP_WORDS = new Set(["a", "an", "and", "are", "for", "from", "in", "is", "of", "on", "the", "to", "with"]);
const INTENTS = [
  ["Schedule & Dates", ["schedule", "date", "time", "when", "calendar", "fixture"]],
  ["Results & Scores", ["result", "score", "winner", "won", "live", "today", "match"]],
  ["Teams", ["team", "club", "squad", "franchise"]],
  ["Players", ["player", "captain", "batsman", "bowler", "roster"]],
  ["Standings & Tables", ["point", "points", "table", "standing", "rank"]],
  ["Tickets & Pricing", ["ticket", "price", "cost", "buy", "booking"]],
  ["How-to Guides", ["how", "guide", "tutorial", "tips", "strategy"]],
  ["Comparisons", ["vs", "versus", "compare", "comparison", "best"]]
];

export function normalizeKeyword(value) { return value.toLowerCase().trim().replace(/\s+/g, " "); }
export function deduplicateKeywords(items) {
  const seen = new Set();
  return items.filter((item) => { const value = normalizeKeyword(typeof item === "string" ? item : item.keyword); if (!value || seen.has(value)) return false; seen.add(value); return true; });
}
function titleCase(value) { return value.replace(/\b\w/g, (c) => c.toUpperCase()); }
function fallbackTopic(keyword, seed) {
  const seedWords = new Set(normalizeKeyword(seed).split(" "));
  const token = normalizeKeyword(keyword).split(" ").find((word) => !seedWords.has(word) && !STOP_WORDS.has(word) && word.length > 2);
  return token ? titleCase(token) : "General Research";
}
export function clusterKeywords(items, seed = "") {
  const groups = new Map();
  deduplicateKeywords(items).forEach((item) => {
    const keyword = typeof item === "string" ? item : item.keyword;
    const normalized = normalizeKeyword(keyword);
    const intent = INTENTS.find(([, tokens]) => tokens.some((token) => normalized.split(" ").includes(token)));
    const name = intent?.[0] || fallbackTopic(keyword, seed);
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name).push(typeof item === "string" ? { keyword } : item);
  });
  return [...groups.entries()].map(([name, keywords], index) => ({
    id: `${Date.now()}-${index}`,
    name,
    intent: name,
    primaryKeyword: [...keywords].sort((a, b) => a.keyword.length - b.keyword.length)[0]?.keyword || "",
    suggestedTitle: `${name}: A Complete Guide${seed ? ` to ${titleCase(seed)}` : ""}`,
    keywords
  })).sort((a, b) => b.keywords.length - a.keywords.length);
}
