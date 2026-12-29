"use client";
import Editor, { DiffEditor, loader, type Monaco } from "@monaco-editor/react";
import type { editor } from "monaco-editor";
import { useEffect, useEffectEvent } from "react";
import { diffColors, inlineDiff } from "../features/code-diff";
import { version } from "../lab/catalog";

loader.config({ paths: { vs: "/runtime/vs" } });
function setupTheme(monaco: Monaco) {
  monaco.editor.defineTheme("sagar", {
    base: "vs-dark",
    inherit: true,
    rules: [{ token: "comment", foreground: "81AE9F" }],
    colors: {
      ...diffColors,
      // Let the shared sky tint show through the editor and line-number gutter.
      "editor.background": "#00000000",
      "editorGutter.background": "#00000000",
      "editor.lineHighlightBackground": "#829dff12",
      "editor.lineHighlightBorder": "#00000000",
      "editorLineNumber.foreground": "#8292b2",
      "editorLineNumber.activeForeground": "#e4efff",
      "editor.selectionBackground": "#34559899",
      "editorWidget.background": "#111931",
      "scrollbarSlider.background": "#606060",
      "scrollbarSlider.hoverBackground": "#808080",
      "scrollbarSlider.activeBackground": "#a4a4a4",
      "scrollbar.shadow": "#00000000",
    },
  });
}
export default function Code({
  file,
  original,
  source,
  edit,
  readOnly,
  diff,
  large,
}: {
  file: string;
  original: string;
  source: string;
  edit: (value: string) => void;
  readOnly: boolean;
  diff: boolean;
  large: boolean;
}) {
  const path = `${version}/${file}`;
  const editDiff = useEffectEvent((value: string) => {
    if (value !== source) edit(value);
  });
  useEffect(
    () => () => {
      // Let the child editor detach both models before disposing the session's buffers.
      queueMicrotask(() =>
        loader
          .__getMonacoInstance()
          ?.editor.getModels()
          .filter((m: editor.ITextModel) => m.uri.path.includes(version))
          .forEach((m: editor.ITextModel) => {
            if (!m.isAttachedToEditor()) m.dispose();
          }),
      );
    },
    [],
  );
  const options = {
    readOnly,
    domReadOnly: readOnly,
    fontSize: large ? 20 : 17,
    lineHeight: large ? 31 : 25,
    lineNumbersMinChars: 3,
    overviewRulerBorder: false,
    scrollbar: {
      verticalScrollbarSize: 10,
      horizontalScrollbarSize: 10,
      verticalSliderSize: 6,
      horizontalSliderSize: 6,
    },
    guides: { indentation: false },
    minimap: { enabled: false },
    scrollBeyondLastLine: false,
    automaticLayout: true,
    padding: { top: 20 },
    wordWrap: "on" as const,
    ariaLabel: "Exercise code",
  };
  return diff ? (
    <DiffEditor
      originalModelPath={`${version}/starter/${file}`}
      modifiedModelPath={path}
      keepCurrentOriginalModel
      keepCurrentModifiedModel
      theme="sagar"
      beforeMount={setupTheme}
      original={original}
      modified={source}
      language="javascript"
      options={{ ...options, ...inlineDiff }}
      onMount={(diff) => {
        const current = diff.getModifiedEditor();
        current.onDidChangeModelContent(() => editDiff(current.getValue()));
      }}
    />
  ) : (
    <Editor
      path={path}
      keepCurrentModel
      theme="sagar"
      beforeMount={setupTheme}
      options={options}
      language="javascript"
      value={source}
      onChange={(s) => {
        if (s !== undefined && s !== source) edit(s);
      }}
    />
  );
}
