import {
  detectedLanguage,
  hasVoice,
  isLanguage,
  type Language,
  type Preference,
  providerLanguage,
  type ResponseMode,
} from "../../bittu/languages";
import { bounded } from "../http";
import { Problem } from "../service";
import { enabled, required } from "../settings";
import { rubric, studentData, studentMessage, studentSystem } from "./prompts";
import { speechMode } from "./response-mode";
import type { Assessment, Evaluation } from "./types";
import { object, validateSpeech } from "./validation";

function badOutput(): never {
  throw new Problem(502, "Bittu couldn’t verify that reply. Try again. Your turn hasn’t been counted.");
}
async function request(path: string, body: FormData | object) {
  if (!enabled("MODEL") || !enabled("VOICE")) throw new Problem(503, "Voice lessons are paused.");
  const headers = new Headers({ "api-subscription-key": required("SARVAM_API_KEY") });
  if (!(body instanceof FormData)) headers.set("content-type", "application/json");
  const response = await fetch(`https://api.sarvam.ai/${path}`, {
    method: "POST",
    headers,
    body: body instanceof FormData ? body : JSON.stringify(body),
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(path === "translate" ? 6000 : 20000),
  });
  if (!response.ok) {
    if (response.status === 429) throw new Problem(429, "Sarvam is busy. Please wait before retrying.");
    if (response.status === 403 || response.status === 401)
      throw new Problem(503, "Sarvam access unavailable. Check the server configuration.");
    if (path === "speech-to-text" && [400, 422].includes(response.status))
      throw new Problem(422, "Please record a shorter, clearer message.");
    badOutput();
  }
  const data = await bounded(response.body, path === "text-to-speech" ? 4_000_000 : 65536);
  try {
    return JSON.parse(data.toString("utf8"));
  } catch {
    badOutput();
  }
}
export async function transcribe(file: File, preference: Preference) {
  const form = new FormData();
  const pinned = preference === "auto" ? undefined : providerLanguage(preference);
  form.set("file", file);
  form.set("language_code", pinned ?? "unknown");
  form.set("mode", "codemix");
  form.set("model", "saaras:v4");
  const result = await request("speech-to-text", form);
  const text = validateSpeech(result?.transcript);
  const language = pinned ?? detectedLanguage(result?.language_code);
  // A pinned reply style affects the display, never the script of the transcript.
  return { text, language: isLanguage(preference) ? preference : speechMode(language, text) };
}

export async function translate(
  input: string,
  source: Language,
  target: ResponseMode,
): Promise<unknown> {
  const result = await request("translate", {
    ...(isLanguage(target)
      ? { model: "sarvam-translate:v1" }
      : {
          model: "mayura:v1",
          mode: "code-mixed",
          speaker_gender: "Male",
          ...(target === "hinglish" ? { output_script: "roman" } : {}),
        }),
    input,
    source_language_code: source,
    target_language_code: providerLanguage(target),
    numerals_format: "international",
  });
  return result?.translated_text;
}

export async function synthesize(text: string, language: Language) {
  if (!hasVoice(language)) throw new Problem(400, "No voice available for this language.");
  const result = await request("text-to-speech", {
    model: "bulbul:v4-flash",
    language_code: language,
    text,
    output_audio_codec: "wav",
  });
  const audio = result?.audios?.[0];
  if (
    !Array.isArray(result?.audios) ||
    result.audios.length !== 1 ||
    typeof audio !== "string" ||
    audio.length % 4 !== 0 ||
    !/^[A-Za-z0-9+/]+={0,2}$/.test(audio)
  ) {
    throw new Problem(502, "Voice playback unavailable.");
  }
  const bytes = Buffer.from(audio, "base64");
  if (
    bytes.length < 256 ||
    bytes.toString("ascii", 0, 4) !== "RIFF" ||
    bytes.toString("ascii", 8, 12) !== "WAVE"
  ) {
    throw new Problem(502, "Voice playback unavailable.");
  }
  return new Uint8Array(bytes);
}

export async function requestReview(system: string, evidence: object): Promise<unknown> {
  const chat = await request("v2/chat/completions", {
    model: "sarvam-105b-conversations",
    temperature: 0,
    max_tokens: 2400,
    messages: [
      { role: "system", content: system },
      { role: "user", content: JSON.stringify(evidence) },
    ],
  });
  const content = chat?.choices?.[0]?.message?.content;
  if (
    chat?.choices?.length !== 1 ||
    chat.choices[0].finish_reason !== "stop" ||
    typeof content !== "string"
  )
    throw new Problem(502, "Review unavailable. Please retry.");
  try {
    return JSON.parse(content);
  } catch {
    throw new Problem(502, "Review unavailable. Please retry.");
  }
}

export function parseModels(input: Evaluation, chat: unknown, answers: unknown): Assessment {
  if (typeof chat !== "string" || chat.length > 500) badOutput();
  let plan: unknown;
  try {
    plan = JSON.parse(chat);
  } catch {
    badOutput();
  }
  if (
    !object(plan, ["style", "edit", "focus"]) ||
    typeof plan.style !== "string" ||
    !input.lesson.styles.includes(plan.style) ||
    (plan.edit !== "keep" && plan.edit !== "repair") ||
    (plan.focus !== "trace" && plan.focus !== "reason")
  )
    badOutput();
  const keys = Object.keys(rubric(input));
  if (!object(answers, keys)) badOutput();
  function yes(key: string) {
    const result = (answers as Record<string, unknown>)[key];
    if (
      !object(result, ["type", "noul"]) ||
      result.type !== "noul" ||
      typeof result.noul !== "number" ||
      !Number.isFinite(result.noul) ||
      result.noul < 0 ||
      result.noul > 1
    )
      badOutput();
    return result.noul >= 0.7;
  }
  const opening = input.attempt.fault < 0;
  return {
    style: plan.style,
    edit: plan.edit,
    focus: plan.focus,
    relevant: yes("relevant"),
    opening: opening ? input.lesson.concepts.map((_, i) => yes(`concept${i}`)) : [],
    marks: {
      diagnosis: !opening && yes("diagnosis"),
      reasoning: !opening && yes("reasoning"),
      solution: !opening && yes("solution"),
    },
  };
}
export async function evaluate(original: Evaluation) {
  // A gloss helps the models with lower-resource languages. It is never persisted or displayed.
  const input = { ...original };
  if (input.language && input.language !== "en-IN") {
    const gloss = await translate(input.answer, input.language, "en-IN").catch(() => undefined);
    if (gloss !== undefined) input.englishGloss = validateSpeech(gloss);
  }
  const data = studentData(input);
  const [prism, chat] = await Promise.all([
    request("v2/systemone", {
      model: "sarvam-prism",
      state: {
        task: data.task,
        code: data.code,
        question: data.question,
        language: data.language,
        latestReply: data.latestReply,
        englishGloss: data.englishGloss,
      },
      questions: rubric(input),
    }),
    request("v2/chat/completions", {
      model: "sarvam-105b-conversations",
      temperature: 0,
      max_tokens: 120,
      messages: [
        { role: "system", content: studentSystem },
        { role: "user", content: studentMessage(input) },
      ],
    }),
  ]);
  if (chat?.choices?.length !== 1 || chat.choices[0]?.finish_reason !== "stop") badOutput();
  return parseModels(input, chat.choices[0]?.message?.content, prism?.answers);
}
