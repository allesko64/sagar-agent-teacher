import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  ChevronRight,
  Globe2,
  LockKeyhole,
  Mic,
  Pause,
  Play,
  RotateCcw,
  Square,
  Trash2,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { art } from "./assets.config";
import { buildActions } from "./journey";
import { useRecording } from "./use-recording";

const meterBars = Array.from({ length: 31 }, (_, i) => i - 15);

function clock(value: number) {
  const n = Math.floor(value);
  return [Math.floor(n / 60), n % 60].map((part) => String(part).padStart(2, "0")).join(":");
}

function Meter({ stream, started }: { stream: MediaStream; started: number }) {
  const bars = useRef<HTMLDivElement>(null);
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => setSeconds((performance.now() - started) / 1000), 250);
    return () => clearInterval(timer);
  }, [started]);
  useEffect(() => {
    const nodes = bars.current?.querySelectorAll("i");
    if (!nodes || !window.AudioContext || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const context = new AudioContext();
    const analyser = context.createAnalyser();
    analyser.fftSize = 512;
    // The meter has no speaker connection, so the microphone never feeds back.
    context.createMediaStreamSource(stream).connect(analyser);
    const data = new Uint8Array(analyser.frequencyBinCount);
    const timer = window.setInterval(() => {
      analyser.getByteFrequencyData(data);
      nodes.forEach((bar, i) => {
        const level = data[Math.abs(meterBars[i]) * 2 + 1] / 255;
        bar.style.height = 4 + level ** 2 * 32 + "px";
      });
    }, 60);
    return () => {
      clearInterval(timer);
      void context.close();
    };
  }, [stream]);
  return (
    <>
      <div className="voice-meter" ref={bars} aria-hidden="true">
        {meterBars.map((frequency) => (
          <i key={frequency} />
        ))}
      </div>
      <span className="voice-time">{clock(seconds)}</span>
    </>
  );
}

function Playback({
  take,
  discard,
  retry,
}: {
  take: { url: string; seconds: number };
  discard: () => void;
  retry: () => void;
}) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [failed, setFailed] = useState(false);
  async function toggle() {
    const player = audio.current;
    if (!player) return;
    if (!player.paused) return player.pause();
    try {
      await player.play();
    } catch {
      setFailed(true);
    }
  }
  useEffect(() => {
    const player = audio.current;
    const hide = () => {
      if (document.hidden) player?.pause();
    };
    document.addEventListener("visibilitychange", hide);
    return () => {
      player?.pause();
      document.removeEventListener("visibilitychange", hide);
    };
  }, []);
  const label = playing ? "Pause recording" : "Play recording";
  return (
    <>
      {/* biome-ignore lint/a11y/useMediaCaption: Private microphone playback has no transcript. */}
      <audio
        ref={audio}
        src={take.url}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onTimeUpdate={(e) => setElapsed(e.currentTarget.currentTime)}
        onError={() => setFailed(true)}
      />
      <button className="voice-main" onClick={toggle} aria-label={label} title={label} disabled={failed}>
        {playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
      </button>
      <h2 role="status">
        {failed ? "Can’t play this take" : playing ? "Playing back" : "Your recording"}
      </h2>
      <div className="voice-progress">
        <span className="voice-time">{clock(elapsed)}</span>
        <progress value={elapsed} max={take.seconds} aria-label="Playback progress" />
        <span className="voice-time">{clock(Math.max(1, Math.round(take.seconds)))}</span>
      </div>
      <div className="voice-actions">
        <button onClick={retry}>
          <RotateCcw />
          Record again
        </button>
        <button onClick={discard} aria-label="Delete recording" title="Delete recording">
          <Trash2 />
        </button>
      </div>
    </>
  );
}

function Recorder({ finish, round }: { finish: () => void; round: number }) {
  const { state, record, stop, discard } = useRecording();
  const live = state.phase === "recording";
  const waiting = state.phase === "requesting" || state.phase === "finishing";
  const error = state.phase === "idle" && state.error;
  return (
    <section className="voice-recorder" aria-label="Voice practice" data-phase={state.phase}>
      <div className="voice-center">
        {state.phase === "review" ? (
          <>
            <Playback take={state.take} retry={record} discard={discard} />
            <button className="gold confirm-take" onClick={finish}>
              {buildActions[round]}
            </button>
          </>
        ) : (
          <>
            <button
              className="voice-main"
              disabled={waiting}
              aria-label={live ? "Stop recording" : "Start recording"}
              onClick={live ? stop : record}
            >
              {live ? <Square fill="currentColor" /> : <Mic />}
            </button>
            <h2 role="status">
              {live
                ? "Recording"
                : state.phase === "requesting"
                  ? "Allow microphone access"
                  : state.phase === "finishing"
                    ? "Finishing…"
                    : error
                      ? "Tap to retry"
                      : "Tap to speak"}
            </h2>
            {live ? (
              <Meter stream={state.stream} started={state.started} />
            ) : (
              <p>{error || (waiting ? " " : "Explain it in your own words.")}</p>
            )}
          </>
        )}
      </div>
      <div className="voice-private">
        <LockKeyhole /> On this device only · Cleared on exit
      </div>
    </section>
  );
}

export function Teaching({
  title,
  round,
  finish,
  close,
  workshop,
}: {
  title: string;
  round: number;
  finish: () => void;
  close: () => void;
  workshop: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current;
    el?.showModal();
    return () => el?.close();
  }, []);
  return (
    <dialog ref={dialog} className="bench teaching" aria-labelledby="teach-title" onCancel={close}>
      <header className="labbar">
        <button className="lab-icon" onClick={close} aria-label="Back to ocean" title="Back to ocean">
          <ArrowLeft />
        </button>
        <span className="pace">Round {round + 1} of 3</span>
        <span className="crumb">
          {title} <ChevronRight />
        </span>
        <h1 className="chapter-heading" id="teach-title">
          Teach Bittu
        </h1>
        <span className="voice-language">
          <Globe2 /> Any language
        </span>
      </header>
      <div className="voice-split">
        <section className="voice-lesson">
          <div
            className="voice-art"
            aria-hidden="true"
            style={{ backgroundImage: `url(${art.bittu})` }}
          />
          <div className="voice-prompt">
            <h2>How does your code work?</h2>
            <p>
              Talk me through round {round + 1} of {title}. Use an example to explain your idea.
            </p>
            <small>Preview · Your recording isn’t graded.</small>
          </div>
          <button className="voice-workshop" onClick={workshop} aria-label="Open coding lab">
            <BookOpen />
            Open coding lab
            <ArrowUpRight />
          </button>
        </section>
        <Recorder round={round} finish={finish} />
      </div>
    </dialog>
  );
}
