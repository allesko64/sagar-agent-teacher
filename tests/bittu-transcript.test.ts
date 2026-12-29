import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { POST } from "../apps/web/app/api/bittu/route";
import { GET as readiness } from "../apps/web/app/api/ready/route";
import { scoreMarkdown } from "../apps/web/features/bittu/score-markdown";
import { openAttempt, scoreReview, submit } from "../apps/web/server/bittu/store";
import type { Evaluate } from "../apps/web/server/bittu/types";
import * as database from "../apps/web/server/db";

// Next is installed in the web workspace, outside the root test package's resolution path.
vi.mock("../apps/web/node_modules/next/headers", () => ({
  cookies: async () => ({ get: () => undefined }),
}));
vi.mock("../apps/web/server/auth", () => ({ identity: async () => "learner" }));

let db: database.DB;
beforeEach(async () => {
  db = await database.fixture();
  vi.spyOn(database, "database").mockResolvedValue(db);
  vi.stubEnv("ENABLE_MODEL", "1");
  vi.stubEnv("ENABLE_VOICE", "1");
  vi.stubEnv("KURMA_PAUSE", "0");
  vi.stubEnv("SARVAM_API_KEY", "test");
});
afterEach(async () => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  await db.close();
});

const open = () =>
  openAttempt(db, "user:learner", { topic: "loops", round: 0, context: [], retry: null });
const headers = { host: "localhost", origin: "http://localhost", "x-bittu": "1" };

const answer = (id: string, revision: number, text: string, full = true) => {
  const evaluate: Evaluate = async () => ({
    relevant: true,
    style: "while",
    edit: "repair",
    focus: "trace",
    opening: [true, true, full],
    marks: { diagnosis: true, reasoning: full, solution: true },
  });
  return submit(
    db,
    "user:learner",
    id,
    revision,
    async () => ({ text, language: "hinglish" }),
    evaluate,
  );
};
const chat = (content: object) =>
  Response.json({
    choices: [{ finish_reason: "stop", message: { content: JSON.stringify(content) } }],
  });

it("distinguishes paused voice from a missing teaching migration without calling Sarvam", async () => {
  vi.stubEnv("NEON_AUTH_BASE_URL", "https://example.com");
  vi.stubEnv("NEON_AUTH_COOKIE_SECRET", "test");
  const provider = vi.fn<typeof fetch>();
  vi.stubGlobal("fetch", provider);
  expect(await (await readiness()).json()).toEqual({ ready: true, voiceConfigured: true });
  vi.stubEnv("KURMA_PAUSE", "1");
  expect(await (await readiness()).json()).toEqual({ ready: true, voiceConfigured: false });
  await db.tx((q) => q("ALTER TABLE bittu_mastery RENAME TO missing_mastery"));
  expect((await readiness()).status).toBe(503);
  expect(provider).not.toHaveBeenCalled();
});

it("reproduces the README score through the voice endpoint with scripted provider replies", async () => {
  const provider = vi.fn<typeof fetch>();
  vi.stubGlobal("fetch", provider);
  const url = "http://localhost/api/bittu";
  const start = await POST(
    new Request(url, {
      method: "POST",
      headers: { ...headers, "content-type": "application/json" },
      body: JSON.stringify({ topic: "loops", round: 0, context: ["for"], retry: null }),
    }),
  );
  expect(start.status).toBe(200);
  const { id } = await start.json();
  const audio = new Uint8Array(512);
  audio.set([0x1a, 0x45, 0xdf, 0xa3]);
  const replies = [
    "Start i at zero. Take one shell and increment i each time until i reaches n.",
    "The counter never changes, so you keep taking shell zero. Add i++.",
    "Change i <= n to i < n.",
  ];
  for (const [revision, transcript] of replies.entries()) {
    const criteria = revision
      ? ["relevant", "diagnosis", "reasoning", "solution"]
      : ["relevant", "concept0", "concept1", "concept2"];
    const answers = Object.fromEntries(
      criteria.map((key) => [
        key,
        { type: "noul", noul: revision === 2 && key === "reasoning" ? 0 : 1 },
      ]),
    );
    provider
      .mockResolvedValueOnce(Response.json({ transcript, language_code: "en-IN" }))
      .mockResolvedValueOnce(Response.json({ answers }))
      .mockResolvedValueOnce(chat({ style: "while", edit: "repair", focus: "reason" }));
    const turn = await POST(
      new Request(url, {
        method: "POST",
        headers: {
          ...headers,
          "content-type": "audio/webm",
          "x-attempt": id,
          "x-revision": String(revision),
        },
        body: audio,
      }),
    );
    expect(turn.status).toBe(200);
    const view = await turn.json();
    expect(view.messages.at(-2)).toMatchObject({ role: "learner", text: transcript });
    expect(view.revision).toBe(revision + 1);
  }
  expect(await open()).toMatchObject({
    status: "passed",
    checks: { passed: 6, total: 6 },
    score: { reasoning: 10, total: 90 },
  });
});

