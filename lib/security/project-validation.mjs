import { RequestError } from "./request.mjs";

export const MAX_PROJECT_BODY_BYTES = 512 * 1024;
export const MAX_KEYWORDS = 500;
export const MAX_GROUPS = 500;
const MAX_GROUP_KEYWORDS = 500;

function object(value, label) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new RequestError(`${label} must be an object.`);
  return value;
}
function string(value, label, max, { required = false } = {}) {
  if (value === undefined && !required) return undefined;
  if (typeof value !== "string") throw new RequestError(`${label} must be a string.`);
  const clean = value.trim();
  if (required && !clean) throw new RequestError(`${label} is required.`);
  if (clean.length > max) throw new RequestError(`${label} is too long.`);
  return clean;
}
function enumCode(value, label, pattern, fallback) {
  if (value === undefined) return fallback;
  if (typeof value !== "string" || !pattern.test(value)) throw new RequestError(`${label} is invalid.`);
  return value;
}
function allowedKeys(value, allowed) {
  const unexpected = Object.keys(value).find((key) => !allowed.includes(key));
  if (unexpected) throw new RequestError(`Unexpected field: ${unexpected}.`);
}
function keyword(value, index) {
  object(value, `keywords[${index}]`);
  allowedKeys(value, ["keyword", "source", "countries", "retrievedAt", "volume", "kd", "cpc"]);
  for (const metric of ["volume", "kd", "cpc"]) {
    if (value[metric] !== undefined && value[metric] !== null) throw new RequestError(`keywords[${index}].${metric} must be null because this source does not provide verified metrics.`);
  }
  const retrievedAt = string(value.retrievedAt, `keywords[${index}].retrievedAt`, 40);
  if (retrievedAt && Number.isNaN(Date.parse(retrievedAt))) throw new RequestError(`keywords[${index}].retrievedAt must be a valid date.`);
  if (value.countries !== undefined && (!Array.isArray(value.countries) || value.countries.length > 20 || value.countries.some((code) => typeof code !== "string" || !/^[A-Z]{2}$/.test(code)))) throw new RequestError(`keywords[${index}].countries must contain valid country codes.`);
  return {
    keyword: string(value.keyword, `keywords[${index}].keyword`, 200, { required: true }),
    source: string(value.source, `keywords[${index}].source`, 100) || "Manual import",
    countries: value.countries ? [...new Set(value.countries)] : [],
    retrievedAt: retrievedAt || null,
    volume: null,
    kd: null,
    cpc: null
  };
}
function keywords(value, label = "keywords", max = MAX_KEYWORDS) {
  if (value === undefined) return undefined;
  if (!Array.isArray(value)) throw new RequestError(`${label} must be an array.`);
  if (value.length > max) throw new RequestError(`${label} cannot contain more than ${max} items.`);
  return value.map((item, index) => keyword(item, index));
}
function groups(value) {
  if (value === undefined) return undefined;
  if (!Array.isArray(value)) throw new RequestError("groups must be an array.");
  if (value.length > MAX_GROUPS) throw new RequestError(`groups cannot contain more than ${MAX_GROUPS} items.`);
  let totalKeywords = 0;
  return value.map((entry, index) => {
    object(entry, `groups[${index}]`);
    allowedKeys(entry, ["id", "name", "intent", "pageType", "primaryKeyword", "suggestedTitle", "suggestedSlug", "rationale", "confidence", "priority", "cannibalizationWarning", "relatedClusterIds", "keywords"]);
    const items = keywords(entry.keywords, `groups[${index}].keywords`, MAX_GROUP_KEYWORDS) || [];
    totalKeywords += items.length;
    if (totalKeywords > MAX_GROUP_KEYWORDS) throw new RequestError(`Grouped keywords cannot exceed ${MAX_GROUP_KEYWORDS} total items.`);
    if (entry.relatedClusterIds !== undefined && (!Array.isArray(entry.relatedClusterIds) || entry.relatedClusterIds.length > 10 || entry.relatedClusterIds.some((id) => typeof id !== "string" || id.length > 100))) throw new RequestError(`groups[${index}].relatedClusterIds is invalid.`);
    return {
      id: string(entry.id, `groups[${index}].id`, 100, { required: true }),
      name: string(entry.name, `groups[${index}].name`, 120, { required: true }),
      intent: string(entry.intent, `groups[${index}].intent`, 120) || "",
      pageType: string(entry.pageType, `groups[${index}].pageType`, 120) || "Article / guide",
      primaryKeyword: string(entry.primaryKeyword, `groups[${index}].primaryKeyword`, 200) || "",
      suggestedTitle: string(entry.suggestedTitle, `groups[${index}].suggestedTitle`, 240) || "",
      suggestedSlug: string(entry.suggestedSlug, `groups[${index}].suggestedSlug`, 120) || "",
      rationale: string(entry.rationale, `groups[${index}].rationale`, 500) || "",
      confidence: string(entry.confidence, `groups[${index}].confidence`, 40) || "Provisional",
      priority: string(entry.priority, `groups[${index}].priority`, 80) || "Review",
      cannibalizationWarning: string(entry.cannibalizationWarning, `groups[${index}].cannibalizationWarning`, 500) || "",
      relatedClusterIds: entry.relatedClusterIds || [],
      keywords: items
    };
  });
}

export function validateProjectCreate(input) {
  object(input, "payload");
  allowedKeys(input, ["name", "seed", "country", "language", "keywords", "groups"]);
  return {
    name: string(input.name, "name", 120, { required: true }),
    seed_keyword: string(input.seed, "seed", 100) || "",
    country: enumCode(input.country, "country", /^(?:GLOBAL|[A-Z]{2})$/, "GLOBAL"),
    language: enumCode(input.language, "language", /^[a-z]{2}(?:-[a-z]{2})?$/, "en"),
    keywords: keywords(input.keywords) || [],
    groups: groups(input.groups) || []
  };
}

export function validateProjectPatch(input) {
  object(input, "payload");
  allowedKeys(input, ["name", "seed_keyword", "country", "language", "keywords", "groups"]);
  const result = {};
  if (input.name !== undefined) result.name = string(input.name, "name", 120, { required: true });
  if (input.seed_keyword !== undefined) result.seed_keyword = string(input.seed_keyword, "seed_keyword", 100) || "";
  if (input.country !== undefined) result.country = enumCode(input.country, "country", /^(?:GLOBAL|[A-Z]{2})$/);
  if (input.language !== undefined) result.language = enumCode(input.language, "language", /^[a-z]{2}(?:-[a-z]{2})?$/);
  if (input.keywords !== undefined) result.keywords = keywords(input.keywords);
  if (input.groups !== undefined) result.groups = groups(input.groups);
  if (!Object.keys(result).length) throw new RequestError("No supported project fields were provided.");
  return result;
}

export function validateProjectId(id) {
  if (typeof id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) throw new RequestError("Invalid project ID.");
  return id;
}
