import {
  ChevronRight,
  FileText,
  Globe2,
  MessageSquare,
  Mic,
  Pause,
  Play,
  RotateCcw,
  SendHorizontal,
  Square,
  Trash2,
  Volume2,
  VolumeX,
} from "lucide-react";
import Image from "next/image";
import { Fragment, useEffect, useEffectEvent, useRef, useState } from "react";
import { maxSeconds, type Transcript, type View } from "../../bittu/contract";
import {
  browserLanguage,
  hasVoice,
  isResponseMode,
  languages,
  mixedModes,
  modeName,
  providerLanguage,
  type ResponseMode,
  textLanguage,
} from "../../bittu/languages";
import { aiRounds } from "../../lab/ai-tasks";
import type { Session } from "../bittu/lesson";
import { useQuestionAudio } from "../bittu/use-question-audio";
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
        bar.style.height = `${3 + level ** 2 * 19}px`;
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

type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
  onerror: () => void;
  start: () => void;
  abort: () => void;
};
type Recognizer = new () => Recognition;

function recognizer() {
  const browser = window as Window & {
    SpeechRecognition?: Recognizer;
    webkitSpeechRecognition?: Recognizer;
  };
  return browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
}

const lessons = [
  [
    "Teach Bittu to tell a final answer from a request to use the sensor.",
    "How do I know which kind of reply I got?",
    "What should I do if the reply is missing?",
    "Can you give me an example of a valid sensor request?",
  ],
  [
    "Teach Bittu to check a sensor request before calling the tool.",
    "Which fields should I check before I call the sensor?",
    "What if the sensor returns zero?",
    "What should I do if the sensor throws an error?",
  ],
  [
    "Teach Bittu to stop the agent when it reaches its step limit.",
    "If I have three steps, how many times can I call chat?",
    "What if the third reply asks for another tool?",
    "What if I get a final answer on the last step?",
  ],
];
type Turn = { url: string; text: string; seconds: number };

function VoiceMessage({ turn }: { turn: Turn }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  return (
    <>
      {/* biome-ignore lint/a11y/useMediaCaption: The optional transcript is rendered next to the playback control. */}
      <audio
        ref={audio}
        src={turn.url}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
      />
      <button
        aria-label={playing ? "Pause voice message" : "Play voice message"}
        onClick={() => {
          const player = audio.current;
          if (!player) return;
          if (playing) player.pause();
          else void player.play().catch(() => setPlaying(false));
        }}
      >
        {playing ? <Pause /> : <Play />} {clock(Math.max(1, Math.round(turn.seconds)))}
      </button>
    </>
  );
}

function LearnerTranscript({ speech, turn }: { speech: Transcript; turn?: Turn }) {
  const text = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [clipped, setClipped] = useState(false);
  useEffect(() => {
    const el = text.current;
    if (!el || expanded) return;
    const observer = new ResizeObserver(() => setClipped(el.scrollHeight > el.clientHeight));
    observer.observe(el);
    return () => observer.disconnect();
  }, [expanded]);

  return (
    <>
      <div className="transcript-heading">
        <b>Your transcript</b>
        <span className="reply-language">{modeName(speech.language)}</span>
        {turn && <VoiceMessage turn={turn} />}
      </div>
      <div
        ref={text}
        className="transcript-text"
        data-expanded={expanded}
        dir="auto"
        lang={textLanguage(speech.language)}
      >
        {speech.text}
      </div>
      {(expanded || clipped) && (
        <button
          className="transcript-toggle"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? "Show less" : "Show full transcript"}
        </button>
      )}
    </>
  );
}

