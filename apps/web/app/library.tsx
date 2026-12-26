"use client";

import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  List,
  LockKeyhole,
  Mic,
  Turtle,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { type CSSProperties, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { art } from "../features/game/assets.config";
import { useChapterTransition } from "../features/game/chapter-transition";
import { totalSteps } from "../features/game/journey";
import { chapterNumber, slotFor, volumes } from "../features/game/library";
import { carryVillage, emptyVillage, restoreVillage } from "../features/game/village";
import { remember, takeResume } from "../lab/resume";
import { api } from "../lab/session";
import Account from "./account";
import "./library.css";

type Panel = "chapters" | "help" | "preview";

function LibraryDialog({
  panel,
  current,
  select,
  close,
}: {
  panel: Panel;
  current: number;
  select: (i: number) => void;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    el?.showModal();
    return () => el?.close();
  }, []);
  const chapter = volumes[current];
  return (
    <dialog
      ref={ref}
      className="library-dialog"
      aria-labelledby="library-heading"
      onCancel={close}
      onPointerDown={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="sheet">
        <button className="library-close" aria-label="Close" onClick={close}>
          <X />
        </button>
        <h2 id="library-heading">
          {panel === "help" ? "How it works" : panel === "chapters" ? "Chapters" : chapter.title}
        </h2>
        {panel === "chapters" ? (
          volumes.map((v, i) => (
            <button
              className="library-entry"
              key={v.cover}
              aria-current={current === i ? "true" : undefined}
              onClick={() => select(i)}
            >
              <span style={{ backgroundColor: v.cloth }}>{chapterNumber(i)}</span>
              {v.title}
              {v.path ? <ArrowRight aria-label="Available" /> : <LockKeyhole aria-label="Coming soon" />}
            </button>
          ))
        ) : panel === "preview" ? (
          <>
            <p>{chapter.description}</p>
            <p>
              Coming soon. Try {volumes[0].title} or {volumes[1].title} today.
            </p>
            <button className="read-volume" onClick={() => select(0)}>
              Go to chapter 1 <ArrowRight />
            </button>
          </>
        ) : (
          <>
            <p>
              <BookOpen /> <b>Choose a chapter</b>
              <br />
              Open either available book and choose a building for Sagar’s shell.
            </p>
            <p>
              <Turtle /> <b>Write code</b>
              <br />
              Each chapter has three rounds. Start each one in the coding lab.
            </p>
            <p>
              <Mic /> <b>Teach Bittu</b>
              <br />
              Explain your code aloud in any language. Each recording you confirm adds a stage to your
              building.
            </p>
            <button className="read-volume" onClick={() => select(0)}>
              Show chapter 1 <ArrowRight />
            </button>
          </>
        )}
      </div>
    </dialog>
  );
}

function Binding({ index, active, complete }: { index: number; active: boolean; complete: boolean }) {
  const volume = volumes[index];
  const illustration = {
    backgroundPosition: `${(volume.cover % 3) * 50}% ${Math.floor(volume.cover / 3) * 50}%`,
  };
  return (
    <>
      <span className="book-spine" aria-hidden="true">
        <span>{complete ? <Check /> : chapterNumber(index)}</span>
        <b>{volume.title}</b>
        <i style={illustration} />
      </span>
      <span className="book-cover" aria-hidden="true">
        <span className="volume-number">Chapter {chapterNumber(index)}</span>
        <b>{volume.title}</b>
        <i style={illustration} />
        <span className="cover-ornament">{active && complete ? "Completed" : "✦"}</span>
      </span>
    </>
  );
}

export default function Library({ local, configured }: { local: boolean; configured: boolean }) {
  const router = useRouter();
  const [current, setCurrent] = useState(0);
  const [ready, setReady] = useState(false);
  const [signed, setSigned] = useState(false);
  const [books, setBooks] = useState(() => emptyVillage().books);
  const progress = books[current];
  const { busy: traveling, go, reveal } = useChapterTransition();
  const [panel, setPanel] = useState<Panel>();
  const shelf = useRef<HTMLElement>(null);
  const drag = useRef<{ id: number; start: number; moved: boolean } | null>(null);
  const selected = volumes[current];
  const label =
    progress.step === totalSteps
      ? "View building"
      : progress.design !== null
        ? "Continue learning"
        : "Start chapter";

  useEffect(() => {
    try {
      const last = Number(sessionStorage.getItem("sagar:book"));
      if (volumes[last]?.path) setCurrent(last);
    } catch {
      /* Private browsing. */
    }
    setReady(true);
    let live = true;
    for (const v of volumes) if (v.path) router.prefetch(v.path);
    api("bootstrap")
      .then(({ owner }) => {
        if (!live) return;
        setSigned(!!owner);
        if (owner && takeResume()) carryVillage(owner);
        setBooks(restoreVillage(owner ?? "guest").books);
      })
      .catch(() => {
        setBooks(restoreVillage("guest").books);
      });
    return () => {
      live = false;
    };
  }, [router]);

  const step = useCallback(
    (delta: number) => setCurrent((i) => (i + delta + volumes.length) % volumes.length),
    [],
  );

  useEffect(() => {
    if (!reveal) return;
    const covers = new Image();
    covers.src = art.covers;
    let live = true;
    const show = () => {
      if (live) reveal();
    };
    void covers.decode().then(show, show);
    return () => {
      live = false;
    };
  }, [reveal]);

  const openBook = useCallback(() => {
    if (traveling) return;
    if (!selected.path) return setPanel("preview");
    go(selected.path);
  }, [traveling, go, selected.path]);

  useEffect(() => {
    const row = shelf.current;
    if (!row || panel || traveling) return;
    let last = -Infinity;
    let tick = 0;
    let distance = 0;
    const wheel = (e: WheelEvent) => {
      if (e.ctrlKey) return;
      e.preventDefault();
      const now = performance.now();
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (now - tick > 200 || Math.sign(distance) !== Math.sign(delta)) distance = 0;
      tick = now;
      distance += delta * (e.deltaMode ? 24 : 1);
      if (now - last >= 320 && Math.abs(distance) >= 42) {
        step(Math.sign(distance));
        distance = 0;
        last = now;
      }
    };
    row.addEventListener("wheel", wheel, { passive: false });
    return () => row.removeEventListener("wheel", wheel);
  }, [traveling, panel, step]);

  useEffect(() => {
    if (panel || traveling) return;
    const key = (e: KeyboardEvent) => {
      if (e.altKey || e.metaKey || e.ctrlKey) return;
      if (e.target instanceof Element && e.target.closest(".account")) return;
      if (e.key === "ArrowLeft") step(-1);
      else if (e.key === "ArrowRight") step(1);
      else if (e.key === "Home") setCurrent(0);
      else if (e.key === "End") setCurrent(volumes.length - 1);
      else if (e.key === "Enter" && e.target === document.body) openBook();
      else return;
      e.preventDefault();
      if (shelf.current?.contains(document.activeElement)) {
        requestAnimationFrame(() =>
          shelf.current
            ?.querySelector<HTMLButtonElement>('[aria-current="true"]')
            ?.focus({ preventScroll: true }),
        );
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [panel, traveling, openBook, step]);

  return (
    <main
      className="library"
      inert={!ready}
      style={{ "--atlas": `url(${art.covers})` } as CSSProperties}
    >
      <div className="library-letters" aria-hidden="true">
        <div lang="hi">
          <span>क</span>
          <span>ख</span>
          <span>ग</span>
        </div>
        <div lang="en">
          <span>x</span>
          <span>y</span>
          <span>z</span>
        </div>
      </div>
      <div className="library-utilities">
        <button onClick={() => setPanel("chapters")} aria-haspopup="dialog">
          <List /> Chapters
        </button>
        <button
          className="library-help"
          onClick={() => setPanel("help")}
          aria-haspopup="dialog"
          aria-label="How it works"
        >
          <CircleHelp /> <span>How it works</span>
        </button>
        <Account
          local={local}
          configured={configured}
          signed={signed}
          beforeLogin={() => remember({ lab: false, task: "shelf" })}
        />
      </div>
      <header className="library-title">
        <div className="library-emblem" aria-hidden="true">
          <Turtle />
        </div>
        <h1>
          Tales <em>of</em> Sagar
        </h1>
      </header>
      <section
        className="book-row"
        ref={shelf}
        aria-label="Chapter shelf"
        onPointerDown={(e) => {
          if (traveling || e.button !== 0 || !e.isPrimary) return;
          drag.current = { id: e.pointerId, start: e.clientX, moved: false };
          (e.target as HTMLElement).setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d || d.id !== e.pointerId || !e.buttons) return;
          const dx = e.clientX - d.start;
          if (Math.abs(dx) < Math.min(innerWidth * 0.14, 74)) return;
          d.moved = true;
          d.start = e.clientX;
          step(dx < 0 ? 1 : -1);
        }}
        onPointerUp={() => {
          if (drag.current) drag.current.id = -1;
        }}
        onPointerCancel={() => {
          drag.current = null;
        }}
      >
        <div className="books">
          {volumes.map((volume, index) => {
            const offset = slotFor(index, current);
            const active = offset === 0;
            const complete = books[index].step === totalSteps;
            return (
              <button
                key={volume.cover}
                tabIndex={active ? 0 : -1}
                className="volume"
                aria-current={active ? "true" : undefined}
                aria-label={`Chapter ${index + 1}, ${volume.title}${volume.path ? (complete ? ", completed" : "") : ", coming soon"}`}
                data-complete={complete}
                data-edge={Math.abs(offset) === Math.floor(volumes.length / 2)}
                style={
                  {
                    "--slot": offset,
                    "--side": Math.sign(offset),
                    "--cloth": volume.cloth,
                    "--trim": (index * 7) % 5,
                  } as CSSProperties
                }
                onClick={(e) => {
                  if (e.detail && drag.current?.moved) return;
                  if (active) openBook();
                  else setCurrent(index);
                }}
              >
                <Binding index={index} active={active} complete={complete} />
              </button>
            );
          })}
        </div>
      </section>
      <section className="library-footer" aria-label="Selected chapter">
        <div className="volume-controls">
          <button aria-label="Previous chapter" onClick={() => step(-1)}>
            <ChevronLeft />
          </button>
          <div key={current} className="chapter-caption" aria-live="polite" aria-atomic="true">
            <span>
              Chapter {chapterNumber(current)} <i>/</i> {volumes.length.toString().padStart(2, "0")}
            </span>
            <h2>{selected.title}</h2>
          </div>
          <button aria-label="Next chapter" onClick={() => step(1)}>
            <ChevronRight />
          </button>
        </div>
        <p>{selected.description}</p>
        {selected.path ? (
          <button className="read-volume" onClick={openBook}>
            {label}
            <ArrowRight />
          </button>
        ) : (
          <button className="read-volume preview-volume" onClick={() => setPanel("preview")}>
            <LockKeyhole /> Coming soon
          </button>
        )}
      </section>
      {panel && (
        <LibraryDialog
          panel={panel}
          current={current}
          select={(i) => {
            setCurrent(i);
            setPanel(undefined);
          }}
          close={() => setPanel(undefined)}
        />
      )}
    </main>
  );
}
