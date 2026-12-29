import type { ResponseMode } from "./languages";

// Public topic metadata only. No answer keys, hidden inputs or grading instructions.
export const chapters = [{ chapter: 1, topic: "loops", rounds: 3 }] as const;
export type TopicId = (typeof chapters)[number]["topic"];
export function topicFor(chapter: number) {
  return chapters.find((entry) => entry.chapter === chapter)?.topic;
}

export const cues = ["draft", "while", "for", "branch", "update", "break"] as const;
export type Cue = (typeof cues)[number];

// Only these structural cues leave the browser. Draft text, literals and comments stay local.
export function labCues(source: string): Cue[] {
  const code = source
    .slice(0, 32768)
    .replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`/g, " ");
  const result: Cue[] = [];
  if (code.trim()) result.push("draft");
  if (/\bwhile\s*\(/.test(code)) result.push("while");
  if (/\bfor\s*\(/.test(code)) result.push("for");
  if (/\bif\s*\(/.test(code)) result.push("branch");
  if (/\+\+|--|\+=|-=/.test(code)) result.push("update");
  if (/\bbreak\b/.test(code)) result.push("break");
  return result;
}

export type Breakdown = {
  explanation: number;
  diagnosis: number;
  reasoning: number;
  solution: number;
  verification: number;
  total: number;
};
export type ReviewNote = {
  turn: number | null;
  title: string;
  english: string;
  local?: string;
};
export type ScoreReview = { language: ResponseMode; notes: ReviewNote[] };
export type Transcript = { text: string; language: ResponseMode };
export type Message =
  ({ role: "learner" } & Transcript) | { role: "bittu"; text: string; language?: ResponseMode };
export type View = {
  id: string;
  revision: number;
  problem: string;
  language?: ResponseMode;
  translationFallback?: boolean;
  summary: string;
  messages: Message[];
  code: string;
  /** Bittu's last displayed attempt, before the learner's repair. */
  previousCode?: string;
  repaired?: string;
  questions: number;
  status: "explain" | "debug" | "passed" | "retry";
  score?: Breakdown;
  gaps: string[];
  checks?: { passed: number; total: number };
};
export const maxSeconds = 28;
export const maxBytes = 1_500_000;
