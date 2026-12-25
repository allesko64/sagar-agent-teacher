import { readFile } from "node:fs/promises";
import { ask, type Example, end, getTask } from "../lab/catalog";
import { grade } from "../runner/compare";
import type { Job, Outcome } from "../runner/exercise";
import { localMode, required } from "./settings";

const loop: Example[] = [
  { input: { limit: 0, script: [end] }, expected: "limit" },
  { input: { limit: 3, script: [end] }, expected: end.text },
  { input: { limit: 2, script: [ask, ask], reading: 0 }, expected: "limit" },
  { input: { limit: 2, script: [ask], failed: true }, expected: "failed" },
  { input: { limit: 1, script: [{ kind: "invalid" }] }, expected: "invalid" },
];
const smoke: Record<string, Example[]> = {
  decision: [
    null,
    { kind: "final", text: "  " },
    { kind: "tool", args: {} },
    { kind: "other" },
    { ...ask, args: 3 },
  ].map((input) => ({ input, expected: { kind: "invalid" } })),
  tool: [
    { input: { call: ask, reading: 0 }, expected: { value: 0 } },
    { input: { call: ask, failed: true }, expected: { error: "failed" } },
    { input: { call: { ...ask, args: { unit: 3 } } }, expected: { error: "invalid" } },
  ],
  loop,
  raid: [...loop, { input: { limit: 2, script: [ask, ask, end], reading: 5 }, expected: "limit" }],
};
export type Runner = (job: Job) => Promise<Outcome[]>;
export async function sandbox(job: Job) {
  const { Sandbox } = await import("@vercel/sandbox");
  const box = await Sandbox.create({
    image: "vercel/sandbox/node:22",
    timeout: 15000,
    persistent: false,
    networkPolicy: "deny-all",
  });
  try {
    await box.writeFiles([
      { path: "check.cjs", content: await readFile("public/runtime/check.cjs") },
      { path: "job.json", content: Buffer.from(JSON.stringify(job)) },
    ]);
    const cmd = await box.runCommand("node", ["check.cjs"]);
    if (cmd.exitCode !== 0) throw Error("runner");
    const raw = await cmd.stdout();
    if (Buffer.byteLength(raw) > 16384) return [];
    return JSON.parse(raw);
  } finally {
    await box.stop();
  }
}
export async function assess(id: string, source: string, runner: Runner = sandbox) {
  const extra = localMode() || runner !== sandbox ? [] : JSON.parse(required("PRIVATE_CASES_JSON"))[id];
  if (!Array.isArray(extra) || (runner === sandbox && !extra.length)) throw Error("fixtures");
  const examples = [...getTask(id).examples, ...smoke[id], ...extra];
  const result = await runner({ id, source, inputs: examples.map((e) => e.input) });
  return grade(id, examples, result) ?? "output";
}
