import { raid, tasks } from "./catalog";
export type Stage = "resting" | "learning" | "powered" | "swimming";
export type Action = "practice" | "check" | "checkAll" | "raid" | "teach";
export type World = {
  stage: Stage;
  revision: number;
  xp: number;
  coins: number;
  completed: string[];
  passed: number;
  total: number;
  workshop: "available" | "in progress" | "powered";
  raid: "locked" | "ready" | "cleared";
  teach: "locked" | "ready";
};
export const awards: Record<string, { xp: number; coins: number }> = {
  ...Object.fromEntries(tasks.map((t) => [t.id, { xp: 10, coins: 5 }])),
  [raid.id]: { xp: 20, coins: 10 },
};
// Keys omit the content version so a corrected task never pays twice.
export const awardKey = (objective: string) => "agent-loop/" + objective;
export const objectiveOf = (key: string) => key.slice("agent-loop/".length);
export class Locked extends Error {}
const lockedReason = "Check all three tasks to power the Workshop. That opens the raid.";
const rank = (fact: string) =>
  tasks.some((t) => t.id === fact) ? 0 : fact === "workshop" ? 1 : fact === raid.id ? 2 : -1;
export function advance(stage: Stage, fact: string): Stage {
  const r = rank(fact);
  if (r === 0) return stage === "resting" ? "learning" : stage;
  if (r === 1) {
    if (stage === "resting") throw new Locked("Pass the chapter tasks first.");
    return stage === "swimming" ? stage : "powered";
  }
  if (r === 2) {
    if (stage !== "powered" && stage !== "swimming") throw new Locked(lockedReason);
    return "swimming";
  }
  throw Error("Unknown objective");
}
export function project(completed: string[], totals = { xp: 0, coins: 0 }, revision = 0): World {
  const facts = [...new Set(completed)].filter((f) => rank(f) >= 0).sort((a, b) => rank(a) - rank(b));
  const stage = facts.reduce(advance, "resting");
  const passed = tasks.filter((t) => facts.includes(t.id)).length;
  const powered = stage === "powered" || stage === "swimming";
  return {
    stage,
    revision,
    xp: totals.xp,
    coins: totals.coins,
    completed: facts,
    passed,
    total: tasks.length,
    workshop: powered ? "powered" : passed ? "in progress" : "available",
    raid: stage === "swimming" ? "cleared" : powered ? "ready" : "locked",
    teach: powered ? "ready" : "locked",
  };
}
export function locked(world: World, action: Action): string | null {
  if ((action === "raid" || action === "teach") && world.raid === "locked") return lockedReason;
  return null;
}
export function prize(keys: string[]) {
  return keys
    .map(objectiveOf)
    .reduce(
      (sum, o) => ({ xp: sum.xp + (awards[o]?.xp ?? 0), coins: sum.coins + (awards[o]?.coins ?? 0) }),
      { xp: 0, coins: 0 },
    );
}
