import type { ReviewNote, ScoreReview } from "../../bittu/contract";
import type { ResponseMode } from "../../bittu/languages";
import { Problem } from "../service";
import { reviewSystem } from "./prompts";
import { requestReview, translate } from "./sarvam";
import type { Attempt, Lesson } from "./types";
import { object, validateSpeech } from "./validation";

// The server chooses which answers need attention. The model supplies prose only.
function reviewItems(lesson: Lesson, attempt: Attempt) {
  const { view, opening, marks } = attempt;
  const items: Record<string, { turn: number | null; title: string; evidence: object }> = {};
  const missing = lesson.concepts.filter((_, i) => !opening[i]);
  if (missing.length) {
    items.opening = {
      turn: 0,
      title: "Opening explanation",
      evidence: { answer: view.messages[1].text, missing },
    };
  }
  marks.forEach((mark, i) => {
    const missed: string[] = [];
    if (!mark.diagnosis) missed.push("Finding the bug");
    if (!mark.reasoning) missed.push("Reasoning");
    if (!mark.solution) missed.push("Solution");
    if (i === marks.length - 1 && !view.score?.verification)
      missed.push(view.checks ? "Code checks failed" : "No repair to check");
    if (!missed.length) return;
    // Older saved attempts still have the question and answer, but no fault index.
    const issue = mark.fault === undefined ? undefined : lesson.questions[mark.fault];
    const turn = i + 1;
    items[`question${turn}`] = {
      turn,
      title: `Question ${turn} · ${missed.join(", ")}`,
      evidence: {
        question: view.messages[turn * 2].text,
        answer: view.messages[turn * 2 + 1].text,
        missed,
        bug: issue?.fault,
        cause: issue?.cause,
        correction: issue?.fix,
      },
    };
  });
  if (!Object.keys(items).length) {
    items.stretch = {
      turn: null,
      title: "Next challenge",
      evidence: { explanation: view.messages[1].text, style: attempt.style },
    };
  }
  return items;
}

const unavailable = () => new Problem(502, "Bittu couldn’t prepare the review. Please retry.");

function advice(value: unknown) {
  const text = validateSpeech(value);
  if (text.length > 640 || /<\/?[a-z][^>]*>|www\./i.test(text)) throw unavailable();
  return text;
}

function inLanguage(value: unknown, language: ResponseMode, english: string) {
  const text = advice(value);
  const native = /[^\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]/u.test(text);
  if (text === english || (language === "hinglish" ? native : !native)) throw unavailable();
  return text;
}

export async function generateReview(
  lesson: Lesson,
  attempt: Attempt,
  language: ResponseMode,
): Promise<ScoreReview> {
  const items = reviewItems(lesson, attempt);
  const keys = Object.keys(items);
  const result = await requestReview(reviewSystem(language), {
    task: lesson.problem,
    items: Object.fromEntries(keys.map((key) => [key, items[key].evidence])),
  });
  if (!object(result, keys)) throw unavailable();
  const notes = await Promise.all(
    keys.map(async (key): Promise<ReviewNote> => {
      const pair = result[key];
      if (!object(pair, ["english"]) && !object(pair, ["english", "local"])) throw unavailable();
      const { turn, title } = items[key];
      const english = advice(pair.english);
      const note = { turn, title, english };
      if (language === "en-IN") return note;
      try {
        return { ...note, local: inLanguage(pair.local, language, english) };
      } catch {
        // Never put personal feedback in the shared lesson translation cache.
        try {
          const translated = await translate(english, "en-IN", language);
          return { ...note, local: inLanguage(translated, language, english) };
        } catch {
          return note;
        }
      }
    }),
  );
  return { language, notes };
}
