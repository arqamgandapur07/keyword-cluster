import test from "node:test";
import assert from "node:assert/strict";
import { getPasswordResetRedirect, getTrustedSiteUrl } from "../lib/security/site-url.mjs";
import { readJsonBody, RequestError } from "../lib/security/request.mjs";
import { consumeRateLimit, resetRateLimitsForTests } from "../lib/security/rate-limit.mjs";
import { MAX_KEYWORDS, validateProjectCreate, validateProjectId, validateProjectPatch } from "../lib/security/project-validation.mjs";
import { buildResearchPlan, getResearchBatch, GLOBAL_COUNTRIES, mergeSuggestionSets } from "../lib/keyword-research.mjs";
import { analyzeKeyword, clusterKeywords, deduplicateKeywords, mergeKeywordRecords } from "../lib/clustering.js";
import { createCsv, importCsvKeywords, parseCsv } from "../lib/csv.js";

test("password reset uses only a configured trusted origin", () => {
  assert.equal(getPasswordResetRedirect("https://keywordcluster.example"), "https://keywordcluster.example/auth/callback?next=/reset-password");
  assert.equal(getTrustedSiteUrl("http://localhost:3001"), "http://localhost:3001");
  assert.throws(() => getTrustedSiteUrl("http://example.com"), /HTTPS/);
  assert.throws(() => getTrustedSiteUrl("https://example.com/path"), /trusted origin/);
  assert.throws(() => getTrustedSiteUrl("https://user:pass@example.com"), /trusted origin/);
  assert.throws(() => getTrustedSiteUrl("javascript:alert(1)"), /HTTPS/);
});

test("JSON reader accepts valid bounded payloads", async () => {
  const request = new Request("https://example.test", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ok: true }) });
  assert.deepEqual(await readJsonBody(request, 100), { ok: true });
});

test("JSON reader rejects malformed, wrong-content-type, and oversized payloads", async () => {
  await assert.rejects(() => readJsonBody(new Request("https://example.test", { method: "POST", headers: { "content-type": "application/json" }, body: "{" }), 100), (error) => error instanceof RequestError && error.status === 400);
  await assert.rejects(() => readJsonBody(new Request("https://example.test", { method: "POST", headers: { "content-type": "text/plain" }, body: "{}" }), 100), (error) => error.status === 415);
  await assert.rejects(() => readJsonBody(new Request("https://example.test", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: "x".repeat(200) }) }), 50), (error) => error.status === 413);
});

test("rate limiter blocks excess calls and resets after its window", () => {
  resetRateLimitsForTests();
  assert.equal(consumeRateLimit("user-1", { limit: 2, windowMs: 1000, now: 0 }).allowed, true);
  assert.equal(consumeRateLimit("user-1", { limit: 2, windowMs: 1000, now: 1 }).allowed, true);
  assert.equal(consumeRateLimit("user-1", { limit: 2, windowMs: 1000, now: 2 }).allowed, false);
  assert.equal(consumeRateLimit("user-1", { limit: 2, windowMs: 1000, now: 1000 }).allowed, true);
});

const validKeyword = { keyword: "psl schedule", source: "Google Autocomplete", retrievedAt: "2026-10-21T00:00:00.000Z", volume: null, kd: null, cpc: null };

test("project create validation sanitizes the accepted schema", () => {
  const result = validateProjectCreate({ name: " PSL Research ", seed: "psl", country: "GLOBAL", language: "en", keywords: [{ ...validKeyword, countries: ["US", "PK", "US"] }], groups: [] });
  assert.equal(result.name, "PSL Research");
  assert.equal(result.country, "GLOBAL");
  assert.equal(result.keywords[0].keyword, "psl schedule");
  assert.deepEqual(result.keywords[0].countries, ["US", "PK"]);
  assert.equal(result.keywords[0].volume, null);
});

