import { cookies } from "next/headers";
import { version } from "../../../lab/catalog";
import { identity } from "../../../server/auth";
import { database } from "../../../server/db";
import { rebuild } from "../../../server/fixtures";
import { bounded, isId, requestOrigin } from "../../../server/http";
import { localRunner } from "../../../server/local";
import { check, lab, lookup, Problem, preferences, save } from "../../../server/service";
import { enabled, localMode } from "../../../server/settings";
export const maxDuration = 90;
function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}
function revisions(value: unknown): value is Record<string, number> {
  return record(value) && Object.values(value).every(Number.isSafeInteger);
}
export async function POST(req: Request) {
  const requestId = crypto.randomUUID();
  const reply = (data: object, status = 200) =>
    Response.json(data, {
      status,
      headers: { "Cache-Control": "private, no-store", "X-Request-ID": requestId },
    });
  try {
    const origin = requestOrigin(req);
    if (req.headers.get("content-type")?.split(";")[0].trim() !== "application/json")
      throw new Problem(415, "Expected a JSON request.");
    const limit = 210000;
    if (Number(req.headers.get("content-length")) > limit) throw new Problem(413, "Request too large");
    const bytes = await bounded(req.body, limit);
    let body: unknown;
    try {
      body = JSON.parse(bytes.toString("utf8"));
    } catch {
      throw new Problem(400, "Invalid request.");
    }
    if (!record(body) || body.version !== version) throw new Problem(400, "Reload the Workshop");
    const { action, id, draft, task, locale, revisions: requested } = body;
    const fixtures = localMode() && ["localhost", "127.0.0.1"].includes(origin.hostname);
    if (action === "fixture" && fixtures) {
      const jar = await cookies();
      if (id === "one" || id === "two")
        jar.set("kurma-local", id, { httpOnly: true, sameSite: "strict", path: "/" });
      else jar.delete("kurma-local");
      return reply({ ok: true });
    }
    const owner = await identity();
    if (action === "bootstrap" && !owner) return reply({ owner: null });
    if (!owner) throw new Problem(401, "Sign in to sync and check tasks.");
    const db = await database();
    if (action === "load" || action === "bootstrap") return reply(await db.tx((q) => lab(q, owner)));
    if (action === "reset" && fixtures) {
      await db.tx((q) => rebuild(q, owner, String(id)));
      return reply({ ok: true });
    }
    if (body.owner !== owner) throw new Problem(403, "Account changed. Reload.");
    if (action === "save" && record(draft)) {
      const { task, source, revision } = draft;
      if (typeof task !== "string" || typeof source !== "string" || typeof revision !== "number")
        throw new Problem(400, "Invalid draft");
      const result = await db.tx((q) => save(q, owner, { task, source, revision }));
      return reply(result, result.saved ? 200 : 409);
    }
    if (action === "preferences" && typeof task === "string" && typeof locale === "string") {
      await db.tx((q) => preferences(q, owner, task, locale));
      return reply({ ok: true });
    }
    if (!isId(id)) throw new Problem(400, "Invalid request");
    if (action === "result") {
      const result = await db.tx((q) => lookup(q, owner, id));
      if (!result) throw new Problem(404, "No result yet");
      return reply(result);
    }
    if (action === "check" && revisions(requested)) {
      if (process.env.KURMA_PAUSE === "1" || (!localMode() && !enabled("SANDBOX")))
        throw new Problem(503, "Checks paused. Run examples locally.");
      const limit = localMode() ? 500 : Number(process.env.DAILY_CHECK_UNITS);
      return reply(await check(db, owner, id, requested, limit, localMode() ? localRunner : undefined));
    }
    throw new Problem(400, "Unknown action");
  } catch (e) {
    if (e instanceof Problem) return reply({ error: e.message }, e.status);
    console.error({ requestId, event: "lab_unavailable" });
    return reply({ error: "Service unavailable. Your local draft is preserved." }, 503);
  }
}
