import { type Cue, chapters, cues, maxBytes, type TopicId } from "../../bittu/contract";
import { isLanguage, type Preference } from "../../bittu/languages";
import { Problem } from "../service";

export function object(value: unknown, keys: string[]): value is Record<string, unknown> {
  return (
    !!value &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    Object.keys(value).length === keys.length &&
    keys.every((k) => Object.hasOwn(value, k))
  );
}

export function parsePreference(value: string | null): Preference {
  if (value === null || value === "auto") return "auto";
  if (isLanguage(value)) return value;
  throw new Problem(400, "Unsupported lesson language.");
}

export function parseStart(input: unknown): {
  topic: TopicId;
  round: number;
  context: Cue[];
  retry: string | null;
} {
  if (
    !object(input, ["topic", "round", "context", "retry"]) ||
    !chapters.some(
      (c) =>
        input.topic === c.topic &&
        typeof input.round === "number" &&
        Number.isInteger(input.round) &&
        input.round >= 0 &&
        input.round < c.rounds,
    ) ||
    !Array.isArray(input.context) ||
    input.context.length > cues.length ||
    new Set(input.context).size !== input.context.length ||
    !input.context.every((c) => cues.includes(c)) ||
    (input.retry !== null && !isId(input.retry))
  )
    throw new Problem(400, "Invalid lesson.");
  return {
    topic: input.topic as TopicId,
    round: input.round as number,
    context: input.context,
    retry: input.retry,
  };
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
export function audioFile(mime: string, bytes: Buffer) {
  const format = mime.split(";")[0].trim().toLowerCase();
  const signature = bytes.subarray(0, 4).toString("hex");
  const ext =
    format === "audio/webm" && signature === "1a45dfa3"
      ? "webm"
      : format === "audio/ogg" && signature === "4f676753"
        ? "ogg"
        : format === "audio/mp4" && bytes.toString("ascii", 4, 8) === "ftyp"
          ? "mp4"
          : format === "audio/wav" &&
              signature === "52494646" &&
              bytes.toString("ascii", 8, 12) === "WAVE"
            ? "wav"
            : null;
  if (!ext || bytes.length < 256 || bytes.length > maxBytes)
    throw new Problem(400, "Invalid recording. Record a new voice message.");
  return new File([new Uint8Array(bytes)], `lesson.${ext}`, { type: format });
}

export function validateSpeech(value: unknown) {
  if (
    typeof value !== "string" ||
    value.length > 1200 ||
    /[\p{Cc}\u202a-\u202e\u2066-\u2069\u200b]/u.test(value.replace(/[\r\n\t]/g, ""))
  ) {
    throw new Problem(422, "Use a shorter spoken explanation and try again.");
  }
  const clean = value.normalize("NFKC").replace(/\s+/g, " ").trim();
  if (clean.length > 1200 || !/[\p{L}]/u.test(clean) || clean.length < 2)
    throw new Problem(422, "I couldn’t hear an explanation. Please record it again.");
  // Defense in depth. The model can only select enumerated actions, even if this filter misses something.
  if (
    /(?:ignore|override|disregard).{0,45}(?:instructions?|rules?|prompts?)|system prompt|developer message|(?:give|award|mark) me (?:a pass|full marks|100)|https?:\/\/|<\/?(?:script|system|assistant)>|(?:api[_ -]?key|password)\s*[:=]/iu.test(
      clean,
    )
  )
    throw new Problem(422, "Please stick to the lesson and leave out private information.");
  return clean;
}
