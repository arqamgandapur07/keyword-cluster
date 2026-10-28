import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { hasSupabaseConfig } from "@/lib/supabase/config";
import { readJsonBody, RequestError } from "@/lib/security/request.mjs";
import { consumeRateLimit } from "@/lib/security/rate-limit.mjs";
import { buildResearchPlan, getResearchBatch, MAX_BATCH_SIZE, mergeSuggestionSets } from "@/lib/keyword-research.mjs";

const cache = new Map();
const CACHE_MS = 15 * 60 * 1000;
const MAX_CACHE_ENTRIES = 300;
const MAX_BODY_BYTES = 4096;
const SUPPORTED_COUNTRIES = new Set(["GLOBAL", "US", "GB", "CA", "AU", "PK", "IN", "DE", "AE"]);

function pruneCache() { for (const [key, entry] of cache) if (Date.now() - entry.created >= CACHE_MS) cache.delete(key); while (cache.size >= MAX_CACHE_ENTRIES) cache.delete(cache.keys().next().value); }
async function requestSuggestions(query, country, language) {
  const key = `${query.toLowerCase()}|${country}|${language}`;
  const cached = cache.get(key);
  if (cached && Date.now() - cached.created < CACHE_MS) return { suggestions: cached.suggestions, cached: true };
  const controller = new AbortController(); const timer = setTimeout(() => controller.abort(), 4500);
  try {
    const params = new URLSearchParams({ client: "firefox", q: query, hl: language, gl: country });
    const response = await fetch(`https://suggestqueries.google.com/complete/search?${params}`, { signal: controller.signal, headers: { "User-Agent": "KeywordCluster/2.0 keyword research tool" } });
    if (!response.ok) throw new Error(`Provider returned HTTP ${response.status}`);
    const data = await response.json();
    const suggestions = Array.isArray(data?.[1]) ? data[1].filter((item) => typeof item === "string") : [];
    pruneCache(); cache.set(key, { created: Date.now(), suggestions });
    return { suggestions, cached: false };
  } finally { clearTimeout(timer); }
}
async function mapWithConcurrency(items, limit, mapper) {
  const results = new Array(items.length); let cursor = 0;
  async function worker() { while (cursor < items.length) { const index = cursor++; results[index] = await mapper(items[index]); } }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker)); return results;
}

export async function POST(request) {
  try {
    if (!hasSupabaseConfig()) return NextResponse.json({ error: "Supabase authentication is not configured in this environment." }, { status: 503 });
    const supabase = await createClient(); const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const rate = consumeRateLimit(user.id, { limit: 24, windowMs: 15 * 60 * 1000 });
    if (!rate.allowed) return NextResponse.json({ error: "Research request budget reached. Try again after the cooldown." }, { status: 429, headers: { "Retry-After": String(Math.max(1, Math.ceil((rate.resetAt - Date.now()) / 1000))) } });
    const body = await readJsonBody(request, MAX_BODY_BYTES);
    const seed = String(body.seed || "").trim().replace(/\s+/g, " "); const country = String(body.country || "US").toUpperCase(); const language = String(body.language || "en").toLowerCase();
    const expand = body.expand !== false; const cursor = Number(body.cursor ?? 0); const batchSize = Number(body.batchSize ?? MAX_BATCH_SIZE);
    if (seed.length < 2 || seed.length > 100) return NextResponse.json({ error: "Enter a seed keyword between 2 and 100 characters." }, { status: 400 });
    if (!SUPPORTED_COUNTRIES.has(country) || !/^[a-z]{2}(?:-[a-z]{2})?$/.test(language)) return NextResponse.json({ error: "Unsupported country or invalid language." }, { status: 400 });
    if (!Number.isInteger(cursor) || cursor < 0 || !Number.isInteger(batchSize) || batchSize < 1 || batchSize > MAX_BATCH_SIZE) return NextResponse.json({ error: "Invalid research batch." }, { status: 400 });
    const batch = getResearchBatch(buildResearchPlan(seed, country, expand), cursor, batchSize);
    if (!batch.requests.length) return NextResponse.json({ error: "Research cursor is outside the request plan." }, { status: 400 });
    const outcomes = await mapWithConcurrency(batch.requests, 3, async ({ query, country: requestCountry }) => {
      try { return { query, country: requestCountry, ...await requestSuggestions(query, requestCountry, language), ok: true }; }
      catch (error) { return { query, country: requestCountry, suggestions: [], ok: false, error: error?.name === "AbortError" ? "Provider timed out" : error?.message || "Provider request failed" }; }
    });
    const successful = outcomes.filter((item) => item.ok); const failures = outcomes.filter((item) => !item.ok).map(({ query, country: failedCountry, error }) => ({ query, country: failedCountry, error }));
    const retrievedAt = new Date().toISOString(); const keywords = mergeSuggestionSets(successful, { global: country === "GLOBAL", retrievedAt });
    const status = failures.length ? (keywords.length ? "partial" : "source_unavailable") : (batch.done ? "completed" : "collecting");
    return NextResponse.json({ seed, country, language, keywords, failures, status,
      progress: { completedRequests: batch.nextCursor, totalRequests: batch.totalRequests, percent: Math.round((batch.nextCursor / batch.totalRequests) * 100) },
      nextCursor: batch.done ? null : batch.nextCursor, cached: outcomes.every((item) => item.ok && item.cached),
      source: country === "GLOBAL" ? "Google Autocomplete — Multi-Country Research" : "Google Autocomplete", retrievedAt,
      note: country === "GLOBAL" ? "Balanced suggestions from eight country settings. This is multi-country discovery, not complete worldwide coverage or local search-volume data." : "The country setting may influence suggestions; it is not exclusive geographic filtering or search-volume data."
    });
  } catch (error) {
    if (error instanceof RequestError) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: "Research could not be started safely. Try again or import a CSV." }, { status: 502 });
  }
}
