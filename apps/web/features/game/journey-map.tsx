import {
  ArrowLeftRight,
  ArrowRight,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  CodeXml,
  Hammer,
  LockKeyhole,
  Map as MapIcon,
  Mic,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import { topicFor } from "../../bittu/contract";
import { art } from "./assets.config";
import type { Panel, useSound } from "./interface";
import { designs, journey, stages, totalSteps } from "./journey";
import { chapterNumber, volumes } from "./library";
import type { Village } from "./village";

function Structure({ design, phase }: { design: number; phase: number }) {
  return (
    <span
      className="structure"
      aria-hidden="true"
      style={{
        backgroundImage: `url(${art.buildings})`,
        backgroundPosition: `${(phase - 1) * 50}% ${(design * 100) / (designs.length - 1)}%`,
      }}
    />
  );
}

function Gallery({ current, select }: { current: number | null; select: (i: number) => void }) {
  const [design, setDesign] = useState(current ?? 0);
  const cycle = (delta: number) => setDesign((i) => (i + delta + designs.length) % designs.length);
  return (
    <>
      <div className="design-names">
        <button className="round" aria-label="Previous building" onClick={() => cycle(-1)}>
          <ChevronLeft />
        </button>
        <strong aria-live="polite">{designs[design]}</strong>
        <button className="round" aria-label="Next building" onClick={() => cycle(1)}>
          <ChevronRight />
        </button>
      </div>
      <div className="design-preview" key={design}>
        {stages.map((s, i) => (
          <div key={s}>
            <Structure design={design} phase={i + 1} />
            <span>{s}</span>
          </div>
        ))}
      </div>
      <fieldset className="blueprints" aria-label="Building designs">
        {designs.map((name, i) => (
          <button
            key={name}
            title={name}
            aria-label={name}
            aria-pressed={i === design}
            onClick={() => setDesign(i)}
          >
            <Structure design={i} phase={3} />
          </button>
        ))}
      </fieldset>
      <p className="design-note">Use any design in any chapter. Changing it keeps your progress.</p>
      <button className="gold" onClick={() => select(design)}>
        {current === null ? "Choose " + designs[design] : "Use " + designs[design]} <ArrowRight />
      </button>
    </>
  );
}

function Route({ village, review }: { village: Village; review: (round: number) => void }) {
  const p = village.books[village.active];
  return (
    <ol className="stage-road">
      {stages.map((title, i) => {
        const done = p.step >= 2 * i + 2;
        const current = journey(p).round === i && !done;
        return (
          <li
            key={title}
            data-state={done ? "done" : current ? "active" : "pending"}
            aria-current={current ? "step" : undefined}
          >
            <div className="stage-art">
              {p.design === null ? <Hammer /> : <Structure design={p.design} phase={i + 1} />}
            </div>
            <div>
              <strong>
                {i + 1}. {title}
              </strong>
              <div className="round-steps">
                {["Code", "Teach Bittu"].map((name, j) => {
                  const at = i * 2 + j;
                  const Icon = at < p.step ? Check : j === 0 ? CodeXml : Mic;
                  return (
                    <span
                      key={name}
                      data-progress={
                        at < p.step ? "done" : at === p.step && p.design !== null ? "next" : "waiting"
                      }
                    >
                      <Icon />
                      {name}
                      <span className="sr">
                        {at < p.step ? " complete" : at === p.step ? " next" : " locked"}
                      </span>
                    </span>
                  );
                })}
              </div>
            </div>
            {done ? (
              <button
                className="review-round"
                title="Review code"
                aria-label={`Review round ${i + 1}`}
                onClick={() => review(i)}
              >
                <BookOpen />
              </button>
            ) : current ? (
              <span className="now">Now</span>
            ) : (
              <LockKeyhole />
            )}
          </li>
        );
      })}
    </ol>
  );
}

export function JourneyMap({
  panel,
  fullAccess,
  village,
  show,
  sound,
  locale,
  language,
  close,
  start,
  select,
  move,
  review,
  back,
  nextBook,
  ocean,
}: {
  panel: Panel;
  fullAccess: boolean;
  village: Village;
  show: (p: Panel) => void;
  sound: ReturnType<typeof useSound>;
  locale: string;
  language: (value: string) => void;
  close: () => void;
  start: () => void;
  select: (i: number) => void;
  move: () => void;
  review: (round: number) => void;
  back: () => void;
  nextBook?: () => void;
  ocean: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const book = volumes[village.active];
  const assessed = topicFor(village.active);
  const p = village.books[village.active];
  const { action, phase } = journey(p);
  const complete = p.step === totalSteps;
  const title = {
    gallery: p.design === null ? "Choose a building" : "Change building",
    map: book.title,
    settings: "Settings",
    guide: "How to play",
  }[panel];
  useLayoutEffect(() => {
    const el = dialog.current;
    el?.showModal();
    return () => el?.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      className={"chapter-modal " + panel}
      onCancel={close}
      aria-labelledby="map-title"
      onPointerDown={(e) => {
        if (e.target === dialog.current) close();
      }}
    >
      <div className="sheet" key={panel}>
        <button className="round close" aria-label="Close" onClick={close}>
          <X />
        </button>
        <div className="chapter-kicker">
          Chapter {chapterNumber(village.active)} ·{" "}
          {panel === "map" ? `${phase} of 3 stages` : book.title}
        </div>
        <h2 id="map-title">{title}</h2>
        {panel === "gallery" ? (
          <Gallery current={p.design} select={select} />
        ) : panel === "settings" ? (
          <>
            <div className="chapter-options">
              <button onClick={() => show("map")}>
                <MapIcon />
                Chapter map
              </button>
              <button onClick={sound.toggle}>
                {sound.mute ? <VolumeX /> : <Volume2 />}Sound <b>{sound.mute ? "Off" : "On"}</b>
              </button>
              {village.active === 0 && (
                <label>
                  <BookOpen />
                  Lesson language
                  <select value={locale} onChange={(e) => language(e.target.value)}>
                    <option value="en">English</option>
                    <option value="hi">हिन्दी</option>
                  </select>
                </label>
              )}
              <button onClick={() => show("gallery")}>
                <Hammer />
                {p.design === null ? "Choose a building" : "Change building"}
                <b>{p.design === null ? "" : designs[p.design]}</b>
              </button>
              {p.design !== null && !ocean && (
                <button onClick={move}>
                  <ArrowLeftRight />
                  Move building
                </button>
              )}
              <button onClick={back}>
                <BookOpen />
                Back to chapters
              </button>
            </div>
            <p className="design-note">
              Building progress stays in this browser. Recordings are cleared when you leave the voice
              screen.
            </p>
          </>
        ) : (
          <>
            {panel === "guide" ? (
              <div className="chapter-guide">
                <p>
                  <Hammer />
                  <span>
                    <strong>Choose a building</strong>Pick any of the nine designs for this chapter.
                  </span>
                </p>
                <p>
                  <CodeXml />
                  <span>
                    <strong>Code with Sagar</strong>Write a solution and pass all the examples to unlock
                    teaching.
                  </span>
                </p>
                <p>
                  <Mic />
                  <span>
                    <strong>Teach Bittu</strong>
                    {assessed
                      ? "Explain the concept, then help Bittu debug his code in two to four questions."
                      : "Explain your code aloud in any language. Listen back or retry, then send your recording."}
                  </span>
                </p>
                <p>
                  <Check />
                  <span>
                    <strong>Finish three rounds</strong>Each pair adds a stage and earns 10 XP and 5
                    coins. The finished building stays on Sagar’s shell.
                  </span>
                </p>
              </div>
            ) : (
              <>
                <button className="change-design" onClick={() => show("gallery")}>
                  <Hammer />
                  {p.design === null ? "Choose your design" : designs[p.design]}
                  <ChevronRight />
                </button>
                <Route village={village} review={review} />
              </>
            )}
            <p className="design-note">
              {fullAccess
                ? "All rounds are open. Select a book icon to practice coding and teach Bittu."
                : complete
                  ? "Chapter complete · Your building is ready."
                  : p.step % 2 === 0
                    ? "Pass the coding examples, then teach Bittu to unlock the next exercise."
                    : assessed
                      ? "Pass Bittu’s teaching test to build the next stage."
                      : "Send Bittu your explanation to build the next stage."}
            </p>
            <button className="gold" onClick={complete ? (nextBook ?? back) : start}>
              {complete ? (nextBook ? "Next chapter" : "Back to chapters") : action}
              <ArrowRight />
            </button>
          </>
        )}
      </div>
    </dialog>
  );
}
