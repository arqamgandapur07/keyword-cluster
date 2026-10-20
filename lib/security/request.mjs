export class RequestError extends Error {
  constructor(message, status = 400) { super(message); this.name = "RequestError"; this.status = status; }
}

export async function readJsonBody(request, maxBytes) {
  const type = request.headers.get("content-type") || "";
  if (!type.toLowerCase().includes("application/json")) throw new RequestError("Content-Type must be application/json.", 415);
  const declared = Number(request.headers.get("content-length") || 0);
  if (declared > maxBytes) throw new RequestError("Request body is too large.", 413);
  if (!request.body) throw new RequestError("Request body is required.");
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let bytes = 0; let text = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    bytes += value.byteLength;
    if (bytes > maxBytes) { await reader.cancel(); throw new RequestError("Request body is too large.", 413); }
    text += decoder.decode(value, { stream: true });
  }
  text += decoder.decode();
  try { return JSON.parse(text); } catch { throw new RequestError("Malformed JSON payload."); }
}
