import type { View } from "../../bittu/contract";
import type { Preference, ResponseMode } from "../../bittu/languages";
import { Problem } from "../service";
import { hinglishLine } from "./hinglish";
import { translate } from "./sarvam";
import { validateSpeech } from "./validation";

// Only public, authored lesson strings enter this cache. Never pass transcripts or code here.
const translations = new Map<string, Promise<string>>();
const symbols = /\bn(?:\s*[−=]\s*\d+)?\b|\d+/g;

async function translateLine(text: string, language: ResponseMode, authorize?: () => Promise<void>) {
  await authorize?.();
  const input = text.replace(symbols, (part) => `\`${part}\``);
  const output = validateSpeech(await translate(input, "en-IN", language));
  const clean = output.replaceAll("`", "");
  const tokens = (value: string) => (value.match(symbols) ?? []).sort().join("|");
  if (
    /[<>]|www\./i.test(clean) ||
    clean.length > 600 ||
    !/[^\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]/u.test(clean) ||
    tokens(clean) !== tokens(text)
  ) {
    throw new Problem(502, "Translation unavailable.");
  }
  return clean;
}

export function lessonLine(
  text: string,
  language: ResponseMode,
  authorize?: () => Promise<void>,
): Promise<string> {
  if (language === "en-IN") return Promise.resolve(text);
  if (language === "hinglish" || language === "hinglish-deva") {
    const copy = hinglishLine(text, language);
    if (!copy) return Promise.reject(new Problem(502, "Hinglish unavailable."));
    return Promise.resolve(copy);
  }
  const key = JSON.stringify([language, text]);
  const cached = translations.get(key);
  if (cached) return cached;
  const pending = translateLine(text, language, authorize).catch((error) => {
    if (translations.get(key) === pending) translations.delete(key);
    throw error;
  });
  if (translations.size >= 512) translations.delete(translations.keys().next().value as string);
  translations.set(key, pending);
  return pending;
}

// Translate a display copy after committing the turn. Never use this copy for scoring.
export async function displayView(
  view: View,
  preference: Preference,
  reserve?: () => Promise<void>,
): Promise<View> {
  let reservation: Promise<void> | undefined;
  function authorize() {
    reservation ??= reserve?.() ?? Promise.resolve();
    return reservation;
  }
  const language = preference === "auto" ? (view.messages.at(-1)?.language ?? "en-IN") : preference;
  let translationFallback = false;
  async function line(text: string, target = language) {
    try {
      return await lessonLine(text, target, authorize);
    } catch {
      translationFallback = true;
      return text;
    }
  }
  const [problem, messages, gaps] = await Promise.all([
    line(view.problem),
    Promise.all(
      view.messages.map(async (message) => {
        if (message.role !== "bittu") return message;
        const target = preference === "auto" ? (message.language ?? "en-IN") : preference;
        const text = await line(message.text, target);
        return { ...message, text, language: text === message.text ? ("en-IN" as const) : target };
      }),
    ),
    Promise.all(view.gaps.map((gap) => line(gap))),
  ]);
  return { ...view, language, problem, messages, gaps, translationFallback };
}
