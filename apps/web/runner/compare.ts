import { getTask } from "../lab/catalog";
import type { Outcome } from "./exercise";

function matches(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (
    !a ||
    !b ||
    typeof a !== "object" ||
    typeof b !== "object" ||
    Array.isArray(a) !== Array.isArray(b)
  )
    return false;
  return (
    Object.keys(a).length === Object.keys(b).length &&
    Object.entries(a).every(
      ([k, v]) => Object.hasOwn(b, k) && matches(v, (b as Record<string, unknown>)[k]),
    )
  );
}
export function expectedTrace(id: string, input: unknown): string[] {
  const f = input as {
    limit: number;
    script: { kind: string }[];
    reading: number;
    failed?: boolean;
    call: { name: string; args?: { unit?: string } };
  };
  const { type } = getTask(id);
  if (type === "classify" || type === "collect") return [];
  if (type === "dispatch")
    return f.call?.name === "sensor" && f.call?.args?.unit === "C" ? ["sensor"] : [];
  const history: { value: number }[] = [];
  const trace: string[] = [];
  for (let i = 0; i < f.limit; i++) {
    trace.push("chat " + JSON.stringify(history));
    if (f.script[i]?.kind !== "tool") break;
    trace.push("sensor");
    if (f.failed) break;
    history.push({ value: f.reading });
  }
  return trace;
}
export function judge(id: string, e: { input: unknown; expected: unknown }, r?: Outcome) {
  if (!r || r.error || !Object.hasOwn(r, "value"))
    return ["timeout", "runtime", "syntax", "output"].includes(r?.error ?? "")
      ? (r?.error as string)
      : "output";
  if (!matches(r.value, e.expected)) return "answer";
  if (!matches(r.trace, expectedTrace(id, e.input))) return "trace";
  return "pass";
}
export function grade(
  id: string,
  examples: { input: unknown; expected: unknown }[],
  results: Outcome[],
) {
  if (!Array.isArray(results) || results.length !== examples.length) return "output";
  for (const [i, e] of examples.entries()) {
    const tag = judge(id, e, results[i]);
    if (tag !== "pass") return tag;
  }
  return "pass";
}