function Result({ view, openReview }: { view: View; openReview: () => void }) {
  const score = view.score;
  if (!score) return null;
  return (
    <div className="bittu-result">
      <strong>
        {view.status === "passed" ? "Teaching passed" : "Try another explanation"} · {score.total}/100
      </strong>
      {view.gaps.length > 0 && <p>Review: {view.gaps.join(" · ")}</p>}
      {view.checks && (
        <p>
          {view.checks.passed} of {view.checks.total} code checks passed.
        </p>
      )}
      <button className="open-review" onClick={openReview}>
        <FileText /> Score breakdown <ChevronRight />
      </button>
    </div>
  );
}
export function Teaching({
  chapter,
  title,
  round,
  finish,
  session,
  practice,
}: {
  session?: Session;
  practice?: boolean;
  chapter: number;
  title: string;
  round: number;
  finish: () => void;
}) {
  const { state, record, stop, discard } = useRecording();
  const finishLabel = practice ? "Finish practice" : buildActions[round];
  const view = session?.view;
  const revision = view?.revision;
  const [initialTurn] = useState(revision ?? 0);
  const finished = view?.status === "passed" || view?.status === "retry";
  const live = state.phase === "recording";
  const waiting = state.phase === "requesting" || state.phase === "finishing";
  const audio = useQuestionAudio();
  const muteLabel = audio.muted ? "Unmute Bittu" : "Mute Bittu";
  const [captions, setCaptions] = useState("");
  const activeLanguage = view?.language ?? "en-IN";
  const language = session && captions ? browserLanguage(activeLanguage) : captions;
  const [supported, setSupported] = useState(false);
  const [caption, setCaption] = useState("");
  const [unavailable, setUnavailable] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const turn = revision ?? turns.length;
  const urls = useRef<string[]>([]);
  const log = useRef<HTMLDivElement>(null);
  const latestAnswer = useRef<HTMLDivElement>(null);
  const captionPreview = useRef<HTMLDivElement>(null);
  const assignment = aiRounds[chapter - 2]?.[round];
  const [problem, ...questions] =
    chapter === 0
      ? lessons[round]
      : assignment
        ? [
            assignment.goal,
            assignment.question,
            "Which input would expose a mistake here?",
            "Walk me through the result for that input.",
          ]
        : [
            `Explain round ${round + 1} of ${title} to Bittu.`,
            "How does your code work?",
            "What input would you use to test it?",
            "What result would you expect?",
          ];
  const speakReply = useEffectEvent(() => {
    if (live || waiting || document.hidden) return;
    if (!view) {
      const question = questions[turn];
      if (question) void audio.play(undefined, turn, question, "en-IN");
      return;
    }
    const reply = view.messages.at(-1);
    if (reply?.role !== "bittu") return;
    if (!turn) {
      try {
        if (sessionStorage.getItem("bittu-opening") === view.id) return;
        sessionStorage.setItem("bittu-opening", view.id);
      } catch {
        // Storage may be unavailable in private browsing.
      }
    }
    void audio.play(view.id, view.messages.length - 1, reply.text, reply.language ?? "en-IN");
  });
  useEffect(() => {
    // A resumed conversation is history. Only a fresh opening or a new turn speaks.
    if (turn > 0 && turn === initialTurn) return;
    const timer = window.setTimeout(() => speakReply(), 0);
    return () => clearTimeout(timer);
  }, [initialTurn, turn]);
  useEffect(() => {
    setSupported(!!recognizer());
    const saved = urls.current;
    return () => {
      for (const url of saved) URL.revokeObjectURL(url);
    };
  }, []);
  useEffect(() => {
    const pane = log.current;
    if (!live || !pane) return;
    const observer = new ResizeObserver(() => {
      if (!pane.getClientRects().length) stop();
    });
    observer.observe(pane);
    return () => observer.disconnect();
  }, [live, stop]);
  useEffect(() => {
    if (!live || !view) return;
    const timeout = setTimeout(stop, maxSeconds * 1000);
    return () => clearTimeout(timeout);
  }, [live, view, stop]);
  useEffect(() => {
    if (!live || !language) return;
    const Speech = recognizer();
    if (!Speech) return;
    let active = true;
    const speech = new Speech();
    speech.lang = language;
    speech.continuous = true;
    speech.interimResults = true;
    speech.onresult = (e) => {
      if (active)
        setCaption(
          Array.from(e.results, (r) => r[0].transcript)
            .join(" ")
            .trim(),
        );
    };
    speech.onerror = () => {
      if (active) setUnavailable(true);
    };
    try {
      speech.start();
    } catch {
      setUnavailable(true);
    }
    return () => {
      active = false;
      speech.abort();
    };
  }, [live, language]);
  useEffect(() => {
    const el = log.current;
    if (!el || (!turns.length && !revision)) return;
    const scroll = () => {
      // Keep the beginning of a long transcript in view alongside the new question.
      el.scrollTop =
        !finished && latestAnswer.current ? latestAnswer.current.offsetTop : el.scrollHeight;
    };
    scroll();
    if (!finished) return;
    const observer = new ResizeObserver(scroll);
    observer.observe(el);
    return () => observer.disconnect();
  }, [turns, revision, finished]);
  useEffect(() => {
    if (caption && captionPreview.current)
      captionPreview.current.scrollTop = captionPreview.current.scrollHeight;
  }, [caption]);
  function reset() {
    setCaption("");
    setUnavailable(false);
    session?.clearError();
  }
  function start() {
    audio.stop();
    reset();
    void record();
  }
  async function send() {
    if (state.phase !== "review") return;
    audio.stop();
    if (session && !(await session.send(state.take.blob))) return;
    const url = URL.createObjectURL(state.take.blob);
    urls.current.push(url);
    setTurns((prev) => [...prev, { url, text: caption, seconds: state.take.seconds }]);
    discard();
    reset();
  }
  function promptLine(text: string, position = 0, code: ResponseMode = "en-IN") {
    const playing = audio.index === position;
    const label = playing ? "Stop question audio" : "Read question aloud";
    return (
      <div className="bittu-line">
        <Image src="/game/bittu-chat.webp" width={32} height={32} alt="" unoptimized />
        <div>
          <div className="bittu-name">
            Bittu
            {session && (
              <span className="reply-language">
                {modeName(code)}
                {!hasVoice(code) && " · Text only"}
              </span>
            )}
            {(!session || hasVoice(code)) && (
              <button
                aria-label={label}
                title={label}
                onClick={() =>
                  playing ? audio.stop() : void audio.play(view?.id, position, text, code)
                }
                disabled={
                  audio.muted ||
                  live ||
                  waiting ||
                  (session ? !!session.pending : !window.speechSynthesis)
                }
              >
                {playing ? <Square fill="currentColor" /> : <Play />}
              </button>
            )}
          </div>
          <div dir="auto" lang={textLanguage(code)}>
            {text}
          </div>
        </div>
      </div>
    );
  }
  function recorderText() {
    if (state.phase === "idle") return state.error || "Tap the mic to explain your code.";
    if (caption) return caption;
    if (waiting) return "Preparing recording…";
    if (live) return language ? "Speak now…" : "Recording audio…";
    return session ? "Send to see your transcript." : "Send your explanation to finish this round.";
  }
  return (
    <aside
      className="reader bittu-chat"
      aria-label={session ? "Teaching test" : "Teaching practice"}
      onPlayCapture={audio.stop}
    >
      <section className="bittu-problem">
        <div className="bittu-heading">
          <h2>Problem statement</h2>
          {session ? (
            <label title="Choose the language you speak and Bittu uses to reply">
              <Globe2 />
              <select
                aria-label="Lesson language"
                disabled={live || waiting || !!session.pending}
                value={session.preference}
                onChange={(event) => {
                  const choice = event.target.value;
                  if (choice === "auto" || isResponseMode(choice)) {
                    audio.stop();
                    session.selectLanguage(choice);
                  }
                }}
              >
                <option value="auto">Auto-detect</option>
                <optgroup label="Mixed with English">
                  {Object.keys(mixedModes)
                    .filter(isResponseMode)
                    .map((mode) => (
                      <option key={mode} value={mode}>
                        {modeName(mode)}
                      </option>
                    ))}
                </optgroup>
                <optgroup label="Languages">
                  {Object.entries(languages).map(([code, name]) => (
                    <option key={code} value={code}>
                      {name}
                    </option>
                  ))}
                </optgroup>
              </select>
            </label>
          ) : (
            <label title="Choose a browser caption language">
              <Globe2 />
              <select
                aria-label="Live captions"
                disabled={state.phase !== "idle"}
                value={language}
                onChange={(e) => setCaptions(e.target.value)}
              >
                <option value="">Any language</option>
                {supported && (
                  <>
                    <option value="en-IN">English</option>
                    <option value="hi-IN">Hindi</option>
                  </>
                )}
              </select>
            </label>
          )}
        </div>
        <div className="bittu-task">
          <Image src="/game/bittu-chat.webp" width={76} height={76} alt="" unoptimized />
          <div dir="auto" lang={session ? textLanguage(activeLanguage) : undefined}>
            {view?.problem ?? problem}
            {view?.translationFallback && (
              <small className="translation-notice" role="status">
                Some translations are unavailable. Showing English where needed.
              </small>
            )}
          </div>
        </div>
      </section>
      <div className="bittu-heading">
        <MessageSquare />
        <h2>Conversation</h2>
        {view && (
          <span className="turn-count">
            {finished ? "Result" : view.questions ? `Question ${view.questions} of 4` : "Explain first"}
          </span>
        )}
        <button
          className="bittu-sound"
          aria-label={muteLabel}
          title={muteLabel}
          onClick={audio.toggleMute}
        >
          {audio.muted ? <VolumeX /> : <Volume2 />}
        </button>
      </div>
      <div ref={log} className="bittu-history" role="log" aria-label="Conversation history">
        {view ? (
          <>
            {view.messages.map((message, i) => {
              // Only learner messages recorded since this screen opened have local replay audio.
              const take = message.role === "learner" ? turns[(i - 1) / 2 - initialTurn] : undefined;
              return (
                // biome-ignore lint/suspicious/noArrayIndexKey: Session messages are append-only with immutable turn numbers.
                <Fragment key={`${view.id}-${i}`}>
                  {message.role === "bittu" ? (
                    promptLine(message.text, i, message.language)
                  ) : (
                    <div
                      className="bittu-answer"
                      ref={i === view.messages.length - 2 ? latestAnswer : undefined}
                    >
                      <LearnerTranscript speech={message} turn={take} />
                    </div>
                  )}
                </Fragment>
              );
            })}
            {session && <Result view={view} openReview={session.openReview} />}
          </>
        ) : (
          <>
            {promptLine(questions[0])}
            {turns.map((turn, i) => (
              <div key={turn.url}>
                <div className="bittu-answer">
                  <VoiceMessage turn={turn} />
                  <b>You</b>
                  {turn.text && <div dir="auto">{turn.text}</div>}
                </div>
                {questions[i + 1] && promptLine(questions[i + 1], i + 1)}
              </div>
            ))}
          </>
        )}
      </div>
      <section
        className="voice-recorder"
        aria-label={session ? "Teaching test answer" : "Voice practice"}
        data-phase={state.phase}
      >
        {audio.error && <div role="alert">{audio.error}</div>}
        {session?.error && <div role="alert">{session.error.message}</div>}
        {finished && session ? (
          <button
            className="confirm-take"
            disabled={!!session.pending}
            onClick={() => {
              audio.stop();
              if (view.status === "passed") finish();
              else session.retry();
            }}
          >
            {view.status === "passed" ? finishLabel : "Try again"}
          </button>
        ) : session?.pending ? (
          <div className="voice-row" role="status">
            {session.pending === "audio"
              ? "Transcribing and checking your explanation…"
              : "Loading lesson…"}
          </div>
        ) : (
          <>
            <div className="voice-box">
              {live && (
                <div className="voice-live">
                  Listening… <Meter stream={state.stream} started={state.started} />
                </div>
              )}
              {unavailable && <small>Captions unavailable. Audio recording still works.</small>}
              <div className="voice-row">
                {state.phase === "review" && session?.error?.transcript ? (
                  <div className="voice-text" role="status">
                    <LearnerTranscript speech={session.error.transcript} />
                  </div>
                ) : (
                  <div className="voice-text" ref={captionPreview} role="status">
                    {session && caption && <small>Caption preview</small>}
                    <div dir="auto">{recorderText()}</div>
                  </div>
                )}
                {state.phase === "review" ? (
                  <button
                    className="voice-main"
                    aria-label="Send recording"
                    title="Add to conversation"
                    onClick={send}
                  >
                    <SendHorizontal />
                  </button>
                ) : (
                  <button
                    className="voice-main"
                    disabled={waiting}
                    aria-label={live ? "Stop recording" : "Start recording"}
                    onClick={live ? stop : start}
                  >
                    {live ? <Square fill="currentColor" /> : <Mic />}
                  </button>
                )}
              </div>
              {state.phase === "review" && (
                <div className="voice-review">
                  <Playback
                    take={state.take}
                    retry={start}
                    discard={() => {
                      discard();
                      reset();
                    }}
                  />
                </div>
              )}
            </div>
            {session ? (
              <small>
                {supported && (
                  <label className="caption-option">
                    <input
                      type="checkbox"
                      checked={!!captions}
                      disabled={state.phase !== "idle"}
                      onChange={(event) =>
                        setCaptions(event.target.checked ? browserLanguage(activeLanguage) : "")
                      }
                    />
                    Live captions ({languages[providerLanguage(activeLanguage)]})
                  </label>
                )}
                Send up to {maxSeconds}s to Sarvam.{" "}
                {language ? "Browser captions may process audio online. " : ""}Chat expires after 1 hour
                of inactivity. Sagar doesn’t store audio.
              </small>
            ) : (
              <small>
                {language
                  ? "Browser captions may process audio online."
                  : supported
                    ? "Select English or Hindi for captions."
                    : "Audio only."}{" "}
                Practice · Cleared on exit
              </small>
            )}
            {!session && turns.length > 0 && state.phase === "idle" && (
              <button className="confirm-take" onClick={finish}>
                {finishLabel}
              </button>
            )}
          </>
        )}
      </section>
    </aside>
  );
}
