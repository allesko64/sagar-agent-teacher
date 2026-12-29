import { ArrowDown, Download, RefreshCw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Breakdown, ScoreReview, View } from "../../bittu/contract";
import { modeName, type ResponseMode, textLanguage } from "../../bittu/languages";
import { scoreMarkdown } from "./score-markdown";
import "./score-document.css";

function PointsTable({ block }: { block: string }) {
  const [head, , ...rows] = block.split("\n").map((line) =>
    line
      .split("|")
      .slice(1, -1)
      .map((s) => s.trim()),
  );
  return (
    <table aria-label="Points by skill">
      <thead>
        <tr>
          <th scope="col">{head[0]}</th>
          <th scope="col">{head[1]}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(([label, points]) => {
          const [value, max] = points.split("/").map(Number);
          return (
            <tr key={label}>
              <th scope="row">{label}</th>
              <td>
                <span className="point-track" aria-hidden="true">
                  <span data-full={value === max} style={{ width: `${(value / max) * 100}%` }} />
                </span>
                <span className="point-value">{points}</span>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

// Read only the Markdown blocks produced by scoreMarkdown. Links, raw HTML
// and arbitrary model output never become elements or executable markup.
const unescapeText = (text: string) => text.replace(/\\(.)/g, "$1");
function MarkdownBlock({ block, language }: { block: string; language: ResponseMode }) {
  if (block.startsWith("# ")) return <h1>{block.slice(2)}</h1>;
  if (block.startsWith("## ")) return <h2 tabIndex={-1}>{block.slice(3)}</h2>;
  if (block.startsWith("### ")) return <h3>{unescapeText(block.slice(4))}</h3>;
  if (block.startsWith("| ")) return <PointsTable block={block} />;
  if (block.startsWith("> ")) {
    return (
      <blockquote dir="auto" aria-label="Your answer">
        {unescapeText(block.slice(2))}
      </blockquote>
    );
  }
  const pair = block.match(/^\*\*(.+)\*\*\n(.+)$/);
  if (pair) {
    return (
      <div className="review-advice">
        <strong>{pair[1]}</strong>
        <p dir="auto" lang={pair[1] === "English" ? "en-IN" : textLanguage(language)}>
          {unescapeText(pair[2])}
        </p>
      </div>
    );
  }
  return <p dir="auto">{unescapeText(block)}</p>;
}

export function ScoreDocument({ view, score }: { view: View; score: Breakdown }) {
  const language = view.language ?? "en-IN";
  const [review, setReview] = useState<ScoreReview>();
  const [loading, setLoading] = useState(true);
  const reader = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!loading) return;
    reader.current?.focus({ preventScroll: true });
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch("/api/bittu", {
          method: "POST",
          headers: { "content-type": "application/json", "x-bittu": "1", "x-bittu-language": language },
          body: JSON.stringify({ review: view.id }),
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(35000)]),
        });
        if (!response.ok) return;
        const data: ScoreReview = await response.json();
        if (!controller.signal.aborted && data.language === language && data.notes?.length)
          setReview(data);
      } catch {
        // The score is available immediately, even when the coaching request fails.
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    const timer = setTimeout(load, 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [view.id, language, loading]);

  const source = scoreMarkdown(view, score, review);
  const incomplete = language !== "en-IN" && review?.notes.some((note) => !note.local);
  return (
    <>
      <section className="score-document" aria-label="Markdown preview" tabIndex={-1} ref={reader}>
        <div className="review-page">
          {source
            .trim()
            .split("\n\n")
            .map((block, index) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: Static blocks in document order.
              <MarkdownBlock key={index} block={block} language={language} />
            ))}
          {loading ? (
            <p className="review-status" role="status">
              Bittu is reviewing your answers…
            </p>
          ) : (
            (!review || incomplete) && (
              <div className="review-status" role="alert">
                {review
                  ? `Some suggestions are unavailable in ${modeName(language)}.`
                  : "Bittu couldn’t load the suggestions."}
                <button onClick={() => setLoading(true)}>
                  <RefreshCw /> Retry feedback
                </button>
              </div>
            )
          )}
        </div>
      </section>
      <footer className="output-bar review-footer">
        {review ? (
          <button
            className="jump-feedback"
            onClick={() => {
              const heading = reader.current?.querySelector("h2");
              heading?.focus({ preventScroll: true });
              heading?.scrollIntoView({ block: "start" });
            }}
          >
            <ArrowDown /> AI feedback
          </button>
        ) : (
          <span>Markdown preview</span>
        )}
        <a download="review.md" href={`data:text/markdown;charset=utf-8,${encodeURIComponent(source)}`}>
          <Download /> Download review.md
        </a>
      </footer>
    </>
  );
}
