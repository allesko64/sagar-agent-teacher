"use client";
import Editor, { DiffEditor, loader, type Monaco } from "@monaco-editor/react";
import { Braces, CodeXml, FileDiff, FileText, LockKeyhole } from "lucide-react";
import { useState } from "react";
import type { View } from "../../bittu/contract";
import { DiffLegend, diffColors, inlineDiff } from "../code-diff";
import { ScoreDocument } from "./score-document";

loader.config({ paths: { vs: "/runtime/vs" } });

function setupTheme(monaco: Monaco) {
  monaco.editor.defineTheme("bittu", {
    base: "vs-dark",
    inherit: true,
    rules: [],
    colors: {
      ...diffColors,
      "editor.background": "#00000000",
      "editorGutter.background": "#00000000",
      "editorLineNumber.foreground": "#8292b2",
      "editor.lineHighlightBorder": "#00000000",
    },
  });
}

function Program({ source, original, large }: { source: string; original?: string; large: boolean }) {
  const options = {
    ariaLabel: "Bittu’s read-only program",
    readOnly: true,
    domReadOnly: true,
    contextmenu: false,
    automaticLayout: true,
    wordWrap: "on" as const,
    fontSize: large ? 20 : 17,
    lineHeight: large ? 31 : 25,
    minimap: { enabled: false },
    lineNumbersMinChars: 3,
    scrollBeyondLastLine: false,
    padding: { top: 22 },
    overviewRulerBorder: false,
  };
  const props = { language: "javascript", theme: "bittu", beforeMount: setupTheme };
  return original ? (
    <DiffEditor
      {...props}
      original={original}
      modified={source}
      options={{ ...options, ...inlineDiff }}
      keepCurrentOriginalModel
      keepCurrentModifiedModel
      onMount={(editor) => {
        // Release these private buffers after Monaco has detached the diff view.
        const models = editor.getModel();
        editor.onDidDispose(() => {
          models?.original.dispose();
          models?.modified.dispose();
        });
      }}
    />
  ) : (
    <Editor {...props} value={source} options={options} />
  );
}

export default function StudentCode({
  view,
  large,
  lab,
  reviewing,
  openReview,
  showCode,
}: {
  view: View;
  large: boolean;
  lab: () => void;
  reviewing: boolean;
  openReview: () => void;
  showCode: () => void;
}) {
  const [previous, setPrevious] = useState(false);
  const [changes, setChanges] = useState(true);
  const source = previous && view.repaired ? view.repaired : view.code;
  const canCompare = !!view.previousCode && view.previousCode !== source;
  const original = canCompare && changes ? view.previousCode : undefined;
  return (
    <article className="workspace" aria-label={reviewing ? "Score review" : "Bittu’s code"}>
      <div className="tools">
        {view.score ? (
          <div className="review-files">
            <button aria-pressed={!reviewing} onClick={showCode}>
              <CodeXml /> bittu.js
            </button>
            <button aria-pressed={reviewing} onClick={openReview}>
              <FileText /> review.md
            </button>
          </div>
        ) : (
          <>
            <div className="filename">
              <span className="file-symbol">J</span>
              <strong>bittu.js</strong>
            </div>
            <LockKeyhole size={16} aria-label="Read only" />
          </>
        )}
        <button className="check-all" onClick={lab}>
          Coding lab
        </button>
      </div>
      {reviewing && view.score ? (
        <ScoreDocument key={view.language} view={view} score={view.score} />
      ) : (
        <>
          <div className="lab-tip">
            {original ? (
              <>
                <span>
                  {previous
                    ? "Your fix to the last attempt"
                    : view.repaired
                      ? "Changes since the last attempt, including a new bug"
                      : "Changes since the last attempt"}
                </span>
                <DiffLegend />
              </>
            ) : (
              view.summary
            )}
          </div>
          {(view.repaired || canCompare) && (
            <div className="revision-tabs">
              {view.repaired && (
                <>
                  <button aria-pressed={!previous} onClick={() => setPrevious(false)}>
                    Current attempt
                  </button>
                  <button aria-pressed={previous} onClick={() => setPrevious(true)}>
                    Previous fix
                  </button>
                </>
              )}
              {canCompare && (
                <button
                  className="toggle-changes"
                  aria-pressed={changes}
                  onClick={() => setChanges(!changes)}
                >
                  <FileDiff size={16} /> Changes
                </button>
              )}
            </div>
          )}
          <div className="editor-row">
            <div className="code">
              {source ? (
                <Program source={source} original={original} large={large} />
              ) : (
                <div className="awaiting-code">
                  <Braces size={38} />
                  <strong>Waiting for your explanation</strong>
                  <span>Bittu will write his first attempt here.</span>
                </div>
              )}
            </div>
          </div>
          <footer className="output-bar">
            <strong>
              {view.checks ? `${view.checks.passed}/${view.checks.total} checks passed` : "Read only"}
            </strong>
            <span>
              {view.status === "debug"
                ? "Explain the bug, its cause and the fix."
                : "Your lab draft is unchanged."}
            </span>
          </footer>
        </>
      )}
    </article>
  );
}
