"use client";
import { Castle, CodeXml, Map as MapIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { type CSSProperties, useEffect, useReducer, useState } from "react";
import { topicFor } from "../bittu/contract";
import BittuLesson from "../features/bittu/lesson";
import { art, type Landmark, skyPeriodMs } from "../features/game/assets.config";
import { useChapterTransition } from "../features/game/chapter-transition";
import { useCrossing } from "../features/game/crossing";
import { Balance, GameTitle, type Panel, Tools, useSound } from "../features/game/interface";
import {
  advance,
  codeProgress,
  designs,
  journey,
  type Progress,
  stages,
} from "../features/game/journey";
import { JourneyMap } from "../features/game/journey-map";
import { volumes } from "../features/game/library";
import {
  carryVillage,
  draftKey,
  emptyVillage,
  landmark,
  restoreVillage,
  saveVillage,
  swapPlots,
  updateBook,
  type Village,
} from "../features/game/village";
import WorldView, { type Cue } from "../features/game/world";
import { roundTask } from "../lab/catalog";
import { remember, takeResume } from "../lab/resume";
import { Notebook } from "../lab/session";
import { checkCode, passes, type Report } from "../runner/local";
import Account from "./account";
import CodingLab from "./coding-lab";

type Props = { chapter: number; local: boolean; configured: boolean };
type Destination = { screen: "code"; round: number } | { screen: "teach" | "build" | "practiceDone" };
export default function Workshop({ chapter, local, configured }: Props) {
  const router = useRouter();
  const { go, busy: traveling } = useChapterTransition();
  const sound = useSound();
  const crossing = useCrossing(sound.effects);
  const [, refresh] = useReducer((n) => n + 1, 0);
  const [notebook, setNotebook] = useState<Notebook>();
  const [village, setVillage] = useState(() => emptyVillage(chapter));
  const [panel, setPanel] = useState<Panel>();
  const [lab, setLab] = useState<number>();
  const [practiceRound, setPracticeRound] = useState(0);
  const [checked, setChecked] = useState<Report>();
  const [teaching, setTeaching] = useState(false);
  const [moving, setMoving] = useState<Landmark>();
  const [cue, setCue] = useState<Cue>();
  const [arrive, setArrive] = useState<Destination>();
  const [notice, setNotice] = useState("");
  const p = village.books[chapter];
  const { next, round: activeRound, action } = journey(p);
  const fullAccess = notebook?.fullAccess === true;
  const round = fullAccess ? practiceRound : activeRound;
  const nextPath = volumes[chapter + 1]?.path;
  const inLab = lab !== undefined;
  const topic = topicFor(chapter);
  const canTeach = (fullAccess || next === "teach") && checked?.task === roundTask(chapter, round).id;

  useEffect(() => {
    let live = true;
    const controller = new AbortController();
    const book = new Notebook(refresh);
    try {
      sessionStorage.setItem("sagar:book", String(chapter));
    } catch {
      /* Optional tab memory. */
    }
    async function load() {
      try {
        await book.load();
      } catch {
        book.offline();
      }
      if (!live) return;
      if (book.signed && takeResume()) carryVillage(book.owner);
      let saved = restoreVillage(book.owner, chapter, book.fullAccess);
      const progress = saved.books[chapter];
      const current = journey(progress);
      // An old save may have reached teaching without ever running the code.
      if (current.next === "teach") {
        const task = roundTask(chapter, current.round);
        let verified: Report | undefined;
        try {
          const source =
            book.files[task.id]?.source ?? localStorage.getItem(draftKey(book.owner, task.file));
          if (source && source !== task.starter) {
            const result = await checkCode(task, source, controller.signal);
            if (passes(task, source, result)) verified = result;
          }
        } catch {
          // A failed check can be retried from the coding lab.
        }
        if (!live) return;
        if (!verified) {
          saved = updateBook(saved, codeProgress(progress, current.round, false));
          saveVillage(book.owner, saved);
          setNotice("Run the examples in the coding lab to unlock teaching.");
        }
        setChecked(verified);
      }
      setVillage(saved);
      setNotebook(book);
    }
    void load();
    return () => {
      live = false;
      controller.abort();
      book.dispose();
    };
  }, [chapter]);
  useEffect(() => {
    sound.effects.ambient(crossing.ocean && !teaching && !sound.mute && !traveling);
    return () => sound.effects.ambient(false);
  }, [crossing.ocean, teaching, sound.effects, sound.mute, traveling]);
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(""), 2800);
    return () => clearTimeout(id);
  }, [notice]);
  useEffect(() => {
    if (!arrive || crossing.trip) return;
    if (arrive.screen === "code") setLab(arrive.round);
    if (arrive.screen === "teach") setTeaching(true);
    if (arrive.screen === "practiceDone") setNotice("Practice complete");
    if (arrive.screen === "build") {
      setCue({ id: crypto.randomUUID(), kind: "build", coins: 5, objectives: [landmark(chapter)] });
      setNotice(designs[p.design ?? 0] + " · " + stages[Math.floor(p.step / 2) - 1]);
    }
    setArrive(undefined);
  }, [arrive, crossing.trip, chapter, p]);

  if (!notebook)
    return (
      <main style={{ backgroundImage: "url(" + art.sky + ")" }}>
        <div className="boot">Finding Sagar…</div>
      </main>
    );
  const owner = notebook.owner;
  function save(v: Village) {
    setVillage(v);
    if (!saveVillage(owner, v, fullAccess)) setNotice("Storage unavailable. Keep this tab open.");
  }
  function commit(progress: Progress) {
    save(updateBook(village, progress));
  }
  function visit(destination: Destination) {
    if (destination.screen === "teach" && !canTeach) return;
    if (destination.screen === "code") {
      if (!fullAccess && destination.round > round) return;
      if (fullAccess && destination.round !== round) {
        setPracticeRound(destination.round);
        setChecked(undefined);
      }
    }
    setPanel(undefined);
    setCue(undefined);
    setTeaching(false);
    setLab(undefined);
    const ocean = destination.screen === "teach";
    crossing.visitSide(ocean);
    setArrive(destination);
  }
  function finishTeaching() {
    if (!canTeach) return;
    setChecked(undefined);
    if (fullAccess) return visit({ screen: "practiceDone" });
    commit(advance(p, "teach"));
    visit({ screen: "build" });
  }
  function start() {
    if (next === "pick") setPanel("gallery");
    else if (next === "code") visit({ screen: "code", round });
    else if (next === "teach") visit({ screen: "teach" });
    else setPanel("map");
  }
  function place(plot: number) {
    if (moving) save(swapPlots(village, moving, plot));
    setMoving(undefined);
  }
  function open(id: Landmark) {
    if (moving) return place(village.order.indexOf(id));
    const index = village.books.findIndex((_, i) => landmark(i) === id);
    if (index === chapter) return start();
    const path = volumes[index]?.path;
    if (path) router.push(path);
  }
  const busy = !!crossing.trip || !!arrive;
  const showWorld = !inLab && !teaching;
  return (
    <main
      className={inLab ? "in-lab" : crossing.ocean ? "at-sea" : ""}
      data-opening={arrive?.screen === "teach" || arrive?.screen === "code" ? "" : undefined}
      style={
        {
          backgroundImage: "url(" + (crossing.ocean ? art.lagoon : art.sky) + ")",
          "--travel": crossing.duration && crossing.duration + "ms",
        } as CSSProperties
      }
    >
      <div className="sky" aria-hidden="true" style={{ animationDuration: `${skyPeriodMs}ms` }} />
      {crossing.overlay}
      <WorldView
        ocean={crossing.ocean}
        onSea={crossing.setReady}
        onFrame={crossing.onFrame}
        sound={sound.effects}
        teach={() => (next === "teach" ? start() : setPanel("map"))}
        learned={next === "complete"}
        village={village}
        moving={moving}
        place={place}
        cancel={() => setMoving(undefined)}
        lab={!showWorld}
        session={owner}
        cue={cue}
        enabled={showWorld && !panel && !busy}
        open={open}
      />
      {showWorld && (
        <>
          <div className="top" inert={busy || !!moving}>
            <GameTitle />
            <Balance village={village} cue={cue} sound={sound.effects} />
            <Tools show={setPanel} />
            <Account
              compact
              signed={notebook.signed}
              local={local}
              configured={configured}
              beforeLogin={() => remember({ lab: false, task: "chapter" })}
              beforeExit={() => notebook.flush()}
            />
          </div>
          {!moving && (
            <div className="map-tools" inert={busy}>
              <div className="dock">
                <button
                  className="orb"
                  aria-label="Buildings"
                  title="Buildings"
                  onClick={() => setPanel("gallery")}
                >
                  <span>
                    <Castle />
                  </span>
                </button>
                {!crossing.ocean && next !== "teach" && (
                  <button
                    className="orb"
                    aria-label={next === "complete" ? "View chapter map" : action}
                    title={action}
                    onClick={start}
                  >
                    <span>{next === "complete" ? <MapIcon /> : <CodeXml />}</span>
                  </button>
                )}
                {crossing.button}
              </div>
            </div>
          )}
          {notice && (
            <div className="toast" role="status">
              {notice}
            </div>
          )}
        </>
      )}
      {panel && (
        <JourneyMap
          panel={panel}
          fullAccess={fullAccess}
          village={village}
          show={setPanel}
          sound={sound}
          locale={notebook.locale}
          language={(locale) => notebook.choose(notebook.active, locale)}
          close={() => setPanel(undefined)}
          start={start}
          select={(design) => {
            commit({ ...p, design });
            setPanel(undefined);
            if (p.design === null) visit({ screen: "code", round });
          }}
          move={() => {
            setPanel(undefined);
            setMoving(landmark(chapter));
          }}
          review={(i) => visit({ screen: "code", round: i })}
          nextBook={nextPath ? () => router.push(nextPath) : undefined}
          back={() => {
            setPanel(undefined);
            go("/");
          }}
          ocean={crossing.ocean}
        />
      )}
      {inLab && (
        <CodingLab
          notebook={notebook}
          chapter={chapter}
          round={lab}
          review={!fullAccess && (lab !== round || next === "complete")}
          checked={lab === round ? checked : undefined}
          onCheck={(result) => {
            if (lab !== round || (!fullAccess && next === "complete")) return;
            const valid = result && passes(roundTask(chapter, lab), result.source, result);
            setChecked(valid ? result : undefined);
            if (fullAccess) return;
            const updated = codeProgress(p, lab, !!valid);
            if (updated !== p) commit(updated);
          }}
          close={() => setLab(undefined)}
          proceed={() => {
            if (lab === round) visit({ screen: "teach" });
          }}
        />
      )}
      {teaching &&
        canTeach &&
        checked &&
        (topic ? (
          <BittuLesson
            topic={topic}
            practice={fullAccess}
            owner={owner}
            source={checked.source}
            chapter={chapter}
            round={round}
            close={() => setTeaching(false)}
            lab={() => visit({ screen: "code", round })}
            finish={finishTeaching}
          />
        ) : (
          <CodingLab
            notebook={notebook}
            chapter={chapter}
            review={false}
            checked={checked}
            round={round}
            close={() => setTeaching(false)}
            proceed={() => visit({ screen: "code", round })}
            finishTeaching={finishTeaching}
          />
        ))}
    </main>
  );
}
