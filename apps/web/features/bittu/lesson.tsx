"use client";
import { ArrowLeft, CaseSensitive, ChevronRight, CodeXml, MessageSquare } from "lucide-react";
import dynamic from "next/dynamic";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { labCues, type TopicId, type View } from "../../bittu/contract";
import { isLanguage, type Preference } from "../../bittu/languages";
import { Teaching } from "../game/teaching";
import { draftFile, draftKey } from "../game/village";
import "./lesson.css";

const StudentCode = dynamic(() => import("./student-code"), { ssr: false });
export type Session = {
  view: View;
  busy: boolean;
  preference: Preference;
  selectLanguage: (value: Preference) => void;
  error: string;
  send: (audio: Blob) => Promise<boolean>;
  retry: () => void;
};

type Props = {
  owner: string;
  topic: TopicId;
  chapter: number;
  round: number;
  close: () => void;
  lab: () => void;
  finish: () => void;
};
export default function Lesson({ owner, topic, chapter, round, close, lab, finish }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const request = useRef<AbortController | null>(null);
  const languageKey = `bittu-language:${owner}`;
  const [preference, setPreference] = useState<Preference>(() => {
    try {
      const saved = localStorage.getItem(languageKey);
      return isLanguage(saved) ? saved : "auto";
    } catch {
      return "auto";
    }
  });
  const [view, setView] = useState<View>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [reading, setReading] = useState(true);
  const [large, setLarge] = useState(false);
  const [context] = useState(() => {
    try {
      return labCues(localStorage.getItem(draftKey(owner, draftFile(chapter, round))) ?? "");
    } catch {
      return [];
    }
  });

  async function update(audio?: Blob, retry: string | null = null, language = preference) {
    if (request.current) return false;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError("");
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
        setError(data.error ?? "Please try again.");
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
        setError("Connection interrupted. Reopen the lesson to check the latest turn.");
      return false;
    } finally {
      if (request.current === controller) {
        request.current = null;
        setBusy(false);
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
              {reading ? <CodeXml /> : <MessageSquare />}
              {reading ? "Code" : "Chat"}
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
              chapter={chapter}
              round={round}
              title={view.problem}
              session={{
                view,
                busy,
                preference,
                selectLanguage: (value) => void update(undefined, null, value),
                error,
                send: (audio) => update(audio),
                retry: () => void update(undefined, view.id),
              }}
              finish={() => {
                if (view.status === "passed") finish();
              }}
            />
            <StudentCode key={view.revision} view={view} large={large} lab={lab} />
          </div>
        ) : (
          <div className="awaiting-code" role="status">
            {error || "Opening your teaching session…"}
            {error && (
              <button onClick={() => void update()} disabled={busy}>
                Reload lesson
              </button>
            )}
          </div>
        )}
      </div>
    </dialog>
  );
}
