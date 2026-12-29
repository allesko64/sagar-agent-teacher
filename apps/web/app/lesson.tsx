import {
  BookOpen,
  ClipboardList,
  Headphones,
  Lightbulb,
  Pause,
  Play,
  SkipBack,
  SkipForward,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { volumes } from "../features/game/library";
import { aiLessons, reviewSteps, type Sample } from "../lab/ai-lessons";
import { roundTask, type Task } from "../lab/catalog";

const hindi = {
  title: "एआई एजेंट",
  intro: "इस अध्याय में",
  goal: "आप एक ऐसा एजेंट बनाएँगे जो तापमान के सवाल का जवाब दे सके। आप तय करेंगे कि सेंसर कब चलाना है, मॉडल को क्या बताना है और कब रुकना है।",
  why: "इसकी ज़रूरत क्यों है",
  scenario:
    "पुणे में निवा की डिलीवरी वैन में केक जा रहे हैं। इरा पूछती है, “अभी वैन के अंदर तापमान कितना है?” मॉडल ने 24 डिग्री कहा, पर सेंसर का तार निकला था। आपके प्रोग्राम को जाँचना है कि रीडिंग सच में ली गई थी।",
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

function Paragraphs({ text }: { text: string }) {
  return text.split("\n\n").map((paragraph) => <p key={paragraph}>{paragraph}</p>);
}

function Example({ sample }: { sample: Sample }) {
  return (
    <>
      <pre>
        {sample.code}
        <br />
        <br />
        {"// → "}
        {JSON.stringify(sample.output)}
      </pre>
      <Paragraphs text={sample.explanation} />
    </>
  );
}

function ChapterReading({ number }: { number: number }) {
  const lesson = aiLessons[number];
  const title = volumes[number - 1].title;
  const tasks = [0, 1, 2].map((i) => roundTask(number - 1, i));
  const steps = reviewSteps(lesson, tasks[0]);
  const [first, second, third] = lesson.goals;
  const outcome = `By the end of this chapter you can ${first}, ${second}, and ${third}.`;
  const total = tasks.reduce((sum, t) => sum + t.examples.length, 0);
  const parts = [
    title + ". " + outcome,
    lesson.story,
    ...lesson.concepts.map((c) => c.claim + ". " + c.explanation),
    lesson.worked.claim + ". " + lesson.worked.explanation,
    ...steps.map((s) => "Request " + s.request + ". " + s.model + " " + s.narration),
    lesson.observations,
    lesson.harder.explanation,
    lesson.measurement,
    lesson.experiment,
    lesson.practice,
  ].flatMap((part) => part.split("\n\n"));
  return (
    <>
      <Narration parts={parts} lang="en-IN" />
      <div lang="en">
        <LessonTitle title={title} />
        <p>
          <strong>By the end of this chapter you can</strong> {first}, {second}, and {third}.
        </p>
        <h2>Why you need this</h2>
        <Paragraphs text={lesson.story} />
        <h2>What you will learn</h2>
        <ul>
          {lesson.concepts.map((c) => (
            <li key={c.claim}>{c.claim}.</li>
          ))}
        </ul>
        <p>
          First, {first}. Then {second}. In the interview, {third}.
        </p>
        {number === 1 && (
          <details>
            <summary>How the AI chapters fit together</summary>
            <table>
              <thead>
                <tr>
                  <th>Part</th>
                  <th>What it decides</th>
                  <th>Chapter</th>
                </tr>
              </thead>
              <tbody>
                {volumes.map((v, i) =>
                  i === 1 ? null : (
                    <tr key={v.title}>
                      <td>{v.title}</td>
                      <td>{aiLessons[i + 1].goals.join(", ")}</td>
                      <td>{i + 1}</td>
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          </details>
        )}
        <p>
          Try each short example by replacing the body of the function in your editor. The comment shows
          the returned value. The checker still compares it with the exercise, so you can inspect the
          actual result even when it differs from the target. Restore your own code before moving on.
        </p>
        {lesson.concepts.map((c, i) => (
          <section key={c.claim}>
            <h2>{c.claim}</h2>
            <Example sample={c} />
            <p>
              <strong>
                Task {i + 1} · {tasks[i].title}
              </strong>{" "}
              in <code>{tasks[i].file}</code> puts this rule to work.
            </p>
          </section>
        ))}
        <h2>Worked example · {lesson.worked.claim}</h2>
        <Example sample={lesson.worked} />
        <h2>One run, step by step</h2>
        <p>
          Meera reviews the first four examples from <code>{tasks[0].file}</code>. Each call gets a fresh
          input. This is the shape of her replay after you have written solve.
        </p>
        <pre>{`function replay(examples) {
  const results = []
  for (const example of examples) {
    results.push(solve(example.input))
  }
  return results
}`}</pre>
        <p>
          The review uses scripted model replies. The token column estimates the size of the accumulated
          conversation at one token per four characters. Real models can phrase replies differently and
          count text differently. The JavaScript checker uses the same fixed examples on every run and
          makes no model requests.
        </p>
        <table>
          <thead>
            <tr>
              <th>Request</th>
              <th>Tokens</th>
              <th>Model reply</th>
            </tr>
          </thead>
          <tbody>
            {steps.map((s) => (
              <tr key={s.request}>
                <td>{s.request}</td>
                <td>≈{s.promptTokens}</td>
                <td>{s.model}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {steps.map((s) => (
          <details key={s.request}>
            <summary>Step {s.request} · Show input and result</summary>
            <pre>
              {s.messages.at(-1)?.summary}
              <br />→ {s.harness}
            </pre>
            <p>{s.narration}</p>
          </details>
        ))}
        <p>{lesson.observations}</p>
        <p>
          The reference solution for Task 1 passes all {tasks[0].examples.length} examples. Try
          predicting the next result before you open the full set under Your task.
        </p>
        <h2>The same {lesson.harder.claim}, a harder case</h2>
        <Example sample={lesson.harder} />
        <h2>Measurement</h2>
        <p>{lesson.measurement}</p>
        <p>
          Before editing, run the starter and count the matches. Repeat with your solution on the same
          inputs. A case counts only if the value and any recorded tool calls match. Across the three
          rounds your target is {total} out of {total}. When you improve one case, check that earlier
          passes stayed green.
        </p>
        <h2>Try it with the team</h2>
        <Paragraphs text={lesson.experiment} />
        <h2>Your turn</h2>
        <p>{lesson.practice}</p>
        <p>
          Open Your task for the current file. Run all examples, then teach Bittu how you made the
          decision before you start the next round.
        </p>
      </div>
    </>
  );
}
export default function Lesson({
  locale,
  task,
  chapterIndex,
  round,
}: {
  locale: string;
  task: Task;
  chapterIndex: number;
  round: number;
}) {
  const [showTasks, setShowTasks] = useState(false);
  const [hint, setHint] = useState(0);
  const lesson = hindi;
  const lang = "hi-IN";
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
          Lesson
        </button>
        <button aria-pressed={showTasks} onClick={() => setShowTasks(true)}>
          <ClipboardList size={18} />
          Your task
        </button>
      </div>
      <div hidden={showTasks} className="lesson-scroll">
        {chapterIndex === 0 && locale === "hi" ? (
          <>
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
            <details>
              <summary>पूरा अध्याय अंग्रेज़ी में पढ़ें</summary>
              <ChapterReading number={1} />
            </details>
          </>
        ) : (
          <ChapterReading number={chapterIndex + 1} />
        )}
        <button className="lesson-start" onClick={() => setShowTasks(true)}>
          View task →
        </button>
      </div>
      <div hidden={!showTasks} className="lesson-scroll" key={task.id}>
        <LessonTitle title={`${round + 1}. ${task.title}`} />
        <p>
          <code>
            {task.file} · {task.starter.match(/function (solve\(\w+\))/)?.[1]}
          </code>
        </p>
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
        {task.hints
          .slice(0, hint)
          .map((h, i) => (i === 2 ? <pre key={h}>{h}</pre> : <p key={h}>{h}</p>))}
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
