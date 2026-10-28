const STOP_WORDS = new Set(["a", "an", "and", "are", "at", "for", "from", "in", "is", "of", "on", "or", "the", "to", "with"]);
const QUESTION_WORDS = new Set(["how", "what", "when", "where", "why", "who", "can", "does", "do", "should"]);
const COMMERCIAL = new Set(["best", "top", "review", "reviews", "cheap", "affordable", "recommend", "comparison"]);
const TRANSACTIONAL = new Set(["buy", "book", "order", "quote", "hire", "shop", "deal", "coupon", "ticket", "tickets"]);
const PRICING = new Set(["price", "prices", "pricing", "rate", "rates", "cost", "costs"]);
const FRESHNESS = new Set(["today", "latest", "current", "new", "updated", String(new Date().getUTCFullYear())]);
const COMPARISON = new Set(["vs", "versus", "compare", "comparison", "alternative", "alternatives"]);
const TOOL = new Set(["calculator", "checker", "generator", "converter", "estimator", "template", "tool"]);
const GUIDE = new Set(["guide", "tutorial", "tips", "ideas", "examples", "meaning"]);

export function normalizeKeyword(value) { return String(value || "").normalize("NFKC").toLowerCase().trim().replace(/[^\p{L}\p{N}]+/gu, " ").replace(/\s+/g, " "); }
export function deduplicateKeywords(items) { const seen = new Set(); return items.filter((item) => { const value = normalizeKeyword(typeof item === "string" ? item : item.keyword); if (!value || seen.has(value)) return false; seen.add(value); return true; }); }
export function mergeKeywordRecords(items, limit = 500) {
  const merged = new Map();
  items.forEach((raw) => {
    const item = typeof raw === "string" ? { keyword: raw } : raw; const key = normalizeKeyword(item.keyword);
    if (!key) return;
    if (!merged.has(key)) merged.set(key, { ...item, countries: [...(item.countries || [])] });
    else { const current = merged.get(key); current.countries = [...new Set([...(current.countries || []), ...(item.countries || [])])]; }
  });
  return [...merged.values()].slice(0, limit);
}
const titleCase = (value) => value.replace(/\b\w/g, (letter) => letter.toUpperCase());
const slugify = (value) => normalizeKeyword(value).replace(/\s+/g, "-").slice(0, 80);
const tokens = (value) => normalizeKeyword(value).split(" ").filter(Boolean);
const hasAny = (words, set) => words.some((word) => set.has(word));
function geographicModifier(keyword) { const normalized = normalizeKeyword(keyword).replace(/\b(?:today|latest|current|updated|20\d{2})$/u, "").trim(); const match = normalized.match(/\b(?:in|near)\s+([\p{L}\p{N}]+(?:\s+[\p{L}\p{N}]+){0,2})$/u); return match?.[1] || ""; }

export function analyzeKeyword(keyword, seed = "") {
  const words = tokens(keyword); const seedWords = new Set(tokens(seed)); const geography = geographicModifier(keyword);
  const isTool = hasAny(words, TOOL); const isComparison = hasAny(words, COMPARISON) || /\b\w+\s+(?:vs|versus)\s+\w+\b/i.test(keyword);
  const isTransactional = hasAny(words, TRANSACTIONAL); const isPricing = hasAny(words, PRICING); const isCommercial = hasAny(words, COMMERCIAL) || isComparison;
  const isQuestion = QUESTION_WORDS.has(words[0]); const isFresh = hasAny(words, FRESHNESS); const isGuide = hasAny(words, GUIDE) || isQuestion;
  let intent = "Informational"; let pageType = "Guide"; let intentKey = "informational";
  if (isTool) { intent = "Tool intent"; pageType = words.includes("template") ? "Template" : "Calculator / tool"; intentKey = "tool"; }
  else if (isComparison) { intent = "Commercial comparison"; pageType = "Comparison page"; intentKey = "comparison"; }
  else if (isTransactional) { intent = "Transactional"; pageType = "Landing page"; intentKey = "transactional"; }
  else if (isPricing) { intent = "Commercial investigation"; pageType = "Pricing guide"; intentKey = isFresh ? "current-pricing" : "pricing"; }
  else if (isCommercial) { intent = "Commercial investigation"; pageType = "Review / roundup"; intentKey = "commercial"; }
  else if (isGuide) { intent = isQuestion ? "Informational question" : "Informational"; pageType = "Article / guide"; intentKey = isQuestion ? `question-${words[0]}` : "guide"; }
  const ignored = new Set([...seedWords, ...STOP_WORDS, ...QUESTION_WORDS, ...COMMERCIAL, ...TRANSACTIONAL, ...PRICING, ...FRESHNESS, ...COMPARISON, ...TOOL, ...GUIDE, ...tokens(geography)]);
  const subtopic = words.find((word) => !ignored.has(word) && word.length > 2) || "";
  return { intent, intentKey, pageType, geography, subtopic, isFresh, clusterKey: `${intentKey}|geo:${geography || "general"}|topic:${subtopic || "core"}` };
}

