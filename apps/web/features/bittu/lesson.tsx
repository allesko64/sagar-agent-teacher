"use client";
import { ArrowLeft, CaseSensitive, ChevronRight, CodeXml, FileText, MessageSquare } from "lucide-react";
import dynamic from "next/dynamic";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { labCues, type TopicId, type Transcript, type View } from "../../bittu/contract";
import { isResponseMode, type Preference } from "../../bittu/languages";
import { Teaching } from "../game/teaching";
import "./lesson.css";

const StudentCode = dynamic(() => import("./student-code"), { ssr: false });
type LessonError = { message: string; transcript?: Transcript };
export type Session = {
  view: View;
  pending?: "audio" | "lesson";
  preference: Preference;
  selectLanguage: (value: Preference) => void;
  error?: LessonError;
  clearError: () => void;
  send: (audio: Blob) => Promise<boolean>;
  retry: () => void;
  openReview: () => void;
};

type Props = {
  practice?: boolean;
  owner: string;
  source: string;
  topic: TopicId;
  chapter: number;
  round: number;
  close: () => void;
  lab: () => void;
  finish: () => void;
};
export default function Lesson({
  owner,
  source,
  topic,
  chapter,
  round,
  close,
  lab,
  finish,
  practice,
}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const request = useRef<AbortController | null>(null);
  const languageKey = `bittu-language:${owner}`;
  const [preference, setPreference] = useState<Preference>(() => {
    try {
      const saved = localStorage.getItem(languageKey);
      return isResponseMode(saved) ? saved : "auto";
    } catch {
      return "auto";
    }
  });
  const [view, setView] = useState<View>();
  const [pending, setPending] = useState<Session["pending"]>();
  const [error, setError] = useState<LessonError>();
  const [reading, setReading] = useState(true);
  const [reviewId, setReviewId] = useState<string>();
  const reviewing = !!view?.score && view.id === reviewId;
  function openReview() {
    setReviewId(view?.id);
    setReading(false);
  }
  const [large, setLarge] = useState(false);
  const [context] = useState(() => labCues(source));

  async function update(audio?: Blob, retry: string | null = null, language = preference) {
    if (request.current) return false;
    const controller = new AbortController();
    request.current = controller;
    setPending(audio ? "audio" : "lesson");
    setError(undefined);
    try {
      const headers = new Headers({ "x-bittu": "1", "x-bittu-language": language });
      if (audio && view) {
        headers.set("x-attempt", view.id);
        headers.set("x-revision", String(view.revision));
        headers.set("content-type", audio.type);
      } else headers.set("content-type", "application/json");
      const response = await fetch("/api/bittu", {
        method: "POST",
        headers,
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(60000)]),
        body: audio ?? JSON.stringify({ topic, round, context, retry }),
      });
      const data = await response.json();
      if (controller.signal.aborted) return false;
      if (!response.ok) {
        setError({ message: data.error ?? "Please try again.", transcript: data.transcript });
        if ([401, 409].includes(response.status)) setView(undefined);
        return false;
      }
      if (language !== preference) {
        setPreference(language);
        try {
          localStorage.setItem(languageKey, language);
        } catch {
          // Private browsing can disable persistence.
        }
      }
      setView(data);
      return true;
    } catch {
      if (!controller.signal.aborted)
        setError({ message: "Connection interrupted. Reopen the lesson to check the latest turn." });
      return false;
    } finally {
      if (request.current === controller) {
        request.current = null;
        setPending(undefined);
      }
    }
  }
  const openLesson = useEffectEvent(() => void update());
  useEffect(() => {
    const el = dialog.current;
    el?.showModal();
    const timer = setTimeout(() => openLesson(), 0);
    return () => {
      clearTimeout(timer);
      request.current?.abort();
      request.current = null;
      el?.close();
    };
  }, []);
  return (
    <dialog ref={dialog} className="teaching assessed" aria-label="Teach Bittu" onCancel={close}>
      <div className="bench" data-large={large} data-reading={reading}>
        <header className="labbar">
          <button className="lab-icon" aria-label="Back to ocean" onClick={close}>
            <ArrowLeft />
          </button>
          <span className="pace">Round {round + 1} of 3</span>
          <span className="crumb">
            Sagar <ChevronRight /> Coding lab <ChevronRight />
          </span>
          <span className="chapter-heading">Teach Bittu</span>
          {view && (
            <button className="switch-pane" onClick={() => setReading(!reading)}>
              {!reading ? <MessageSquare /> : reviewing ? <FileText /> : <CodeXml />}
              {!reading ? "Chat" : reviewing ? "Review" : "Code"}
            </button>
          )}
          <button
            className="lab-icon"
            aria-label="Large text"
            aria-pressed={large}
            onClick={() => setLarge(!large)}
          >
            <CaseSensitive />
          </button>
        </header>
        {view ? (
          <div className="lab-split">
            <Teaching
              key={view.id}
              practice={practice}
              chapter={chapter}
              round={round}
              title={view.problem}
              session={{
                view,
                pending,
                preference,
                selectLanguage: (value) => void update(undefined, null, value),
                error,
                clearError: () => setError(undefined),
                send: (audio) => update(audio),
                retry: () => void update(undefined, view.id),
                openReview,
              }}
              finish={() => {
                if (view.status === "passed") finish();
              }}
            />
            <StudentCode
              key={`${view.id}-${view.revision}`}
              view={view}
              large={large}
              lab={lab}
              reviewing={reviewing}
              openReview={openReview}
              showCode={() => setReviewId(undefined)}
            />
          </div>
        ) : (
          <div className="awaiting-code" role="status">
            {error?.message || "Opening your teaching session…"}
            {error && (
              <button onClick={() => void update()} disabled={!!pending}>
                Reload lesson
              </button>
            )}
          </div>
        )}
      </div>
    </dialog>
  );
}
