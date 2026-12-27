import { cookies } from "next/headers";
import { maxBytes } from "../../../bittu/contract";
import { hasVoice } from "../../../bittu/languages";
import { identity } from "../../../server/auth";
import { displayView, lessonLine } from "../../../server/bittu/localization";
import { evaluate, synthesize, transcribe } from "../../../server/bittu/sarvam";
import { openAttempt, playbackLine, reserveTranslation, submit } from "../../../server/bittu/store";
import {
  audioFile,
  bounded,
  isId,
  object,
  parsePreference,
  parseStart,
} from "../../../server/bittu/validation";
import { database } from "../../../server/db";
import { Problem } from "../../../server/service";
import { enabled } from "../../../server/settings";

export const maxDuration = 60;
export const runtime = "nodejs";
const reply = (data: object, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
export async function POST(req: Request) {
  try {
    const origin = req.headers.get("origin");
    if (
      !origin ||
      !URL.canParse(origin) ||
      new URL(origin).host !== req.headers.get("host") ||
      new URL(origin).protocol !== new URL(req.url).protocol ||
      req.headers.get("x-bittu") !== "1"
    )
      throw new Problem(403, "Origin rejected.");
    const preference = parsePreference(req.headers.get("x-bittu-language"));
    const mime = req.headers.get("content-type") ?? "";
    const opening = mime.split(";")[0] === "application/json";
    const limit = opening ? 2048 : maxBytes;
    if (Number(req.headers.get("content-length")) > limit) throw new Problem(413, "Message too large.");
    if (!enabled("MODEL") || !enabled("VOICE") || !process.env.SARVAM_API_KEY)
      throw new Problem(
        503,
        "Bittu needs Sarvam voice and model access. Check the server configuration.",
      );
    const bytes = await bounded(req.body, limit);
    const account = await identity();
    const jar = await cookies();
    let guest = jar.get("bittu-guest")?.value;
    if (!account && !isId(guest)) {
      if (!opening) throw new Problem(401, "Session expired. Please reopen this lesson.");
      guest = crypto.randomUUID();
      jar.set("bittu-guest", guest, {
        httpOnly: true,
        sameSite: "strict",
        path: "/api/bittu",
        secure: origin.startsWith("https:"),
        maxAge: 86400,
      });
    }
    const owner = account ? `user:${account}` : `guest:${guest}`;
    const db = await database();
    if (opening) {
      let data: unknown;
      try {
        data = JSON.parse(bytes.toString("utf8"));
      } catch {
        throw new Problem(400, "Invalid lesson request.");
      }
      if (object(data, ["play", "index"])) {
        if (
          !isId(data.play) ||
          typeof data.index !== "number" ||
          !Number.isInteger(data.index) ||
          data.index < 0 ||
          preference === "auto" ||
          !hasVoice(preference)
        )
          throw new Problem(400, "Invalid playback request.");
        const text = await playbackLine(db, owner, data.play, data.index);
        const audio = await synthesize(await lessonLine(text, preference), preference);
        return new Response(audio, {
          headers: { "Content-Type": "audio/wav", "Cache-Control": "private, no-store" },
        });
      }
      const view = await openAttempt(db, owner, parseStart(data));
      return reply(await displayView(view, preference, () => reserveTranslation(db, owner)));
    }
    const id = req.headers.get("x-attempt");
    const revision = req.headers.get("x-revision");
    if (!isId(id) || !revision || !/^\d$/.test(revision)) throw new Problem(400, "Invalid lesson turn.");
    const file = audioFile(mime, bytes);
    const view = await submit(
      db,
      owner,
      id,
      Number(revision),
      () => transcribe(file, preference),
      evaluate,
    );
    return reply(await displayView(view, preference));
  } catch (error) {
    if (error instanceof Problem) return reply({ error: error.message }, error.status);
    return reply({ error: "Couldn’t reach Bittu. Your progress is saved. Please retry." }, 503);
  }
}