test("project validation rejects malformed types, unexpected fields, and excessive arrays", () => {
  assert.throws(() => validateProjectCreate({ name: "Project", keywords: "not-an-array" }), /must be an array/);
  assert.throws(() => validateProjectCreate({ name: "Project", admin: true }), /Unexpected field/);
  assert.throws(() => validateProjectCreate({ name: "Project", keywords: [{ ...validKeyword, volume: 1000 }] }), /must be null/);
  assert.throws(() => validateProjectCreate({ name: "Project", keywords: [{ ...validKeyword, retrievedAt: "not-a-date" }] }), /valid date/);
  assert.throws(() => validateProjectCreate({ name: "Project", keywords: Array.from({ length: MAX_KEYWORDS + 1 }, () => validKeyword) }), /cannot contain more/);
  assert.throws(() => validateProjectPatch({}), /No supported project fields/);
});

test("project IDs must be UUIDs", () => {
  assert.equal(validateProjectId("123e4567-e89b-42d3-a456-426614174000"), "123e4567-e89b-42d3-a456-426614174000");
  assert.throws(() => validateProjectId("../../other-user"), /Invalid project ID/);
});

test("global research uses eight base countries and distributes all expansion evenly", () => {
  const plan = buildResearchPlan("psl", "GLOBAL", true);
  assert.equal(plan.length, 44);
  assert.deepEqual(plan.slice(0, 8).map((item) => item.country), GLOBAL_COUNTRIES);
  assert.deepEqual(plan.slice(8, 34).map((item) => item.query), "abcdefghijklmnopqrstuvwxyz".split("").map((letter) => `psl ${letter}`));
  assert.equal(buildResearchPlan("psl", "PK", true).length, 37);
  const expansionCountries = plan.slice(8).map((item) => item.country);
  GLOBAL_COUNTRIES.forEach((country) => assert.ok(expansionCountries.filter((value) => value === country).length >= 4));
});

test("research plans are split into bounded serverless batches", () => {
  const plan = buildResearchPlan("running shoes", "US", true);
  const first = getResearchBatch(plan, 0, 10);
  assert.equal(first.requests.length, 10);
  assert.equal(first.nextCursor, 10);
  assert.equal(first.done, false);
  assert.equal(getResearchBatch(plan, 0, 11).requests.length, 10);
});

test("global suggestions merge duplicates and preserve contributing countries", () => {
  const keywords = mergeSuggestionSets([
    { country: "US", suggestions: ["psl schedule", "psl teams"] },
    { country: "PK", suggestions: ["PSL Schedule", "psl points table"] }
  ], { global: true, retrievedAt: "2026-10-21T00:00:00.000Z" });
  assert.equal(keywords.length, 3);
  assert.deepEqual(keywords.find((item) => item.keyword.toLowerCase() === "psl schedule").countries, ["US", "PK"]);
  assert.equal(keywords[0].source, "Google Autocomplete — Multi-Country Research");
});

test("a grouped Global Search project passes persistence validation", () => {
  const globalKeyword = { ...validKeyword, source: "Global Multi-Country Suggestions", countries: ["US", "GB", "PK"] };
  const project = validateProjectCreate({
    name: "PSL global research",
    seed: "psl",
    country: "GLOBAL",
    language: "en",
    keywords: [globalKeyword],
    groups: [{ id: "1761000000000-0", name: "Schedule & Dates", intent: "Schedule & Dates", primaryKeyword: "psl schedule", suggestedTitle: "PSL Schedule: A Complete Guide", keywords: [globalKeyword] }]
  });
  assert.equal(project.country, "GLOBAL");
  assert.equal(project.groups[0].keywords[0].countries.length, 3);
});

test("normalized deduplication removes punctuation and case duplicates", () => {
  const result = deduplicateKeywords([{ keyword: "Cement Price" }, { keyword: " cement   price " }, { keyword: "cement-price" }]);
  assert.equal(result.length, 1);
});

test("incremental duplicate records preserve all contributing countries", () => {
  const result = mergeKeywordRecords([{ keyword: "cement price", countries: ["PK"] }, { keyword: "Cement  Price", countries: ["US", "PK"] }]);
  assert.equal(result.length, 1);
  assert.deepEqual(result[0].countries, ["PK", "US"]);
});

