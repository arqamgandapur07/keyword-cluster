export const GLOBAL_COUNTRIES = ["US", "GB", "CA", "AU", "PK", "IN", "DE", "AE"];
const ALPHABET = "abcdefghijklmnopqrstuvwxyz".split("");

export function buildResearchPlan(seed, country, expand = true) {
  if (country !== "GLOBAL") return [
    { query: seed, country },
    ...(expand ? ALPHABET.map((letter) => ({ query: `${seed} ${letter}`, country })) : [])
  ];

  const baseQueries = GLOBAL_COUNTRIES.map((code) => ({ query: seed, country: code }));
  const expansionQueries = expand
    ? ALPHABET.map((letter, index) => ({ query: `${seed} ${letter}`, country: GLOBAL_COUNTRIES[index % GLOBAL_COUNTRIES.length] }))
    : [];
  return [...baseQueries, ...expansionQueries];
}

export function mergeSuggestionSets(sets, { global = false, retrievedAt = new Date().toISOString() } = {}) {
  const merged = new Map();
  sets.forEach(({ country, suggestions = [] }) => suggestions.forEach((value) => {
    if (typeof value !== "string") return;
    const keyword = value.trim(); const key = keyword.toLowerCase();
    if (!key) return;
    if (!merged.has(key)) merged.set(key, { keyword, countries: new Set() });
    merged.get(key).countries.add(country);
  }));
  return [...merged.values()].slice(0, 250).map(({ keyword, countries }) => ({
    keyword,
    countries: [...countries].sort((a, b) => GLOBAL_COUNTRIES.indexOf(a) - GLOBAL_COUNTRIES.indexOf(b)),
    source: global ? "Global Multi-Country Suggestions" : "Google Autocomplete",
    retrievedAt,
    volume: null,
    kd: null,
    cpc: null
  }));
}
