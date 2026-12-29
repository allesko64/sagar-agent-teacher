import { expect, it } from "vitest";
import {
  advance,
  codeProgress,
  designs,
  frame,
  journey,
  type Progress,
  stages,
  validProgress,
} from "../apps/web/features/game/journey";
import { volumes } from "../apps/web/features/game/library";

it("publishes nine AI chapters around the original chapter two demo", () => {
  expect(volumes).toHaveLength(10);
  expect(volumes.filter((v) => v.path).map((v) => v.title)).toEqual([
    "AI Agents",
    "Conditionals and Loops",
    "Context & Memory",
    "Data Ingestion",
    "Search & Retrieval",
    "Agent Evaluations",
    "Agent Security",
    "Deployment & CI/CD",
    "Scaling & Alerts",
    "Production Capstone",
  ]);
});
it("requires a design, then three alternating coding and teaching steps", () => {
  let p: Progress = { design: null, step: 0 };
  expect(journey(p).next).toBe("pick");
  expect(advance(p, "code")).toBe(p);
  p = { ...p, design: 0 };
  for (let i = 0; i < 3; i++) {
    expect(journey(p)).toMatchObject({ round: i, next: "code", phase: i });
    expect(advance(p, "teach")).toBe(p);
    p = advance(p, "code");
    expect(journey(p)).toMatchObject({ round: i, next: "teach", phase: i });
    expect(advance(p, "code")).toBe(p);
    p = advance(p, "teach");
  }
  expect(journey(p)).toMatchObject({ round: 2, next: "complete", phase: 3 });
  expect(advance(p, "code")).toBe(p);
  expect(advance(p, "teach")).toBe(p);
});
it("uses all 27 separate frames and rejects invalid saves", () => {
  const frames = designs.flatMap((_, d) => stages.map((_, i) => frame(d, i + 1)));
  expect(frames).toEqual(Array.from({ length: 27 }, (_, i) => i));
  for (const p of [
    { design: null, step: 1 },
    { design: 9, step: 2 },
    { design: -1, step: 1 },
    { design: 1, step: 7 },
    { design: 1, step: 1.5 },
  ])
    expect(validProgress(p)).toBe(false);
});

it("only a check for the active round can unlock or reopen its teaching step", () => {
  const current = { design: 0, step: 2 };
  expect(codeProgress(current, 0, true)).toBe(current);
  expect(codeProgress(current, 2, true)).toBe(current);
  const teaching = codeProgress(current, 1, true);
  expect(teaching.step).toBe(3);
  expect(codeProgress(teaching, 1, true)).toBe(teaching);
  expect(codeProgress(teaching, 1, false)).toEqual(current);
  const done = { design: 0, step: 6 };
  expect(codeProgress(done, 2, false)).toBe(done);
});
