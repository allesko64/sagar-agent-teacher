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
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  SquareTerminal,
  Trophy,
} from "lucide-react";
import dynamic from "next/dynamic";

import { useEffect, useRef, useState } from "react";
import { stages } from "../features/game/journey";
import { volumes } from "../features/game/library";
import { Teaching } from "../features/game/teaching";
import { draftFile, draftKey } from "../features/game/village";
import { tasks } from "../lab/catalog";
import type { Notebook } from "../lab/session";
import { practice } from "../runner/local";
import Lesson from "./lesson";
import { type Report, Results } from "./results";

const Code = dynamic(() => import("./editor"), { ssr: false });
export default function CodingLab({
  notebook: b,
  chapter,
  round,
  review,
  close: closeLab,
  proceed,
  finishTeaching,
}: {
  notebook: Notebook;
  chapter: number;
  round: number;
  review: boolean;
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
  const example = chapter === 0 ? tasks[round] : undefined;
  const title = volumes[chapter].title;
  const task = example ?? { file: draftFile(chapter, round), starter: "" };
  const key = draftKey(b.owner, task.file);
  const [draft, setDraft] = useState(() => {
    try {
      return localStorage.getItem(key) ?? "";
    } catch {
      return "";
    }
  });
  const file = example ? b.files[example.id] : undefined;
  const source = file?.source ?? draft;
  const back = useRef<HTMLButtonElement>(null);
  const controller = useRef<AbortController>(null);
  const [report, setReport] = useState<Report>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [diff, setDiff] = useState(false);
  const [plain, setPlain] = useState(false);
  const [large, setLarge] = useState(false);
  const [reading, setReading] = useState(true);
  const [collapsed, setCollapsed] = useState(false);
  const [output, setOutput] = useState(false);
  const conflict = file?.conflict;
  const guest = example && b.imports.includes(example.id);
  const expanded = output || !!guest || !!conflict || !!b.notice || !!error;
  const toggleReader = teaching
    ? collapsed
      ? "Show chat"
      : "Hide chat"
    : collapsed
      ? "Show lesson"
      : "Hide lesson";
  const designNote = review
    ? "You’ve already finished this round."
    : "Confirm a voice recording to add this stage.";
  useEffect(() => {
    back.current?.focus();
    if (example) b.choose(example.id);
    return () => {
      controller.current?.abort();
    };
  }, [b, example]);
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
    if (example) {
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
    if (!example) return;
    const active = new AbortController();
    controller.current = active;
    setOutput(true);
    setBusy(true);
    setError("");
    setReport(undefined);
    try {
      const outcomes = await practice(example.id, source, active.signal);
      setReport({ task: example.id, run: outcomes, source });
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
          <Teaching chapter={chapter} title={title} round={round} finish={finishTeaching} />
        ) : example ? (
          <Lesson locale={b.locale} task={example} />
        ) : (
          <aside className="reader" aria-label="Chapter">
            <div className="lesson-scroll">
              <h1>{title}</h1>
              <h2>Round {round + 1} of 3</h2>
              <p>
                This exercise is coming soon. Use the editor to try out your own code, then explain it to
                Bittu.
              </p>
              <h2>Next stage</h2>
              <p>
                {stages[round]} · {designNote}
              </p>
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
              title={diff ? "Edit" : "Diff"}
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
            <button className="check-all" disabled={busy} onClick={review ? closeLab : proceed}>
              {teaching ? "Coding lab" : review ? "Close review" : "Teach Bittu"}
            </button>
          </div>
          <div className="lab-tip">
            {diff
              ? "Compare your code with the starter."
              : teaching
                ? "Use your code to explain this round to Bittu. Changes save as you type."
                : review
                  ? "You already finished this round. Practice here at any time."
                  : "Preview · No grading. Explain your code to Bittu to build the next stage."}
          </div>
          <div className="editor-row">
            <div className="code">
              {plain ? (
                <textarea
                  aria-label="Plain code"
                  spellCheck={false}
                  value={source}
                  onChange={(e) => edit(e.target.value)}
                />
              ) : (
                <Code task={task} source={source} edit={(s) => edit(s)} diff={diff} large={large} />
              )}
            </div>
          </div>

          <footer className="output-bar">
            {example && (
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
            )}
            <span>
              {!example || !b.signed
                ? "On device"
                : b.saving
                  ? "Saving…"
                  : b.pending
                    ? "Pending"
                    : "Saved"}
            </span>
            {example && (
              <button onClick={() => (busy ? controller.current?.abort() : void run())}>
                {busy ? "Stop" : "▷ Run examples"}
              </button>
            )}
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
                Guest draft<button onClick={() => b.importGuest(example.id, true)}>Import</button>
                <button onClick={() => b.importGuest(example.id, false)}>Discard guest copy</button>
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
              {busy ? "Running examples…" : error || (!report ? "Run examples to see the output." : "")}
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
