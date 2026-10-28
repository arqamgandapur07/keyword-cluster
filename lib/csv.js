export function parseCsv(text) {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter(Boolean);
  if (!lines.length) return [];
  const rows = lines.map((line) => line.match(/("(?:[^"]|"")*"|[^,]*)(?:,|$)/g)?.map((cell) => cell.replace(/,$/, "").replace(/^"|"$/g, "").replace(/""/g, '"')) || []);
  const header = rows[0].map((cell) => cell.toLowerCase().trim());
  const keywordIndex = header.findIndex((cell) => ["keyword", "query", "term"].includes(cell));
  const start = keywordIndex >= 0 ? 1 : 0;
  const index = keywordIndex >= 0 ? keywordIndex : 0;
  return rows.slice(start).map((row) => row[index]?.trim()).filter(Boolean);
}
const quote = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;
export function createCsv(keywords, groups = []) {
  const groupByKeyword = new Map(groups.flatMap((group) => group.keywords.map((item) => [item.keyword.toLowerCase(), group])));
  const rows = [["keyword", "cluster", "primary_keyword", "search_intent", "page_type", "suggested_title", "suggested_url_slug", "priority", "confidence", "cannibalization_warning", "source", "countries", "retrieved_at", "volume", "kd", "cpc"]];
  keywords.forEach((item) => { const group = groupByKeyword.get(item.keyword.toLowerCase()); rows.push([item.keyword, group?.name || "", group?.primaryKeyword || "", group?.intent || "", group?.pageType || "", group?.suggestedTitle || "", group?.suggestedSlug || "", group?.priority || "", group?.confidence || "", group?.cannibalizationWarning || "", item.source || "Manual import", item.countries?.join(" | ") || "", item.retrievedAt || "", "N/A", "N/A", "N/A"]); });
  return rows.map((row) => row.map(quote).join(",")).join("\r\n");
}
