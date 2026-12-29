import type { editor } from "monaco-editor";

export const diffColors = {
  "diffEditor.insertedLineBackground": "#2ea04338",
  "diffEditor.removedLineBackground": "#f8514938",
  "diffEditor.insertedTextBackground": "#3fb95060",
  "diffEditor.removedTextBackground": "#f8514960",
  "diffEditorGutter.insertedLineBackground": "#2ea04354",
  "diffEditorGutter.removedLineBackground": "#f8514954",
};

export const inlineDiff = {
  renderSideBySide: false,
  renderIndicators: true,
  lineDecorationsWidth: 22,
  renderOverviewRuler: false,
  renderMarginRevertIcon: false,
  renderGutterMenu: false,
  ignoreTrimWhitespace: false,
  diffWordWrap: "on",
  experimental: { useTrueInlineView: false },
} satisfies editor.IDiffEditorOptions;

export function DiffLegend() {
  return (
    <span className="diff-legend">
      <span>+ Added</span>
      <span>− Removed</span>
    </span>
  );
}
