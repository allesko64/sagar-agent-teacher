import { Problem } from "./service";

export function requestOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin || !URL.canParse(origin)) throw new Problem(403, "Origin rejected.");
  const url = new URL(origin);
  if (url.host !== req.headers.get("host") || url.protocol !== new URL(req.url).protocol)
    throw new Problem(403, "Origin rejected.");
  return url;
}

export function isId(id: unknown): id is string {
  return typeof id === "string" && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id);
}

export async function bounded(body: ReadableStream<Uint8Array> | null, limit: number) {
  if (!body) throw new Problem(400, "Missing data.");
  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const item = await reader.read();
    if (item.done) break;
    size += item.value.byteLength;
    if (size > limit) {
      await reader.cancel();
      throw new Problem(413, "Message too large.");
    }
    chunks.push(item.value);
  }
  return Buffer.concat(chunks);
}
