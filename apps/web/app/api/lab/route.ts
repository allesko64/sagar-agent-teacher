import { cookies } from "next/headers";
import { version } from "../../../lab/catalog";
import { identity } from "../../../server/auth";
import { database } from "../../../server/db";
import { rebuild } from "../../../server/fixtures";
import { localRunner } from "../../../server/local";
import { check, lab, lookup, Problem, preferences, save } from "../../../server/service";
import { enabled, localMode } from "../../../server/settings";
export const maxDuration = 90;
export async function POST(req: Request) {
  const requestId = crypto.randomUUID();
  const reply = (data: object, status = 200) =>
    Response.json(data, {
      status,
      headers: { "Cache-Control": "private, no-store", "X-Request-ID": requestId },
    });
  try {
    const origin = req.headers.get("origin");
    if (
      !origin ||
      new URL(origin).host !== req.headers.get("host") ||
      !req.headers.get("content-type")?.startsWith("application/json")
    )
      throw new Problem(403, "Origin rejected");
    if (Number(req.headers.get("content-length")) > 210000) throw new Problem(413, "Request too large");
    const body = await req.json().catch(() => null);
    if (!body || body.version !== version) throw new Problem(400, "Reload the Workshop");
    const { action, id } = body;
    const fixtures = localMode() && ["localhost", "127.0.0.1"].includes(new URL(origin).hostname);
    if (action === "fixture" && fixtures) {
      const jar = await cookies();
      if (["one", "two"].includes(id))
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
    if (action === "save" && body.draft) {
      const result = await db.tx((q) => save(q, owner, body.draft));
      return reply(result, result.saved ? 200 : 409);
    }
    if (action === "preferences") {
      await db.tx((q) => preferences(q, owner, body.task, body.locale));
      return reply({ ok: true });
    }
    if (typeof id !== "string" || !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id))
      throw new Problem(400, "Invalid request");
    if (action === "result") {
      const result = await db.tx((q) => lookup(q, owner, id));
      if (!result) throw new Problem(404, "No result yet");
      return reply(result);
    }
    if (
      action === "check" &&
      body.revisions &&
      typeof body.revisions === "object" &&
      !Array.isArray(body.revisions)
    ) {
      if (process.env.KURMA_PAUSE === "1" || (!localMode() && !enabled("SANDBOX")))
        throw new Problem(503, "Checks paused. Run examples locally.");
      const limit = localMode() ? 500 : Number(process.env.DAILY_CHECK_UNITS);
      return reply(
        await check(db, owner, id, body.revisions, limit, localMode() ? localRunner : undefined),
      );
    }
    throw new Problem(400, "Unknown action");
  } catch (e) {
    if (e instanceof Problem) return reply({ error: e.message }, e.status);
    console.error({ requestId, event: "lab_unavailable" });
    return reply({ error: "Service unavailable. Your local draft is preserved." }, 503);
  }
}
