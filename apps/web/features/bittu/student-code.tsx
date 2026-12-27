"use client";
import Editor, { loader } from "@monaco-editor/react";
import { Braces, LockKeyhole } from "lucide-react";
import { useState } from "react";
import type { View } from "../../bittu/contract";

loader.config({ paths: { vs: "/runtime/vs" } });
export default function StudentCode({
  view,
  large,
  lab,
}: {
  view: View;
  large: boolean;
  lab: () => void;
}) {
  const [previous, setPrevious] = useState(false);
  const source = previous && view.repaired ? view.repaired : view.code;
  return (
    <article className="workspace" aria-label="Bittu’s code">
      <div className="tools">
        <div className="filename">
          <span className="file-symbol">J</span>
          <strong>bittu.js</strong>
        </div>
        <LockKeyhole size={16} aria-label="Read only" />
        <button className="check-all" onClick={lab}>
          Coding lab
        </button>
      </div>
      <div className="lab-tip">{view.summary}</div>
      {view.repaired && (
        <div className="revision-tabs">
          <button aria-pressed={!previous} onClick={() => setPrevious(false)}>
            Current attempt
          </button>
          <button aria-pressed={previous} onClick={() => setPrevious(true)}>
            Previous fix
          </button>
        </div>
      )}
      <div className="editor-row">
        <div className="code">
          {source ? (
            <Editor
              language="javascript"
              theme="bittu"
              beforeMount={(monaco) =>
                monaco.editor.defineTheme("bittu", {
                  base: "vs-dark",
                  inherit: true,
                  rules: [],
                  colors: {
                    "editor.background": "#00000000",
                    "editorGutter.background": "#00000000",
                    "editorLineNumber.foreground": "#8292b2",
                    "editor.lineHighlightBorder": "#00000000",
                  },
                })
              }
              value={source}
              options={{
                ariaLabel: "Bittu’s read-only program",
                readOnly: true,
                domReadOnly: true,
                contextmenu: false,
                automaticLayout: true,
                wordWrap: "on",
                fontSize: large ? 20 : 17,
                lineHeight: large ? 31 : 25,
                minimap: { enabled: false },
                lineNumbersMinChars: 3,
                scrollBeyondLastLine: false,
                padding: { top: 22 },
                overviewRulerBorder: false,
              }}
            />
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
    </article>
  );
}
