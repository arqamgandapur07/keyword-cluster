import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { readJsonBody, RequestError } from "@/lib/security/request.mjs";
import { consumeRateLimit } from "@/lib/security/rate-limit.mjs";
import { buildResearchPlan, mergeSuggestionSets } from "@/lib/keyword-research.mjs";

const cache = new Map();
const CACHE_MS = 15 * 60 * 1000;
const MAX_CACHE_ENTRIES = 200;
const MAX_BODY_BYTES = 2048;

async function requestSuggestions(query, country, language) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);
  try {
    const params = new URLSearchParams({ client: "firefox", q: query, hl: language, gl: country });
    const response = await fetch(`https://suggestqueries.google.com/complete/search?${params}`, { signal: controller.signal, headers: { "User-Agent": "KeywordCluster/0.1 keyword research tool" } });
    if (!response.ok) throw new Error(`Suggestion provider returned ${response.status}`);
    const data = await response.json();
    return Array.isArray(data?.[1]) ? data[1].filter((item) => typeof item === "string") : [];
  } finally { clearTimeout(timer); }
}

async function mapWithConcurrency(items, limit, mapper) {
  const results = new Array(items.length); let cursor = 0;
  async function worker() { while (cursor < items.length) { const i = cursor++; try { results[i] = await mapper(items[i]); } catch { results[i] = []; } } }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

export async function POST(request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const rate = consumeRateLimit(user.id, { limit: 10, windowMs: 15 * 60 * 1000 });
    if (!rate.allowed) return NextResponse.json({ error: "Research limit reached. Try again in a few minutes." }, { status: 429, headers: { "Retry-After": String(Math.max(1, Math.ceil((rate.resetAt - Date.now()) / 1000))) } });
    const body = await readJsonBody(request, MAX_BODY_BYTES);
    const seed = String(body.seed || "").trim().replace(/\s+/g, " ");
    const country = String(body.country || "US").toUpperCase();
    const language = String(body.language || "en").toLowerCase();
    const expand = body.expand !== false;
    if (seed.length < 2 || seed.length > 100) return NextResponse.json({ error: "Enter a seed keyword between 2 and 100 characters." }, { status: 400 });
    if (!(country === "GLOBAL" || /^[A-Z]{2}$/.test(country)) || !/^[a-z]{2}(?:-[a-z]{2})?$/.test(language)) return NextResponse.json({ error: "Invalid country or language." }, { status: 400 });
    const key = `${seed.toLowerCase()}|${country}|${language}|${expand}`;
    const cached = cache.get(key);
    if (cached && Date.now() - cached.created < CACHE_MS) return NextResponse.json({ ...cached.payload, cached: true });
    const plan = buildResearchPlan(seed, country, expand);
    const sets = await mapWithConcurrency(plan, 4, async ({ query, country: requestCountry }) => ({ country: requestCountry, suggestions: await requestSuggestions(query, requestCountry, language) }));
    const retrievedAt = new Date().toISOString();
    const global = country === "GLOBAL";
    const keywords = mergeSuggestionSets(sets, { global, retrievedAt });
    const source = global ? "Global Multi-Country Suggestions" : "Google Autocomplete";
    const payload = { seed, country, language, keywords, source, label: source, retrievedAt, note: global ? "Suggestions were merged from multiple country-specific Google Autocomplete requests. They are not verified worldwide search volume and include no volume, KD, CPC, competition, or SERP similarity metrics." : "Autocomplete suggestions do not include search volume, KD, CPC, competition, or SERP similarity." };
    if (cache.size >= MAX_CACHE_ENTRIES) {
      for (const [cacheKey, entry] of cache) if (Date.now() - entry.created >= CACHE_MS) cache.delete(cacheKey);
      while (cache.size >= MAX_CACHE_ENTRIES) cache.delete(cache.keys().next().value);
    }
    cache.set(key, { created: Date.now(), payload });
    return NextResponse.json(payload);
  } catch (error) {
    if (error instanceof RequestError) return NextResponse.json({ error: error.message }, { status: error.status });
    const timedOut = error?.name === "AbortError";
    return NextResponse.json({ error: timedOut ? "The suggestion provider timed out. Try again or import a CSV." : "Live suggestions are temporarily unavailable. Import a CSV to continue." }, { status: 502 });
  }
}
