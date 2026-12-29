// Rows in the art atlas are independent of chapter IDs and plot positions.
export const designs = [
  "Palace",
  "Observatory",
  "Lighthouse",
  "Pagoda",
  "Conservatory",
  "Castle",
  "Library",
  "Clock Tower",
  "Fortress",
] as const;
export const stages = ["Foundation", "Under construction", "Complete"] as const;
export const buildActions = ["Lay foundation", "Continue construction", "Finish building"] as const;
export type Progress = { design: number | null; step: number };
export const totalSteps = stages.length * 2;
export function journey({ design, step }: Progress) {
  const phase = Math.floor(step / 2);
  const round = Math.min(phase, stages.length - 1);
  const next =
    design === null ? "pick" : step === totalSteps ? "complete" : step % 2 === 0 ? "code" : "teach";
  const action = {
    pick: "Choose a building",
    code: "Open coding lab",
    teach: "Teach Bittu",
    complete: "Chapter complete",
  }[next];
  return { phase, round, next, action };
}
export function advance(p: Progress, action: "code" | "teach"): Progress {
  return journey(p).next === action ? { ...p, step: p.step + 1 } : p;
}
// Only the unfinished pair can be reopened. Completed rounds keep their rewards.
export function codeProgress(p: Progress, round: number, passed: boolean): Progress {
  const current = journey(p);
  if (current.round !== round) return p;
  if (passed) return advance(p, "code");
  return current.next === "teach" ? { ...p, step: p.step - 1 } : p;
}
export function frame(design: number, phase: number) {
  return design * stages.length + phase - 1;
}
export function validProgress(value: Progress) {
  return (
    Number.isInteger(value?.step) &&
    value.step >= 0 &&
    value.step <= totalSteps &&
    (value.design === null
      ? value.step === 0
      : Number.isInteger(value.design) && !!designs[value.design])
  );
}