function primaryScore(item, analysis, seed) { const words = tokens(item.keyword); const overlap = tokens(seed).filter((word) => words.includes(word)).length; return overlap * 8 + Math.min(words.length, 7) * 2 + (analysis.geography ? 3 : 0) + (analysis.intentKey !== "informational" ? 2 : 0) - Math.max(0, words.length - 8); }
function groupName(analysis, seed) {
  const base = analysis.subtopic ? titleCase(analysis.subtopic) : titleCase(seed || "Core topic"); const geo = analysis.geography ? ` in ${titleCase(analysis.geography)}` : "";
  const labels = { tool: "Calculator & Tools", comparison: "Comparisons", transactional: "Products & Services", pricing: "Pricing", "current-pricing": "Current Pricing", commercial: "Reviews & Recommendations", guide: "Guides", informational: base };
  return `${labels[analysis.intentKey] || (analysis.intentKey.startsWith("question-") ? `${titleCase(analysis.intentKey.split("-")[1])} Questions` : base)}${geo}`;
}
function makeTitle(primary, analysis) { const keyword = titleCase(primary); if (analysis.pageType === "Calculator / tool") return `${keyword}: Free Calculator and Practical Guide`; if (analysis.pageType === "Comparison page") return `${keyword}: Key Differences and How to Choose`; if (analysis.pageType === "Pricing guide") return `${keyword}: Current Costs and Buying Guide`; if (analysis.pageType === "Landing page") return `${keyword}: Options, Pricing and Next Steps`; return `${keyword}: A Practical Guide`; }

export function clusterKeywords(items, seed = "") {
  const buckets = new Map();
  deduplicateKeywords(items).forEach((raw) => { const item = typeof raw === "string" ? { keyword: raw } : raw; const analysis = analyzeKeyword(item.keyword, seed); if (!buckets.has(analysis.clusterKey)) buckets.set(analysis.clusterKey, { analysis, keywords: [] }); buckets.get(analysis.clusterKey).keywords.push(item); });
  const groups = [...buckets.values()].map(({ analysis, keywords }, index) => {
    const ranked = [...keywords].sort((a, b) => primaryScore(b, analyzeKeyword(b.keyword, seed), seed) - primaryScore(a, analyzeKeyword(a.keyword, seed), seed) || a.keyword.localeCompare(b.keyword));
    const primaryKeyword = ranked[0]?.keyword || "";
    return { id: `cluster-${Date.now()}-${index}`, name: groupName(analysis, seed), intent: analysis.intent, pageType: analysis.pageType, primaryKeyword,
      suggestedTitle: makeTitle(primaryKeyword, analysis), suggestedSlug: slugify(primaryKeyword), rationale: `Grouped by shared ${analysis.intent.toLowerCase()}${analysis.geography ? ` and geographic target “${analysis.geography}”` : ""}; no SERP results or fabricated metrics were used.`,
      confidence: keywords.length >= 3 ? "High" : keywords.length === 2 ? "Medium" : "Provisional", priority: analysis.intentKey === "tool" || analysis.intentKey === "transactional" ? "High relevance" : analysis.subtopic ? "Focused opportunity" : "Core coverage",
      cannibalizationWarning: "", relatedClusterIds: [], keywords: ranked };
  }).sort((a, b) => b.keywords.length - a.keywords.length);
  groups.forEach((group) => { const related = groups.filter((candidate) => candidate.id !== group.id && (candidate.intent === group.intent || normalizeKeyword(candidate.primaryKeyword).split(" ").some((word) => word.length > 3 && normalizeKeyword(group.primaryKeyword).includes(word)))); group.relatedClusterIds = related.slice(0, 3).map((item) => item.id); if (related.some((item) => item.intent === group.intent)) group.cannibalizationWarning = "Review related clusters with the same intent before publishing to avoid overlapping pages."; });
  return groups;
}
