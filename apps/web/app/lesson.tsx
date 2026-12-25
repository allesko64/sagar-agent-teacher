import {
  BookOpen,
  ClipboardList,
  Headphones,
  Lightbulb,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Star,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { chapter, raid, type Task } from "../lab/catalog";

const english = {
  title: "Agent loops",
  intro: "By the end of this chapter",
  goal: "you’ll have built a small agent that answers a question about the temperature. You’ll decide when to call a sensor, what to send back to the model, and when to stop.",
  why: "Why you need this",
  scenario:
    "Imagine someone asks, “How warm is the water right now?” The model can understand the question, but only the sensor has a current reading. Your code connects the two.",
  how: "How the loop works",
  primer: chapter.primer,
  example: "Worked example",
  trace: chapter.trace,
};
const hindi = {
  title: "एजेंट लूप",
  intro: "इस अध्याय में",
  goal: "आप एक ऐसा एजेंट बनाएँगे जो तापमान के सवाल का जवाब दे सके। आप तय करेंगे कि सेंसर कब चलाना है, मॉडल को क्या बताना है और कब रुकना है।",
  why: "इसकी ज़रूरत क्यों है",
  scenario:
    "मान लीजिए कोई पूछता है, “अभी पानी का तापमान कितना है?” मॉडल सवाल समझता है, लेकिन तापमान सिर्फ़ सेंसर माप सकता है। आपका कोड दोनों को जोड़ता है।",
  how: "लूप कैसे काम करता है",
  primer:
    "मॉडल जवाब देता है या टूल माँगता है। टूल का परिणाम याद रखें और मॉडल को फिर बुलाएँ। हर कॉल एक कदम है। आखिरी कदम पर मिला जवाब भी मान्य है।",
  example: "उदाहरण",
  trace: [
    "मॉडल सेंसर की रीडिंग माँगता है",
    "सेंसर 24 डिग्री सेल्सियस बताता है",
    "मॉडल दूसरे कदम पर जवाब देता है",
    "तुरंत रुकें",
  ],
};
export function lessonFor(locale: string) {
  return locale === "hi" ? hindi : english;
}
function LessonTitle({ title }: { title: string }) {
  return (
    <h1>
      {title}
      <svg aria-hidden="true" viewBox="0 0 100 36" fill="currentColor">
        <path d="M5 23 31 10 54 22 80 7" stroke="currentColor" opacity=".4" fill="none" />
        <circle cx="5" cy="23" r="1.6" />
        <circle cx="31" cy="10" r="2.2" />
        <circle cx="80" cy="7" r="1.8" />
        <path fill="var(--gold)" d="m54 13 1.7 7.3L63 22l-7.3 1.7L54 31l-1.7-7.3L45 22l7.3-1.7Z" />
        <path d="m89 17 1 4 4 1-4 1-1 4-1-4-4-1 4-1Z" />
      </svg>
    </h1>
  );
}
function Narration({ parts, lang }: { parts: string[]; lang: string }) {
  const [index, setIndex] = useState(0);
  const [rate, setRate] = useState(1);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState(false);
  const speech = useRef<SpeechSynthesisUtterance | null>(null);
  useEffect(
    () => () => {
      if (speech.current) {
        speech.current = null;
        window.speechSynthesis.cancel();
      }
    },
    [],
  );
  function play(i: number, speed = rate) {
    if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
      setError(true);
      return;
    }
    const synth = window.speechSynthesis;
    const utterance = new SpeechSynthesisUtterance(parts[i]);
    speech.current = utterance;
    synth.cancel();
    synth.resume();
    utterance.lang = lang;
    utterance.rate = speed;
    utterance.onend = () => {
      if (speech.current !== utterance) return;
      if (i + 1 < parts.length) play(i + 1, speed);
      else {
        speech.current = null;
        setPlaying(false);
        setIndex(0);
      }
    };
    utterance.onerror = () => {
      if (speech.current !== utterance) return;
      speech.current = null;
      setError(true);
      setPlaying(false);
    };
    setIndex(i);
    setPlaying(true);
    setError(false);
    synth.speak(utterance);
  }
  function change(i: number, speed = rate) {
    setRate(speed);
    setIndex(i);
    if (playing) play(i, speed);
    else if (speech.current) {
      speech.current = null;
      window.speechSynthesis.cancel();
    }
  }
  function toggle() {
    if (!speech.current) play(index);
    else {
      if (playing) window.speechSynthesis.pause();
      else window.speechSynthesis.resume();
      setPlaying(!playing);
    }
  }
  return (
    <div className="narration">
      <button
        className="listen"
        aria-label={playing ? "Pause narration" : "Play narration"}
        onClick={toggle}
      >
        {playing ? <Pause /> : <Play />}
      </button>
      <div className="listen-label">
        <strong>
          <Headphones size={18} /> Listen to this chapter
        </strong>
        <span>
          {error
            ? "Voice unavailable in this browser"
            : speech.current || index
              ? "Part " + (index + 1) + " of " + parts.length
              : parts.length + " parts · Read aloud"}
        </span>
      </div>
      <button aria-label="Previous part" disabled={!index} onClick={() => change(index - 1)}>
        <SkipBack size={18} />
      </button>
      <button
        aria-label="Next part"
        disabled={index === parts.length - 1}
        onClick={() => change(index + 1)}
      >
        <SkipForward size={18} />
      </button>
      <button
        aria-label="Playback speed"
        title="Playback speed"
        onClick={() => change(index, rate === 2 ? 1 : rate + 0.25)}
      >
        {rate}×
      </button>
    </div>
  );
}