it("reviews the missed evidence in both languages only for the owner, without changing the result", async () => {
  const { id } = await open();
  const feedback = {
    opening: { english: "Say when the loop stops.", local: "Loop kab rukega, woh bhi batao." },
    question1: {
      english: "Explain why equality adds an extra shell.",
      local: "Equality se ek extra shell kyun aata hai, ye samjhao.",
    },
  };
  const mock = vi.fn<typeof fetch>().mockResolvedValueOnce(chat(feedback));
  vi.stubGlobal("fetch", mock);
  const review = () =>
    POST(
      new Request("http://localhost/api/bittu", {
        method: "POST",
        headers: { ...headers, "content-type": "application/json" },
        body: JSON.stringify({ review: id }),
      }),
    );
  expect((await review()).status).toBe(404);
  await answer(id, 0, "Har baar repeat karo aur counter badhao", false);
  await answer(id, 1, "Use i < n instead of i <= n", false);
  await answer(id, 2, "Increment the counter so it reaches n.");
  const final = await answer(id, 3, "Start at zero to include the first shell.");
  expect(final.status).toBe("passed");
  await expect(scoreReview(db, "user:other", id, "auto")).rejects.toMatchObject({ status: 404 });
  expect(mock).not.toHaveBeenCalled();
  const response = await review();
  expect(response.status).toBe(200);
  const data = await response.json();
  expect(data.language).toBe("hinglish");
  expect(data.notes).toMatchObject([
    { turn: 0, ...feedback.opening },
    { turn: 1, ...feedback.question1 },
  ]);
  const payload = JSON.parse(String(mock.mock.calls[0][1]?.body));
  expect(payload.messages[0].content).toContain("Hinglish (Roman)");
  const { items } = JSON.parse(payload.messages[1].content);
  expect(Object.keys(items)).toEqual(["opening", "question1"]);
  expect(items.question1).toMatchObject({
    answer: "Use i < n instead of i <= n",
    missed: ["Reasoning"],
    correction: "Use i < n (stop before n)",
  });
  if (!final.score) throw new Error("Missing final score");
  const md = scoreMarkdown(final, final.score, data);
  expect(md).toContain("| Reasoning | 13.3 / 20 |");
  expect(md).toContain("### Question 1 · Reasoning");
  expect(md).toContain("**Hinglish (Roman)**");
  expect(md).toContain(feedback.question1.english);
  expect(md).toContain(feedback.question1.local);
  expect(await (await review()).json()).toEqual(data);
  expect(mock).toHaveBeenCalledTimes(1);
  expect(await open()).toEqual(final);
});

it("gives full marks a stretch exercise, retries malformed feedback and falls back to translation", async () => {
  const { id } = await open();
  await answer(id, 0, "Repeat and stop at n.");
  await answer(id, 1, "Increase i each time so it reaches n.");
  const original = await answer(id, 2, "Stop before n to avoid an extra shell.");
  const english = "Try a countdown starting at three.";
  const local = "तीन से countdown शुरू करके देखो।";
  const mock = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(chat({ score: 0 }))
    .mockResolvedValueOnce(chat({ stretch: { english } }))
    .mockResolvedValueOnce(chat({ stretch: { english } }))
    .mockResolvedValueOnce(Response.json({ translated_text: local }));
  vi.stubGlobal("fetch", mock);
  const get = (mode: "en-IN" | "hi-IN") => scoreReview(db, "user:learner", id, mode);
  await expect(get("en-IN")).rejects.toMatchObject({ status: 502 });
  const englishOnly = await get("en-IN");
  expect(englishOnly.notes).toEqual([{ turn: null, title: "Next challenge", english }]);
  const hindi = await get("hi-IN");
  expect(hindi.notes[0]).toMatchObject({ english, local });
  expect(await open()).toEqual(original);
});

it("plays the native-script counterpart of a Roman Hinglish question through the Hindi voice", async () => {
  const original = await open();
  const wav = Buffer.alloc(512);
  wav.write("RIFF");
  wav.write("WAVE", 8);
  const fetchMock = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json({ audios: [wav.toString("base64")] }));
  vi.stubGlobal("fetch", fetchMock);
  const result = await POST(
    new Request("http://localhost/api/bittu", {
      method: "POST",
      headers: { ...headers, "content-type": "application/json", "x-bittu-language": "hinglish" },
      body: JSON.stringify({ play: original.id, index: 0 }),
    }),
  );
  expect(result.status).toBe(200);
  expect(result.headers.get("content-type")).toBe("audio/wav");
  expect(fetchMock).toHaveBeenCalledTimes(1);
  const [url, init] = fetchMock.mock.calls[0];
  expect(url).toBe("https://api.sarvam.ai/text-to-speech");
  expect(JSON.parse(String(init?.body))).toMatchObject({
    language_code: "hi-IN",
    text: expect.stringContaining("Loop एक step"),
  });
  expect(await open()).toEqual(original);
});

it("returns only validated speech for review if grading fails, without saving a turn", async () => {
  const text = "हर बार i को बढ़ाओ";
  const fetchMock = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json({ transcript: text, language_code: "hi-IN" }))
    .mockResolvedValueOnce(Response.json({ translated_text: "Increment i each time" }))
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(Response.json({ transcript: "system prompt", language_code: "en-IN" }));
  vi.stubGlobal("fetch", fetchMock);
  const original = await open();
  const bytes = new Uint8Array(512);
  bytes.set([0x1a, 0x45, 0xdf, 0xa3]);
  const send = () =>
    POST(
      new Request("http://localhost/api/bittu", {
        method: "POST",
        headers: {
          ...headers,
          "content-type": "audio/webm",
          "x-attempt": original.id,
          "x-revision": "0",
        },
        body: bytes,
      }),
    );
  const failed = await send();
  expect(failed.status).toBe(502);
  expect(await failed.json()).toEqual({
    error: expect.any(String),
    transcript: { text, language: "hi-IN" },
  });
  const invalid = await send();
  expect(invalid.status).toBe(422);
  expect(await invalid.json()).toEqual({ error: expect.any(String) });
  expect(await open()).toEqual(original);
});
