import type { Breakdown, Cue, Transcript, View } from "../../bittu/contract";
import { providerLanguage } from "../../bittu/languages";
import { boot } from "../../runner/exercise";
import { Problem } from "../service";
import { dialogue, questionText } from "./prompts";
import type { Attempt, Evaluate, Lesson, Marks } from "./types";
import { validateSpeech } from "./validation";

export function begin(lesson: Lesson, context: Cue[]): Attempt {
  const view: View = {
    id: crypto.randomUUID(),
    revision: 0,
    problem: lesson.problem,
    summary: dialogue.summary(context),
    messages: [{ role: "bittu", text: lesson.opening }],
    code: "",
    status: "explain",
    questions: 0,
    gaps: [],
  };
  return {
    view,
    context,
    style: lesson.defaultStyle(context),
    fault: -1,
    opening: [],
    marks: [],
    mastered: [],
  };
}

// Only a trusted topic renderer can supply source. No model or learner text is interpolated.
export async function verify(lesson: Lesson, code: string) {
  const engine = await boot();

  let passed = 0;
  for (const example of lesson.examples) {
    // Limit VM work, not scheduler delays while the host is busy.
    let polls = 0;
    try {
      const result = engine.evalCode(
        `${code}\nJSON.stringify(${lesson.entry}(${JSON.stringify(example.input)}))`,
        { memoryLimitBytes: 4 * 1024 * 1024, shouldInterrupt: () => ++polls > 12 },
      );
      if (result === JSON.stringify(example.expected)) passed++;
    } catch {
      /* A timeout, memory error or exception is never a pass. */
    }
  }
  return { passed, total: lesson.examples.length };
}

function score(attempt: Attempt, verified: boolean): Breakdown {
  const { marks, opening } = attempt;
  const points = (key: keyof Marks, max: number) =>
    (max * marks.filter((m) => m[key]).length) / marks.length;
  const values = {
    explanation: (25 * opening.filter(Boolean).length) / opening.length,
    diagnosis: points("diagnosis", 25),
    reasoning: points("reasoning", 20),
    solution: points("solution", 20),
    verification: verified ? 10 : 0,
  };
  const total = Math.round(Object.values(values).reduce((sum, n) => sum + n, 0));
  return { ...values, total };
}

// The explanation is turn zero. Only the following two to four challenges count.
export async function respond(
  lesson: Lesson,
  previous: Attempt,
  speech: Transcript,
  evaluate: Evaluate,
): Promise<Attempt> {
  const answer = validateSpeech(speech.text);
  const language = speech.language;
  const a = structuredClone(previous);
  const v = a.view;
  if (v.status !== "explain" && v.status !== "debug") throw new Problem(409, "This attempt has ended.");
  const result = await evaluate({ lesson, attempt: a, answer, language: providerLanguage(language) });
  if (!result.relevant) throw new Problem(422, dialogue.offTopic);
  let intro = dialogue.first;
  const before = a.fault;
  v.messages.push({ role: "learner", text: answer, language });
  v.revision++;
  delete v.repaired;
  delete v.previousCode;
  if (v.status === "explain") {
    a.opening = result.opening;
    a.style = result.style;
    a.fault = lesson.firstFault(a.opening);
    v.status = "debug";
  } else {
    const corrected = result.edit === "repair" && result.marks.solution;
    const marks = { ...result.marks, solution: corrected };
    a.marks.push({ ...marks, fault: before });
    if (corrected) {
      v.previousCode = previous.view.code;
      v.repaired = lesson.program(a.style, -1);
      if (marks.diagnosis) a.mastered.push(before);
    }
    if (v.questions >= 2) {
      const gaps = lesson.required
        .filter((i) => !a.mastered.includes(i))
        .map((i) => lesson.questions[i].label);
      if (!a.opening.some(Boolean)) gaps.push(dialogue.gaps.opening);
      if (!a.marks.some((mark) => mark.reasoning)) gaps.push(dialogue.gaps.reason);
      const checks = v.repaired ? await verify(lesson, v.repaired) : undefined;
      const verified = !!checks && checks.total > 0 && checks.passed === checks.total;
      const breakdown = score(a, verified);
      const threshold = v.questions === 2 ? 85 : 75;
      if (!verified) gaps.push(corrected ? dialogue.gaps.tests : lesson.questions[before].label);
      if (breakdown.total < threshold) gaps.push(dialogue.gaps.score);
      if (!gaps.length || v.questions === 4) {
        v.status = gaps.length ? "retry" : "passed";
        v.gaps = [...new Set(gaps)];
        v.score = breakdown;
        v.checks = checks;
        v.code = v.repaired ?? v.code;
        delete v.repaired;
        v.messages.push({
          role: "bittu",
          language,
          text: v.status === "passed" ? dialogue.pass : dialogue.retry,
        });
        return a;
      }
    }
    // Cover both core misconceptions before adding new traps. A missed fix stays visible.
    if (!corrected) {
      intro = dialogue.missing;
    } else {
      const missed = lesson.required.find((i) => !a.mastered.includes(i));
      const extra = lesson.questions.findIndex(
        (_, index) => !lesson.required.includes(index) && !a.mastered.includes(index),
      );
      a.fault = missed ?? (extra < 0 ? before : extra);
      intro = dialogue.changed;
    }
  }
  v.questions++;
  v.code = lesson.program(a.style, a.fault);
  const question = questionText(
    lesson.questions[a.fault],
    before === a.fault ? v.questions : 1,
    result.focus === "trace",
  );
  v.messages.push({ role: "bittu", text: intro + question, language });
  return a;
}
