import { Check, X } from "lucide-react";
import { type Example, getTask } from "../lab/catalog";
import { expectedTrace, judge } from "../runner/compare";
import type { Outcome } from "../runner/exercise";

export type Report = {
  task: string;
  // What was graded, so older results can be marked once the code moves on.
  source: string;
  run?: Outcome[];
};
const notes: Record<string, string> = {
  pass: "Matches",
  answer: "Different value",
  trace: "Right value, different calls",
  timeout: "Ran out of time",
  runtime: "Threw an error",
  syntax: "Could not be read",
  output: "No usable value",
};
const show = (value: unknown) => JSON.stringify(value) ?? "undefined";
const calls = (trace: string[]) => trace.join(" → ") || "No calls";

function ExampleCard({
  task,
  example,
  outcome,
  number,
}: {
  task: string;
  example: Example;
  outcome?: Outcome;
  number: number;
}) {
  const tag = judge(task, example, outcome);
  const passed = tag === "pass";
  const order = tag === "trace";
  return (
    <details className="result" data-pass={passed} open={!passed}>
      <summary>
        {passed ? <Check aria-hidden="true" /> : <X aria-hidden="true" />}
        <strong>Example {number}</strong>
        <span>{notes[tag]}</span>
      </summary>
      <dl>
        <dt>Input</dt>
        <dd>{show(example.input)}</dd>
        <dt>{order ? "Expected calls" : "Expected"}</dt>
        <dd className="wanted">
          {order ? calls(expectedTrace(task, example.input)) : show(example.expected)}
        </dd>
        <dt>{order ? "Your calls" : "Yours"}</dt>
        <dd className="yours">
          {order
            ? calls(outcome?.trace ?? [])
            : outcome && !outcome.error && Object.hasOwn(outcome, "value")
              ? show(outcome.value)
              : notes[tag]}
        </dd>
      </dl>
    </details>
  );
}
export function Results({ report, stale }: { report: Report; stale: boolean }) {
  return (
    <div className="results" data-stale={stale}>
      {stale && <p>Your code has changed since these results.</p>}
      {report.run &&
        getTask(report.task).examples.map((example, i) => (
          <ExampleCard
            key={show(example.input)}
            task={report.task}
            example={example}
            outcome={report.run?.[i]}
            number={i + 1}
          />
        ))}
    </div>
  );
}