test("cement price today remains a pricing/freshness query, never sports results", () => {
  const analysis = analyzeKeyword("cement price today", "cement price");
  assert.equal(analysis.intent, "Commercial investigation");
  assert.equal(analysis.intentKey, "current-pricing");
  const groups = clusterKeywords(["cement price today", "cement rate today", "cement price calculator"], "cement price");
  assert.ok(groups.some((group) => group.name === "Current Pricing"));
  assert.ok(groups.some((group) => group.pageType === "Calculator / tool"));
  assert.ok(groups.every((group) => !/results|scores/i.test(group.name)));
});

test("geographic price intent is separated while close synonyms can share a cluster", () => {
  const groups = clusterKeywords(["cement price in pakistan", "cement rate in pakistan", "cement price in nigeria"], "cement price");
  const pakistan = groups.find((group) => /Pakistan/.test(group.name));
  const nigeria = groups.find((group) => /Nigeria/.test(group.name));
  assert.ok(pakistan);
  assert.ok(nigeria);
  assert.equal(pakistan.keywords.length, 2);
  assert.notEqual(pakistan.id, nigeria.id);
});

test("500-keyword projects validate and retain content-plan metadata", () => {
  const items = Array.from({ length: MAX_KEYWORDS }, (_, index) => ({ ...validKeyword, keyword: `cement price variation ${index}` }));
  const result = validateProjectCreate({ name: "Capacity", keywords: items, groups: [{ id: "group-1", name: "Pricing", intent: "Commercial investigation", pageType: "Pricing guide", primaryKeyword: items[0].keyword, suggestedTitle: "Cement prices", suggestedSlug: "cement-prices", rationale: "Shared pricing intent.", confidence: "High", priority: "Core coverage", cannibalizationWarning: "", relatedClusterIds: [], keywords: items }] });
  assert.equal(result.keywords.length, 500);
  assert.equal(result.groups[0].pageType, "Pricing guide");
});

test("CSV import and complete content-plan export retain honest source fields", () => {
  assert.deepEqual(parseCsv("keyword\r\ncement price\r\ncement calculator"), ["cement price", "cement calculator"]);
  const keywords = [{ ...validKeyword, countries: ["PK"] }];
  const groups = [{ id: "g", name: "Current Pricing", primaryKeyword: validKeyword.keyword, intent: "Commercial investigation", pageType: "Pricing guide", suggestedTitle: "PSL Schedule", suggestedSlug: "psl-schedule", priority: "Core coverage", confidence: "High", cannibalizationWarning: "", keywords }];
  const csv = createCsv(keywords, groups);
  assert.match(csv, /"suggested_url_slug"/);
  assert.match(csv, /"Pricing guide"/);
  assert.match(csv, /"N\/A","N\/A","N\/A"/);
});

test("CSV import preserves existing data and enforces the 500-keyword capacity", () => {
  const existing = Array.from({ length: 498 }, (_, index) => ({ keyword: `existing keyword ${index}`, source: "Saved project" }));
  const result = importCsvKeywords(existing, ["new keyword one", "new keyword two", "new keyword three", "Existing Keyword 0"], { retrievedAt: "2026-10-28T00:00:00.000Z" });
  assert.equal(result.keywords.length, 500);
  assert.deepEqual(result.keywords.slice(0, 498), existing);
  assert.equal(result.added, 2);
  assert.equal(result.capacitySkipped, 1);
  assert.equal(result.duplicatesSkipped, 1);
  assert.equal(result.capacityExceeded, true);
});

test("automatic cluster confidence remains provisional regardless of group size", () => {
  const groups = clusterKeywords(["cement price", "cement rates", "cement cost", "cement pricing", "cement prices"], "cement");
  assert.ok(groups.some((group) => group.keywords.length >= 3));
  assert.ok(groups.every((group) => group.confidence === "Provisional"));
});
