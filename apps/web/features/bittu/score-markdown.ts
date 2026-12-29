import type { Breakdown, ScoreReview, View } from "../../bittu/contract";
import { modeName } from "../../bittu/languages";

// Only the application authors Markdown. All transcripts, translations and
// suggestions are single-line text, including in the downloadable document.
const plain = (text: string) =>
  text
    .replace(/\s+/g, " ")
    .trim()
    .replace(/([\\`*_[\]<>|#~!])/g, "\\$1");

export function scoreMarkdown(view: View, score: Breakdown, review?: ScoreReview) {
  const rows = [
    ["Explanation", score.explanation, 25],
    ["Finding the bug", score.diagnosis, 25],
    ["Reasoning", score.reasoning, 20],
    ["Solution", score.solution, 20],
    ["Code checks", score.verification, 10],
  ] as const;
  const blocks = [
    "# Score breakdown",
    `${view.status === "passed" ? "Teaching passed" : "Try again"} · ${score.total}/100`,
    plain(view.problem),
    [
      "| Skill | Points |",
      "| --- | ---: |",
      ...rows.map(([label, value, max]) => `| ${label} | ${Number(value.toFixed(1))} / ${max} |`),
    ].join("\n"),
    view.checks
      ? `${view.checks.passed} of ${view.checks.total} code checks passed.`
      : "Code checks did not run. Bittu needs a completed fix first.",
  ];
  if (view.gaps.length) blocks.push(plain(view.gaps.join(" · ")));
  if (review) {
    blocks.push(review.notes[0]?.turn === null ? "## Keep practicing" : "## What to improve");
    for (const note of review.notes) {
      blocks.push(`### ${plain(note.title)}`);
      const answer = note.turn === null ? undefined : view.messages[note.turn * 2 + 1];
      if (answer?.role === "learner") blocks.push(`> ${plain(answer.text)}`);
      blocks.push(`**English**\n${plain(note.english)}`);
      if (note.local) blocks.push(`**${modeName(review.language)}**\n${plain(note.local)}`);
    }
  }
  return `${blocks.join("\n\n")}\n`;
}
