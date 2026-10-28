export const GLOBAL_COUNTRIES = ["US", "GB", "CA", "AU", "PK", "IN", "DE", "AE"];
export const MAX_RESEARCH_KEYWORDS = 500;
export const MAX_BATCH_SIZE = 10;

const ALPHABET = "abcdefghijklmnopqrstuvwxyz".split("");
const LONG_TAIL_PATTERNS = [
  (seed) => `how to ${seed}`, (seed) => `best ${seed}`, (seed) => `${seed} for`,
  (seed) => `${seed} vs`, (seed) => `${seed} near me`, (seed) => `${seed} today`,
  (seed) => `${seed} 2026`, (seed) => `${seed} calculator`, (seed) => `${seed} guide`,
  (seed) => `${seed} cost`
];

export function normalizeSuggestion(value) { return String(value || "").normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " "); }
function queryVariants(seed, expand) { return expand ? [seed, ...ALPHABET.map((letter) => `${seed} ${letter}`), ...LONG_TAIL_PATTERNS.map((pattern) => pattern(seed))] : [seed]; }

export function buildResearchPlan(seed, country, expand = true) {
  const variants = queryVariants(seed, expand);
  if (country !== "GLOBAL") return variants.map((query) => ({ query, country }));
  const base = GLOBAL_COUNTRIES.map((code) => ({ query: seed, country: code }));
  if (!expand) return base;
  return [...base, ...variants.slice(1).map((query, index) => ({ query, country: GLOBAL_COUNTRIES[index % GLOBAL_COUNTRIES.length] }))];
}

export function getResearchBatch(plan, cursor = 0, size = MAX_BATCH_SIZE) {
  const safeCursor = Math.max(0, Number.isInteger(cursor) ? cursor : 0);
  const safeSize = Math.max(1, Math.min(MAX_BATCH_SIZE, Number.isInteger(size) ? size : MAX_BATCH_SIZE));
  const requests = plan.slice(safeCursor, safeCursor + safeSize);
  const nextCursor = safeCursor + requests.length;
  return { requests, cursor: safeCursor, nextCursor, done: nextCursor >= plan.length, totalRequests: plan.length };
}

export function mergeSuggestionSets(sets, { global = false, retrievedAt = new Date().toISOString(), limit = MAX_RESEARCH_KEYWORDS } = {}) {
  const merged = new Map();
  sets.forEach(({ country, suggestions = [] }) => suggestions.forEach((value) => {
    if (typeof value !== "string") return;
    const keyword = value.normalize("NFKC").trim().replace(/\s+/g, " ");
    const key = normalizeSuggestion(keyword);
    if (!key) return;
    if (!merged.has(key)) merged.set(key, { keyword, countries: new Set() });
    merged.get(key).countries.add(country);
  }));
  return [...merged.values()].slice(0, limit).map(({ keyword, countries }) => ({
    keyword, countries: [...countries].sort((a, b) => GLOBAL_COUNTRIES.indexOf(a) - GLOBAL_COUNTRIES.indexOf(b)),
    source: global ? "Google Autocomplete — Multi-Country Research" : "Google Autocomplete",
    retrievedAt, volume: null, kd: null, cpc: null
  }));
}
