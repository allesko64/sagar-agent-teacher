"use client";
import {
  ArrowLeft,
  BookOpen,
  CaseSensitive,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  CodeXml,
  Columns2,
  FileDiff,
  LockKeyhole,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  SquareTerminal,
  Trophy,
} from "lucide-react";
import dynamic from "next/dynamic";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { DiffLegend } from "../features/code-diff";
import { stages } from "../features/game/journey";
import { volumes } from "../features/game/library";
import { Teaching } from "../features/game/teaching";
import { draftKey } from "../features/game/village";
import { roundTask } from "../lab/catalog";
import type { Notebook } from "../lab/session";
import { judge } from "../runner/compare";
import { checkCode, passes, type Report } from "../runner/local";
import Lesson from "./lesson";
import { Results } from "./results";

const Code = dynamic(() => import("./editor"), { ssr: false });
export default function CodingLab({
  notebook: b,
  chapter,
  round,
  review,
  checked,
  onCheck,
  close: closeLab,
  proceed,
  finishTeaching,
}: {
  notebook: Notebook;
  chapter: number;
  round: number;
  review: boolean;
  checked?: Report;
  onCheck?: (result?: Report) => void;
  close: () => void;
  proceed: () => void;
  finishTeaching?: () => void;
}) {
  const teaching = !!finishTeaching;
  const dialog = useRef<HTMLDialogElement>(null);
  const backLabel = teaching ? "Back to ocean" : "Back to Sagar";
  useEffect(() => {
    const el = dialog.current;
    el?.showModal();
    return () => el?.close();
  }, []);
  const task = roundTask(chapter, round);
  const agent = chapter === 0;
  const title = volumes[chapter].title;
  const key = draftKey(b.owner, task.file);
  const [draft, setDraft] = useState(() => {
    try {
      return localStorage.getItem(key) ?? checked?.source ?? task.starter;
    } catch {
      return checked?.source ?? task.starter;
    }
  });
  const file = agent ? b.files[task.id] : undefined;
  const source = teaching && checked ? checked.source : (file?.source ?? draft);
  const [openingDraft] = useState(draft);
  const original = agent ? task.starter : openingDraft;
  const back = useRef<HTMLButtonElement>(null);
  const controller = useRef<AbortController>(null);
  const [report, setReport] = useState(checked);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [diff, setDiff] = useState(false);
  const [plain, setPlain] = useState(false);
  const [large, setLarge] = useState(false);
  const [reading, setReading] = useState(true);
  const [collapsed, setCollapsed] = useState(false);
  const [output, setOutput] = useState(false);
  const conflict = file?.conflict;
  const guest = agent && b.imports.includes(task.id);
  const expanded = output || !!guest || !!conflict || !!b.notice || !!error;
  const passed = passes(task, source, report);
  const matches =
    report &&
    task.examples.filter((example, i) => judge(task.id, example, report.run[i]) === "pass").length;
  const locked = !teaching && !review && !passed;
  const instruction = passed
    ? "All examples passed. You can teach Bittu now."
    : report && report.source !== source
      ? "Your code changed. Run examples again to unlock teaching."
      : report
        ? "Fix the failing examples to unlock teaching."
        : "Write your solution and pass all examples to unlock teaching.";
  const syncCheck = useEffectEvent((result?: Report) => {
    if (!teaching && !review) onCheck?.(result);
  });
  useEffect(() => {
    syncCheck(passed ? report : undefined);
  }, [passed, report]);
  const toggleReader = teaching
    ? collapsed
      ? "Show chat"
      : "Hide chat"
    : collapsed
      ? "Show lesson"
      : "Hide lesson";
  useEffect(() => {
    back.current?.focus();
    if (agent) b.choose(task.id);
    return () => {
      controller.current?.abort();
    };
  }, [b, agent, task.id]);
  useEffect(() => {
    if (teaching) return;
    function onKey(event: KeyboardEvent) {
      if (
        event.key === "Escape" &&
        !event.defaultPrevented &&
        !document.querySelector(".lab-progress:popover-open") &&
        !(event.target instanceof Element && event.target.closest(".monaco-editor"))
      )
        closeLab();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [closeLab, teaching]);
  function edit(value: string) {
    if (teaching) return;
    if (agent) {
      b.edit(value);
      return;
    }
    setDraft(value);
    try {
      localStorage.setItem(key, value);
    } catch {
      setError("Your draft couldn’t be saved on this device.");
    }
  }
  async function run() {
    const active = new AbortController();
    controller.current = active;
    setOutput(true);
    setBusy(true);
    setError("");
    setReport(undefined);
    try {
      setReport(await checkCode(task, source, active.signal));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn’t run examples.");
    } finally {
      controller.current = null;
      setBusy(false);
    }
  }
  const bench = (
    <div className="bench" data-large={large} data-collapsed={collapsed} data-reading={reading}>
      <header className="labbar">
        <button
          className="lab-icon"
          ref={back}
          onClick={closeLab}
          title={backLabel}
          aria-label={backLabel}
        >
          <ArrowLeft />
        </button>
        <span className="pace">Round {round + 1} of 3</span>
        <span className="crumb">
          Sagar <ChevronRight /> Coding lab <ChevronRight />
        </span>
        <span className="chapter-heading">
          {teaching ? (
            "Teach Bittu"
          ) : (
            <>
              <span>Chapter {chapter + 1} · </span>
              {title}
            </>
          )}
        </span>
        <button className="switch-pane" onClick={() => setReading(!reading)}>
          {reading ? <CodeXml /> : <BookOpen />}
          {reading ? "Code" : teaching ? "Chat" : "Read"}
        </button>
        <button
          className="lab-icon"
          aria-label="Large text"
          title="Large text"
          aria-pressed={large}
          onClick={() => setLarge(!large)}
        >
          <CaseSensitive />
        </button>
        <button className="lab-icon" aria-label="Progress" title="Progress" popoverTarget="progress">
          <Trophy />
        </button>
        <div id="progress" popover="auto" className="lab-progress">
          <strong>Round {round + 1} of 3</strong>
          <span>Code → Teach Bittu → {stages[round]}</span>
        </div>
      </header>
      <div className="lab-split">
        {finishTeaching ? (
          <Teaching
            chapter={chapter}
            title={title}
            round={round}
            finish={finishTeaching}
            practice={b.fullAccess}
          />
        ) : chapter !== 1 ? (
          <Lesson chapterIndex={chapter} round={round} locale={b.locale} task={task} />
        ) : (
          <aside className="reader" aria-label="Chapter">
            <div className="lesson-scroll">
              <h1>{title}</h1>
              <h2>
                Round {round + 1} · {task.title}
              </h2>
              <p>{task.goal}</p>
              <h2>Examples</h2>
              {task.examples.map(({ input, expected }) => (
                <pre key={String(input)}>
                  collect({String(input)}) → {JSON.stringify(expected)}
                </pre>
              ))}
              <details>
                <summary>Hints</summary>
                <ul>
                  {task.hints.map((hint) => (
                    <li key={hint}>{hint}</li>
                  ))}
                </ul>
              </details>
              <h2>Next step</h2>
              <p>{review ? "Practice this completed round at any time." : instruction}</p>
            </div>
          </aside>
        )}
        <article className="workspace" aria-label="Coding workspace" tabIndex={-1}>
          <div className="tools">
            <button
              className="lab-icon fold-reader"
              aria-label={toggleReader}
              title={toggleReader}
              onClick={() => setCollapsed(!collapsed)}
            >
              {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
            </button>
            <div className="filename">
              <span className="file-symbol">J</span>
              <strong>{task.file}</strong>
            </div>
            <button
              className="lab-icon"
              title={diff ? "Edit without highlights" : "Diff · Show changes as you edit"}
              aria-label={diff ? "Edit" : "Diff"}
              aria-pressed={diff}
              onClick={() => {
                setDiff(!diff);
                setPlain(false);
              }}
            >
              <FileDiff />
            </button>
            <button
              className="lab-icon"
              title={plain ? "Monaco" : "Plain text"}
              aria-label={plain ? "Monaco" : "Plain text"}
              aria-pressed={plain}
              onClick={() => {
                setPlain(!plain);
                setDiff(false);
              }}
            >
              <Columns2 />
            </button>
            {!teaching && (
              <button
                className="lab-icon"
                title="Reset"
                aria-label="Reset"
                onClick={() => {
                  if (confirm("Reset this file to starter code?")) edit(task.starter);
                }}
              >
                <RotateCcw />
              </button>
            )}
            <button
              className="check-all"
              disabled={busy || locked}
              title={locked ? instruction : undefined}
              onClick={review ? closeLab : proceed}
            >
              {locked && <LockKeyhole size={15} aria-hidden="true" />}
              {teaching ? "Coding lab" : review ? "Close review" : "Teach Bittu"}
            </button>
          </div>
          <div className="lab-tip" data-gate={!teaching && !review && !diff} data-passed={passed}>
            {diff ? (
              <>
                <span>{agent ? "Changes from the starter" : "Changes since opening this draft"}</span>
                <DiffLegend />
              </>
            ) : teaching ? (
              "Explain your passing solution. Return to the coding lab to edit it."
            ) : review ? (
              "You already finished this round. Practice here at any time."
            ) : (
              instruction
            )}
          </div>
          <div className="editor-row">
            <div className="code">
              {plain ? (
                <textarea
                  aria-label="Plain code"
                  readOnly={teaching}
                  spellCheck={false}
                  value={source}
                  onChange={(e) => edit(e.target.value)}
                />
              ) : (
                <Code
                  file={task.file}
                  original={original}
                  source={source}
                  edit={edit}
                  readOnly={teaching}
                  diff={diff}
                  large={large}
                />
              )}
            </div>
          </div>

          <footer className="output-bar">
            <button
              aria-expanded={expanded}
              aria-controls="lab-output"
              onClick={() => {
                setOutput(!expanded);
                setError("");
              }}
            >
              {expanded ? <ChevronDown /> : <ChevronUp />}
              <SquareTerminal /> Output
            </button>
            <span>
              {!agent || !b.signed
                ? "On device"
                : b.saving
                  ? "Saving…"
                  : b.pending
                    ? "Pending"
                    : "Saved"}
            </span>
            <button onClick={() => (busy ? controller.current?.abort() : void run())}>
              {busy ? "Stop" : "▷ Run examples"}
            </button>
          </footer>
          <section className="console" id="lab-output" hidden={!expanded}>
            {b.notice && (
              <div>
                {b.notice}
                <button onClick={() => b.flush()}>Retry save</button>
              </div>
            )}
            {guest && (
              <div>
                Guest draft<button onClick={() => b.importGuest(task.id, true)}>Import</button>
                <button onClick={() => b.importGuest(task.id, false)}>Discard guest copy</button>
              </div>
            )}
            {conflict && (
              <div>
                Another revision exists.<pre>{conflict.source}</pre>
                <button onClick={() => b.resolve(true)}>Keep local</button>
                <button onClick={() => b.resolve(false)}>Keep cloud</button>
              </div>
            )}
            <pre role="status">
              {busy
                ? "Running examples…"
                : error ||
                  (report
                    ? `${matches} of ${task.examples.length} examples passed`
                    : "Run examples to see the output.")}
            </pre>
            {report && <Results report={report} stale={report.source !== source} />}
          </section>
        </article>
      </div>
    </div>
  );
  return teaching ? (
    <dialog className="teaching" aria-label="Teach Bittu" ref={dialog} onCancel={closeLab}>
      {bench}
    </dialog>
  ) : (
    bench
  );
}
