import type { Cue, ScoreReview, TopicId, View } from "../../bittu/contract";
import type { Language } from "../../bittu/languages";
export type Question = {
  label: string;
  fault: string;
  cause: string;
  fix: string;
  ask: string;
  hint: string;
};
export type Lesson = {
  problem: string;
  opening: string;
  concepts: string[];
  questions: Question[];
  styles: string[];
  defaultStyle: (context: Cue[]) => string;
  // Only trusted topic code may construct a program. -1 represents a repaired file.
  program: (style: string, fault: number) => string;
  required: number[];
  firstFault: (concepts: boolean[]) => number;
  entry: string;
  examples: { input: unknown; expected: unknown }[];
};
export type Topic = { id: TopicId; lessons: Lesson[] };
export type Marks = { diagnosis: boolean; reasoning: boolean; solution: boolean };
export type Attempt = {
  view: View;
  context: Cue[];
  style: string;
  fault: number;
  opening: boolean[];
  marks: (Marks & { fault?: number })[];
  mastered: number[];
  review?: ScoreReview;
};
export type Assessment = {
  relevant: boolean;
  opening: boolean[];
  marks: Marks;
  edit: "keep" | "repair";
  style: string;
  focus: "trace" | "reason";
};
export type Evaluation = {
  lesson: Lesson;
  attempt: Attempt;
  answer: string;
  language?: Language;
  englishGloss?: string;
};
export type Evaluate = (input: Evaluation) => Promise<Assessment>;
