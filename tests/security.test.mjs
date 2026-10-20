import test from "node:test";
import assert from "node:assert/strict";
import { getPasswordResetRedirect, getTrustedSiteUrl } from "../lib/security/site-url.mjs";
import { readJsonBody, RequestError } from "../lib/security/request.mjs";
import { consumeRateLimit, resetRateLimitsForTests } from "../lib/security/rate-limit.mjs";
import { MAX_KEYWORDS, validateProjectCreate, validateProjectId, validateProjectPatch } from "../lib/security/project-validation.mjs";
import { buildResearchPlan, GLOBAL_COUNTRIES, mergeSuggestionSets } from "../lib/keyword-research.mjs";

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

test("global research uses eight base countries and distributes A-Z expansion conservatively", () => {
  const plan = buildResearchPlan("psl", "GLOBAL", true);
  assert.equal(plan.length, 34);
  assert.deepEqual(plan.slice(0, 8).map((item) => item.country), GLOBAL_COUNTRIES);
  assert.deepEqual(plan.slice(8).map((item) => item.query), "abcdefghijklmnopqrstuvwxyz".split("").map((letter) => `psl ${letter}`));
  assert.equal(buildResearchPlan("psl", "PK", true).length, 27);
});

test("global suggestions merge duplicates and preserve contributing countries", () => {
  const keywords = mergeSuggestionSets([
    { country: "US", suggestions: ["psl schedule", "psl teams"] },
    { country: "PK", suggestions: ["PSL Schedule", "psl points table"] }
  ], { global: true, retrievedAt: "2026-10-21T00:00:00.000Z" });
  assert.equal(keywords.length, 3);
  assert.deepEqual(keywords.find((item) => item.keyword.toLowerCase() === "psl schedule").countries, ["US", "PK"]);
  assert.equal(keywords[0].source, "Global Multi-Country Suggestions");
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
