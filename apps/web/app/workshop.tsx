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
import { type CSSProperties, useEffect, useReducer, useRef, useState } from "react";
import type { Landmark } from "../features/game/assets.config";
import { art, finaleMs, skyPeriodMs } from "../features/game/assets.config";
import type { Target } from "../features/game/bus";
import { Crossing, useCrossing } from "../features/game/crossing";
import { WinCard } from "../features/game/finale";
import {
  Balance,
  GameTitle,
  MapControls,
  type Panel,
  Preview,
  Tools,
  useSound,
} from "../features/game/interface";
import { Teaching } from "../features/game/teaching";
import {
  carryVillage,
  emptyVillage,
  restoreVillage,
  sites,
  swapPlots,
  type Village,
} from "../features/game/village";
import WorldView, { type Cue } from "../features/game/world";
import { exercises, getTask, raid, tasks } from "../lab/catalog";
import { type Resume, remember, takeResume } from "../lab/resume";
import { api, Notebook } from "../lab/session";
import { locked, prize } from "../lab/world";
import { grade, judge } from "../runner/compare";
import { practice } from "../runner/local";
import Account from "./account";
import Lesson, { lessonFor } from "./lesson";
import { Celebration, type Report, Results, type Win } from "./results";

const Code = dynamic(() => import("./editor"), { ssr: false });
const messages: Record<string, string> = {
  answer: "Not quite yet. Compare your return value with the goal.",
  trace: "The value is right. Now check the order of calls.",
  timeout: "Time limit reached. Look for a way the loop can stop.",
  runtime: "Your code threw an error. Check the function and its inputs.",
  syntax: "JavaScript can’t read this yet. Check the brackets and quotes.",
  output: "Return a small JSON value.",
  pass: "Passed",
  unavailable: "Checks unavailable. Retry later.",
};
export default function Workshop({ local, configured }: { local: boolean; configured: boolean }) {
  const [, refresh] = useReducer((n) => n + 1, 0);
  const [book, setBook] = useState<Notebook>();
  const [status, setStatus] = useState("Finding Sagar…");
  const [busy, setBusy] = useState("");
  const [diff, setDiff] = useState(false);
  const [output, setOutput] = useState(false);
  const [large, setLarge] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [reading, setReading] = useState(false);
  const [plain, setPlain] = useState(false);
  const pendingReward = useRef<Cue | null>(null);
  const [cue, setCue] = useState<Cue>();
  const [panel, setPanel] = useState<Panel>();
  const [surface, setSurface] = useState<"map" | "lab" | "closed">("map");
  const [village, setVillage] = useState(emptyVillage);
  const [moving, setMoving] = useState<Landmark>();
  const [notice, setNotice] = useState("");
  const sound = useSound();
  const crossing = useCrossing(sound.effects);
  const [teaching, setTeaching] = useState(false);
  const [starOwner, setStarOwner] = useState("");
  const [report, setReport] = useState<Report>();
  const [win, setWin] = useState<Win>();
  // The check a guest asked for. It runs once they have signed in.
  const [wanted, setWanted] = useState<Resume["check"]>();
  const [ask, setAsk] = useState(0);
  const [resume, setResume] = useState<Resume["check"]>();
  const [finale, setFinale] = useState(false);
  const [won, setWon] = useState(false);
  const runner = useRef<(kind: string) => void>(undefined);
  const away = surface === "lab" || !!panel || teaching || !!moving || crossing.ocean || !!crossing.trip;
  useEffect(() => {
    if (!finale) return;
    if (away) return setFinale(false);
    // A clock, not the scene, opens the card. A renderer fault cannot hide the win.
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const reveal = setTimeout(
      () => {
        setFinale(false);
        setNotice("");
        setWon(true);
      },
      still ? 700 : finaleMs.total + 250,
    );
    return () => clearTimeout(reveal);
  }, [finale, away]);
  useEffect(() => {
    if (!book || !resume) return;
    setResume(undefined);
    runner.current?.(resume);
  }, [book, resume]);
  useEffect(() => {
    sound.effects.ambient(crossing.ocean && !teaching && !sound.mute);
    return () => sound.effects.ambient(false);
  }, [crossing.ocean, teaching, sound.effects, sound.mute]);
  useEffect(() => {
    if (!book) return;
    try {
      if (localStorage.getItem("sagar:practice:loop:" + book.owner) === "1") setStarOwner(book.owner);
    } catch {
      /* In-memory practice is still available. */
    }
  }, [book]);
  const lab = surface === "lab";
  const back = useRef<HTMLButtonElement>(null);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => {
    let live = true;
    const b = new Notebook(() => {
      if (live) refresh();
    });
    b.load()
      .then(() => {
        if (live) {
          const intent = takeResume();
          if (intent && b.signed) carryVillage(b.owner);
          const layout = restoreVillage(b.owner);
          setVillage(intent?.lab ? { ...layout, camp: true } : layout);
          setBook(b);
          setStatus(
            location.search.includes("error=")
              ? "Sign-in cancelled. Try again."
              : location.search.includes("token=")
                ? "Open Sign in to set your new password."
                : "Run examples to test your code.",
          );
          if (location.search.includes("error=") || location.search.includes("token="))
            setNotice(
              location.search.includes("token=")
                ? "Sign in to set a new password."
                : "Sign-in cancelled.",
            );
          if (b.imports.length) setNotice("Choose which draft to keep in the lab.");
          let checking = false;
          if (intent?.lab) {
            const target = exercises.find((t) => t.id === intent.task);
            if (target && !(target === raid && locked(b.world, "raid"))) b.choose(target.id);
            setSurface("lab");
            const undecided =
              intent.check === "all" ? b.imports.length > 0 : b.imports.includes(b.active);
            if (b.signed && intent.check) {
              checking = !undecided;
              if (checking) setResume(intent.check);
              else setStatus("You have two versions. Choose one, then check your work.");
            }
          }
          if (b.pending && !checking) void b.flush();
        }
      })
      .catch(() => setStatus("Cannot load your workspace. Check your connection and reload."));
    const hide = () => {
      if (document.hidden) controller.current?.abort();
    };
    const online = () => {
      if (b.signed) {
        b.choose(b.active);
        void b.flush();
      }
    };
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("online", online);
    return () => {
      live = false;
      b.dispose();
      controller.current?.abort();
      window.removeEventListener("online", online);
      document.removeEventListener("visibilitychange", hide);
    };
  }, []);
  useEffect(() => {
    if (!notice) return;
    const clear = setTimeout(() => setNotice(""), 4500);
    return () => clearTimeout(clear);
  }, [notice]);
  useEffect(() => {
    if (lab) back.current?.focus();
    else if (surface === "closed") document.querySelector<HTMLButtonElement>(".launch")?.focus();
  }, [lab, surface]);
  if (!book)
    return (
      <main style={{ backgroundImage: "url(" + art.sky + ")" }}>
        <div className="boot">{status}</div>
      </main>
    );
  const b = book;
  const task = getTask(b.active),
    file = b.files[task.id];
  const w = b.world;
  const selectedSite = panel && sites(w, village).find((site) => site.id === panel);
  const raidLock = locked(w, "raid");
  function select(id: string) {
    b.choose(id);
    setReport(undefined);
    setWin(undefined);
    setWanted(undefined);
    setOutput(false);
    setDiff(false);
    setStatus("Run examples to test your code.");
    void b.flush();
  }
  function saveVillage(next: Village) {
    setVillage(next);
    try {
      localStorage.setItem("sagar:village:" + b.owner, JSON.stringify(next));
    } catch {
      setNotice("Layout changes are temporary on this device.");
    }
  }
  function place(destination: Landmark | number) {
    if (!moving) return;
    if (destination !== moving) {
      saveVillage(swapPlots(village, moving, destination));
      sound.effects.play("build");
    }
    setMoving(undefined);
  }
  function open(target: Target) {
    if (lab || busy || panel) return;
    if (moving && target !== "raid") return place(target);
    if (target === "workshop" && !village.camp) {
      saveVillage({ ...village, camp: true });
      if (!w.passed) sound.effects.play("build");
    }
    setPanel(target);
  }
  function launch(target: Target) {
    if (target === "raid" && raidLock) return;
    setMoving(undefined);
    if (target !== "raid" && !village.camp) saveVillage({ ...village, camp: true });
    const goal = sites(w, village).find((s) => s.id === target)?.task;
    if (goal) select(goal);
    else if (target === "raid") select(raid.id);
    else if (task === raid) select((tasks.find((t) => !w.completed.includes(t.id)) ?? tasks[0]).id);
    setPanel(undefined);
    setNotice("");
    setReading(false);
    setSurface("lab");
  }
  function closeLab() {
    if (busy && busy !== "run") return;
    controller.current?.abort();
    void b.flush();
    setWin(undefined);
    setWanted(undefined);
    if (pendingReward.current) {
      setCue(pendingReward.current);
      pendingReward.current = null;
    }
    setSurface("closed");
  }
  function invite(kind: Resume["check"]) {
    setWanted(kind);
    setReport(undefined);
    setOutput(true);
    if (!local && !configured) {
      setStatus("Checks need an account, and sign-in is not set up here. You can still run examples.");
      return;
    }
    setStatus("Sign in to check your work. Your code comes with you.");
    setAsk((n) => n + 1);
  }
  async function execute(kind: string) {
    if (kind !== "run" && !b.signed) return invite(kind === "all" ? "all" : "check");
    setWanted(undefined);
    setReport(undefined);
    setWin(undefined);
    setOutput(true);
    setBusy(kind);
    setStatus(kind === "run" ? "Running examples…" : "Checking saved revisions…");
    try {
      if (kind === "run") {
        const ac = new AbortController();
        controller.current = ac;
        const source = file.source;
        const out = await practice(task.id, source, ac.signal);
        const tag = grade(task.id, task.examples, out) ?? "output";
        if (source === file.source && tag !== "pass")
          setCue({ kind: "fail", id: crypto.randomUUID(), coins: 0 });
        const passed = task.examples.filter((e, i) => judge(task.id, e, out[i]) === "pass").length;
        setReport({ task: task.id, source, run: out });
        setStatus(
          source !== file.source
            ? "Code changed. Run again."
            : tag === "pass"
              ? "Examples passed. Check task to earn progress."
              : (passed ? passed + " of " + task.examples.length + " examples pass. " : "") +
                messages[tag],
        );
        return;
      }
      const previous = localStorage.getItem(b.resultKey);
      let req = previous ? JSON.parse(previous) : null;
      if (!req) {
        const keys = kind === "all" ? tasks.map((t) => t.id) : [task.id];
        if (!(await b.flush(keys))) {
          setStatus("Resolve pending saves before checking.");
          return;
        }
        req = {
          owner: b.owner,
          id: crypto.randomUUID(),
          revisions: Object.fromEntries(keys.map((k) => [k, b.files[k].revision])),
        };
        localStorage.setItem(b.resultKey, JSON.stringify(req));
      }
      let result: {
        state: string;
        revisions: Record<string, number>;
        results: Record<string, string>;
        awards?: string[];
      };
      try {
        result = await api(previous ? "result" : "check", req);
      } catch (e) {
        if (
          e instanceof Error &&
          [
            "No result yet",
            "Daily check limit reached",
            "Save the current version first",
            "Checks paused. Run examples locally.",
          ].includes(e.message)
        )
          localStorage.removeItem(b.resultKey);
        throw e;
      }
      if (result.state === "running") {
        setStatus("Still checking. Recover the result shortly.");
        return;
      }
      localStorage.removeItem(b.resultKey);
      const current = Object.keys(result.revisions).every(
        (k) => !b.files[k].dirty && b.files[k].revision === result.revisions[k],
      );
      const before = b.world;
      const after = await b.refresh();
      const gained = after.completed.filter(
        (o) =>
          !before.completed.includes(o) &&
          (o === "workshop"
            ? Object.keys(result.revisions).length === tasks.length
            : result.results[o] === "pass"),
      );
      const earned = prize(result.awards ?? []);
      const fresh = current && result.state !== "stale";
      const built = sites(after, village).filter((site) => site.task && gained.includes(site.task));
      const effect = !fresh
        ? undefined
        : gained.includes(raid.id)
          ? "raid"
          : gained.includes("workshop")
            ? "build"
            : gained.length
              ? "task"
              : result.state === "fail"
                ? "fail"
                : undefined;
      if (effect && effect !== "fail") {
        const pending = pendingReward.current;
        const reward: Cue = {
          id: crypto.randomUUID(),
          kind: effect,
          coins: earned.coins + (pending?.coins ?? 0),
          objectives: [...(pending?.objectives ?? []), ...gained],
        };
        // Single checks keep the editor open. Show the construction on return.
        if (effect === "task") {
          pendingReward.current = reward;
          setWin({ ...earned, built });
          sound.effects.play("task");
          if (earned.coins) setTimeout(() => sound.effects.play("coin"), 260);
        } else {
          setCue(reward);
          pendingReward.current = null;
        }
      }
      if (effect === "build" || effect === "raid") {
        setSurface("closed");
        if (effect === "raid") setFinale(true);
        setNotice(
          effect === "build"
            ? "Workshop powered! The raid is open."
            : "Raid cleared! Sagar is awake and swimming",
        );
      }
      const powered = after.workshop === "powered";
      const headline = gained.includes(raid.id)
        ? "Raid cleared! Sagar wakes up and swims."
        : gained.includes("workshop")
          ? "Workshop powered! The raid is open."
          : result.state !== "pass"
            ? gained.length
              ? built.map((site) => site.label).join(" and ") + " built. One more fix to go below."
              : ""
            : !gained.length
              ? powered
                ? "Still passing. Workshop powered."
                : "Still passing."
              : powered
                ? ""
                : "Passed. " +
                  built.map((site) => site.label).join(" and ") +
                  " built. " +
                  (after.passed === after.total
                    ? "Check all to power the Workshop."
                    : after.passed + " of " + after.total + " tasks done.");
      const checks = Object.entries(result.results).map(([key, tag]) => ({
        task: key,
        revision: result.revisions[key],
        tag: String(tag),
      }));
      const firstMiss = checks.find((c) => c.tag !== "pass");
      setReport(fresh ? { task: b.active, source: b.files[b.active].source, check: checks } : undefined);
      setStatus(
        !fresh
          ? "Code changed. Check the current revision."
          : !checks.length
            ? "Check expired. Retry."
            : headline || (firstMiss ? messages[firstMiss.tag] : "Passed. Workshop powered."),
      );
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "Service unavailable. Retry.");
    } finally {
      setBusy("");
      controller.current = null;
    }
  }
  runner.current = execute;
  const next = tasks.find((t) => !w.completed.includes(t.id));
  const signed = b.signed,
    conflict = file.conflict;
  const files = raidLock ? tasks : [...tasks, raid];
  const needsAction = !!(b.notice || b.imports.length || conflict);
  const expanded = needsAction || output;
  const recovery = !!localStorage.getItem(b.resultKey);
  const account = (
    <Account
      compact
      signed={signed}
      local={local}
      configured={configured}
      ask={ask}
      beforeLogin={() => remember({ lab, task: b.active, check: lab ? wanted : undefined })}
      beforeExit={async () => !b.pending || (await b.flush())}
    />
  );
  const toggleReader = collapsed ? "Show chapter" : "Hide chapter";
  const title = task === raid ? "Bug raid" : lessonFor(b.locale).title;
  return (
    <main
      className={lab ? "in-lab" : crossing.ocean ? "at-sea" : ""}
      style={
        {
          backgroundImage: "url(" + (crossing.ocean ? art.lagoon : art.sky) + ")",
          "--travel": crossing.trip && crossing.trip.duration + "ms",
        } as CSSProperties
      }
    >
      {crossing.trip && <Crossing duration={crossing.trip.duration} />}
      <div className="sky" aria-hidden="true" style={{ animationDuration: `${skyPeriodMs}ms` }} />
      <WorldView
        ocean={crossing.ocean}
        onSea={crossing.setReady}
        sound={sound.effects}
        teach={() => setTeaching(true)}
        learned={w.teach === "ready" && starOwner === b.owner}
        village={village}
        moving={moving}
        place={place}
        cancel={() => setMoving(undefined)}
        lab={lab || teaching}
        focus={selectedSite?.id}
        session={b.owner}
        world={w}
        cue={cue}
        enabled={!lab && !panel && !teaching && !won && !crossing.trip}
        open={open}
      />
      <div className="top" inert={!!crossing.trip}>
        <GameTitle />
        <Balance village={village} world={w} cue={cue} sound={sound.effects} />
        <Tools sound={sound} show={setPanel} />
        {!lab && account}
      </div>
      {!lab && !crossing.ocean && (
        <div inert={!!crossing.trip}>
          <MapControls world={w} show={setPanel} />
        </div>
      )}
      {!lab && !moving && crossing.button}
      {teaching && (
        <Teaching
          ready={w.teach === "ready"}
          close={() => setTeaching(false)}
          workshop={() => {
            setTeaching(false);
            crossing.home();
            launch("workshop");
          }}
        />
      )}
      {!lab && notice && (
        <div className="toast" role="status">
          {notice}
        </div>
      )}
      {panel && (
        <Preview
          panel={panel}
          site={selectedSite}
          ocean={crossing.ocean}
          camp={village.camp}
          move={(id) => {
            setPanel(undefined);
            setMoving(id);
          }}
          world={w}
          locale={b.locale}
          choose={(locale) => b.choose(b.active, locale)}
          close={() => setPanel(undefined)}
          start={launch}
          replay={() => {
            setPanel(undefined);
            setWon(true);
          }}
        />
      )}
      {won && (
        <WinCard
          world={w}
          close={() => setWon(false)}
          next={
            starOwner === b.owner || crossing.ocean
              ? undefined
              : () => {
                  setWon(false);
                  crossing.travel();
                }
          }
        />
      )}
      {surface !== "map" && (
        <div
          className="bench"
          data-large={large}
          data-collapsed={collapsed}
          data-reading={reading}
          inert={!lab}
          aria-hidden={!lab}
          onKeyDown={(e) => {
            if (
              e.key === "Escape" &&
              !e.defaultPrevented &&
              !document.querySelector(".lab-progress:popover-open, .bench .popover") &&
              !(e.target instanceof Element && e.target.closest(".monaco-editor"))
            )
              closeLab();
          }}
        >
          <header className="labbar">
            <button
              className="lab-icon"
              ref={back}
              onClick={closeLab}
              disabled={!!busy && busy !== "run"}
              title="Back to Sagar"
              aria-label="Back to Sagar"
            >
              <ArrowLeft />
            </button>
            <span className="pace">Self-paced</span>
            <span className="crumb">
              Sagar <ChevronRight /> Agent Workshop <ChevronRight />
            </span>
            <span className="chapter-heading">
              <span>Chapter 1 · </span>
              {title}
            </span>
            <button className="switch-pane" onClick={() => setReading(!reading)}>
              {reading ? <CodeXml /> : <BookOpen />}
              {reading ? "Code" : "Read"}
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
              <strong>
                {w.passed} of {w.total} tasks complete
              </strong>
              <span>
                {w.xp} XP · {w.coins} coins
              </span>
            </div>
            {lab && account}
          </header>
          <div className="lab-split">
            {lab && (
              <Lesson
                locale={b.locale}
                task={task}
                files={files}
                completed={w.completed}
                busy={!!busy}
                select={(id) => {
                  select(id);
                  setReading(false);
                }}
              />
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
                <label className="filename">
                  <span className="file-symbol">J</span>
                  <strong>{task.file}</strong>
                  {file.dirty && <i />}
                  <ChevronDown size={17} />
                  <select
                    aria-label="Choose file"
                    value={task.id}
                    disabled={!!busy}
                    onChange={(e) => select(e.target.value)}
                  >
                    {files.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.file}
                      </option>
                    ))}
                  </select>
                </label>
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
                    if (confirm("Reset this file to starter code?")) b.edit(task.starter);
                  }}
                >
                  <RotateCcw />
                </button>
                <button
                  className="check-all"
                  disabled={!!busy}
                  onClick={() => execute(recovery ? "recover" : "all")}
                >
                  {recovery ? "Recover result" : "Check all tasks"}
                </button>
              </div>
              <div className="lab-tip">
                {diff
                  ? "Comparing your work with the starter code. Choose Edit to return."
                  : "Your work saves as you type. Press Check all tasks when ready, or check one task at a time."}
              </div>
              <div className="editor-row">
                <nav className="file-rail" aria-label="Task files">
                  {files.map((t) => (
                    <button
                      key={t.id}
                      title={t.file}
                      aria-label={"Open " + t.file}
                      aria-pressed={task === t}
                      disabled={!!busy}
                      onClick={() => select(t.id)}
                    >
                      <span className="file-symbol">{t === raid ? "R" : t.id[0].toUpperCase()}</span>
                      {b.files[t.id].dirty && <i />}
                    </button>
                  ))}
                </nav>
                <div className="code">
                  {plain ? (
                    <textarea
                      aria-label="Plain code"
                      spellCheck={false}
                      value={file.source}
                      onChange={(e) => b.edit(e.target.value)}
                    />
                  ) : (
                    <Code
                      task={task}
                      source={file.source}
                      edit={(s) => b.edit(s)}
                      diff={diff}
                      large={large}
                    />
                  )}
                </div>
              </div>
              {win && (
                <Celebration
                  win={win}
                  next={next?.id}
                  busy={!!busy}
                  see={closeLab}
                  go={() => {
                    if (next) select(next.id);
                    document.querySelector<HTMLElement>(".workspace")?.focus();
                  }}
                  power={() => execute("all")}
                  close={() => setWin(undefined)}
                />
              )}
              <footer className="output-bar">
                <button
                  aria-expanded={expanded}
                  aria-controls="lab-output"
                  disabled={needsAction}
                  onClick={() => setOutput(!output)}
                >
                  {expanded ? <ChevronDown /> : <ChevronUp />}
                  <SquareTerminal /> Output
                </button>
                <span>
                  {!signed ? "On device" : b.saving ? "Saving…" : b.pending ? "Pending" : "Saved"}
                </span>
                <button
                  disabled={!!busy && busy !== "run"}
                  onClick={() => (busy ? controller.current?.abort() : execute("run"))}
                >
                  {busy === "run" ? "Stop" : "▷ Run examples"}
                </button>
                {!recovery && (
                  <button disabled={!!busy} onClick={() => execute("check")}>
                    Check task →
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
                {b.imports.map((id) => (
                  <div key={id}>
                    Guest work · {id} <button onClick={() => b.importGuest(id, true)}>Import</button>
                    <button onClick={() => b.importGuest(id, false)}>Discard guest copy</button>
                  </div>
                ))}
                {conflict && (
                  <div>
                    Another revision exists.<pre>{conflict.source}</pre>
                    <button onClick={() => navigator.clipboard.writeText(file.source)}>
                      Copy local
                    </button>
                    <button onClick={() => b.resolve(true)}>Keep local</button>
                    <button onClick={() => b.resolve(false)}>Keep cloud</button>
                  </div>
                )}
                <pre role="status">{status}</pre>
                {wanted && !signed && (local || configured) && (
                  <button onClick={() => setAsk((n) => n + 1)}>Sign in and check</button>
                )}
                {report && (
                  <Results
                    report={report}
                    stale={report.source !== file.source}
                    messages={messages}
                    busy={!!busy}
                    open={select}
                  />
                )}
              </section>
            </article>
          </div>
        </div>
      )}
    </main>
  );
}