export default function Lesson({
  locale,
  task,
  files,
  completed,
  busy,
  select,
}: {
  locale: string;
  task: Task;
  files: Task[];
  completed: string[];
  busy: boolean;
  select: (id: string) => void;
}) {
  const [showTasks, setShowTasks] = useState(task === raid);
  const [hint, setHint] = useState(0);
  useEffect(() => {
    setHint(0);
    if (task === raid) setShowTasks(true);
  }, [task]);
  const lesson = lessonFor(locale);
  const lang = locale === "hi" ? "hi-IN" : "en-US";
  const parts = [
    lesson.title + ". " + lesson.intro + " " + lesson.goal,
    lesson.why + ". " + lesson.scenario,
    lesson.how + ". " + lesson.primer,
    lesson.example + ". " + lesson.trace.join(". "),
  ];
  return (
    <aside className="reader" aria-label="Chapter">
      <div className="lesson-tabs">
        <button aria-pressed={!showTasks} onClick={() => setShowTasks(false)}>
          <BookOpen size={18} />
          Chapter insights
        </button>
        <button aria-pressed={showTasks} onClick={() => setShowTasks(true)}>
          <ClipboardList size={18} />
          Your tasks
        </button>
      </div>
      <div hidden={showTasks} className="lesson-scroll">
        <Narration key={lang} parts={parts} lang={lang} />
        <div lang={lang}>
          <LessonTitle title={lesson.title} />
          <p>
            <strong>{lesson.intro}</strong> {lesson.goal}
          </p>
          <h2>{lesson.why}</h2>
          <p>{lesson.scenario}</p>
          <h2>{lesson.how}</h2>
          <p>{lesson.primer}</p>
          <h2>{lesson.example}</h2>
          <ol>
            {lesson.trace.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </div>
        <button className="lesson-start" onClick={() => setShowTasks(true)}>
          View tasks →
        </button>
      </div>
      <div hidden={!showTasks} className="lesson-scroll" key={task.id}>
        <div className="task-list">
          {files.map((item, i) => (
            <button
              key={item.id}
              aria-pressed={task === item}
              disabled={busy}
              onClick={() => select(item.id)}
            >
              <span>
                {completed.includes(item.id) ? (
                  <Star size={16} fill="currentColor" role="img" aria-label="Completed" />
                ) : item === raid ? (
                  "!"
                ) : (
                  String(i + 1).padStart(2, "0")
                )}
              </span>
              {item.title}
            </button>
          ))}
        </div>
        <LessonTitle title={task.title} />
        <p>{task.goal}</p>
        <details>
          <summary>Example inputs & outputs</summary>
          {task.examples.map((e) => (
            <pre key={JSON.stringify(e.input)}>
              {JSON.stringify(e.input, null, 2)}
              <br />→ {JSON.stringify(e.expected)}
            </pre>
          ))}
        </details>
        {task.hints.slice(0, hint).map((h) => (
          <p key={h}>{h}</p>
        ))}
        <button
          className="lesson-start"
          disabled={hint === task.hints.length}
          onClick={() => setHint(hint + 1)}
        >
          <Lightbulb size={16} aria-hidden="true" /> Hint · {hint}/{task.hints.length}
        </button>
      </div>
    </aside>
  );
}
