import { Check, X } from "lucide-react";
import { art } from "../features/game/assets.config";
import type { Site } from "../features/game/village";
import { type Example, getTask } from "../lab/catalog";
import { expectedTrace, judge } from "../runner/compare";
import type { Outcome } from "../runner/exercise";

export type Report = {
  task: string;
  // What was graded, so older results can be marked once the code moves on.
  source: string;
  run?: Outcome[];
  check?: { task: string; revision: number; tag: string }[];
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
export function Results({
  report,
  stale,
  messages,
  busy,
  open,
}: {
  report: Report;
  stale: boolean;
  messages: Record<string, string>;
  busy: boolean;
  open: (task: string) => void;
}) {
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
      {report.check?.map(({ task, revision, tag }) => (
        <div className="result" data-pass={tag === "pass"} key={task}>
          <div className="verdict">
            {tag === "pass" ? <Check aria-hidden="true" /> : <X aria-hidden="true" />}
            <strong>{getTask(task).title}</strong>
            <span>
              {messages[tag]} · r{revision}
            </span>
            {task !== report.task && tag !== "pass" && (
              <button disabled={busy} onClick={() => open(task)}>
                Open {getTask(task).file}
              </button>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

export type Win = { xp: number; coins: number; built: Site[] };
export function Celebration({
  win,
  next,
  busy,
  see,
  go,
  power,
  close,
}: {
  win: Win;
  next?: string;
  busy: boolean;
  see: () => void;
  go: () => void;
  power: () => void;
  close: () => void;
}) {
  return (
    <section className="celebration" aria-label="Task complete">
      {win.built.map((site) => (
        <span
          key={site.id}
          className="miniature"
          aria-hidden="true"
          style={{
            backgroundImage: `url(${art[site.texture]})`,
            backgroundPosition: `${(site.frame % 2) * 100}% ${Math.floor(site.frame / 2) * 100}%`,
          }}
        />
      ))}
      <div>
        <strong>{win.built.map((site) => site.label).join(" and ")} built</strong>
        {win.xp > 0 && (
          <span className="earned">
            +{win.xp} XP · +{win.coins} coins
          </span>
        )}
      </div>
      <button disabled={busy} onClick={see}>
        See it
      </button>
      <button className="onward" disabled={busy} onClick={next ? go : power}>
        {next ? "Next task" : "Power the Workshop"}
      </button>
      <button className="lab-icon" aria-label="Dismiss" title="Dismiss" onClick={close}>
        <X />
      </button>
    </section>
  );
}
