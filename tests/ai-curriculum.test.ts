import { expect, it } from "vitest";
import { plots } from "../apps/web/features/game/assets.config";
import { volumes } from "../apps/web/features/game/library";
import { aiLessons, reviewSteps } from "../apps/web/lab/ai-lessons";
import { aiRounds } from "../apps/web/lab/ai-tasks";
import { draftFile, getTask, loopTasks, roundTask, tasks, validate } from "../apps/web/lab/catalog";
import { grade } from "../apps/web/runner/compare";
import { run } from "../apps/web/runner/exercise";
import { extraCases, solutions } from "./ai-solutions";

it("keeps ten distinct chapter routes, plots and draft sets", () => {
  expect(plots.length).toBe(volumes.length);
  expect(Object.keys(aiLessons).map(Number)).toEqual([1, 3, 4, 5, 6, 7, 8, 9, 10]);
  expect(roundTask(1, 0)).toBe(loopTasks[0]);
  const all = [...tasks, ...loopTasks, ...aiRounds.flat()];
  validate(all);
  expect(new Set(all.map((t) => t.file)).size).toBe(30);
  for (const [index, v] of volumes.entries()) {
    expect(v.path).toBe(index === 0 ? "/play" : "/play?chapter=" + (index + 1));
    if (index === 1) continue;
    for (let r = 0; r < 3; r++) {
      const task = roundTask(index, r);
      expect(getTask(task.id)).toBe(task);
      if (index > 1) expect(task.file).toBe(draftFile(index, r));
      if (r === 2) expect(task.title).toMatch(/^Interview/);
      expect(task.examples.length).toBeGreaterThanOrEqual(4);
      expect(task.starter.match(/Careful:/g)).toHaveLength(1);
      expect(task.hints[2].split("\n").length).toBeLessThanOrEqual(5);
    }
  }
});

for (const [n, lesson] of Object.entries(aiLessons)) {
  it("runs every printed example and checks the review in chapter " + n, async () => {
    const first = roundTask(Number(n) - 1, 0);
    const steps = reviewSteps(lesson, first);
    expect(steps).toHaveLength(4);
    for (const [i, s] of steps.entries()) {
      expect(s.promptTokens).toBeGreaterThan(steps[i - 1]?.promptTokens ?? 0);
      expect(s.messages).toHaveLength(2 + 3 * i);
      expect(JSON.parse(s.messages.at(-1)?.summary ?? "")).toEqual(first.examples[i].input);
      expect(JSON.parse(s.harness)).toEqual(first.examples[i].expected);
    }
    for (const round of [0, 1, 2]) {
      const task = roundTask(Number(n) - 1, round);
      const signature = task.starter.match(/function solve\(\w+\) \{/)?.[0];
      expect(signature).toBeDefined();
      for (const sample of [...lesson.concepts, lesson.worked, lesson.harder]) {
        const outcomes = await run({
          id: task.id,
          source: signature + "\n" + sample.code + "\n}",
          inputs: [task.examples[0].input],
        });
        expect(outcomes, sample.claim).toEqual([{ value: sample.output, trace: [] }]);
      }
    }
  });
}

it("checks a separate edge case per new round with the existing runner", async () => {
  for (const task of aiRounds.flat()) {
    const example = extraCases[task.id];
    expect(task.examples.map((e) => e.input)).not.toContainEqual(example.input);
    const out = await run({ id: task.id, source: solutions[task.id], inputs: [example.input] });
    expect(grade(task.id, [example], out), task.id).toBe("pass");
  }
});
