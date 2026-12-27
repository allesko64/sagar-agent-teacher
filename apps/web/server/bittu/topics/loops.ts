import { loopDialogue, loopPrompts } from "../prompts";
import type { Lesson, Topic } from "../types";

function buildLesson(index: number): Lesson {
  const down = index === 1,
    even = index === 2;
  const start = down ? "n" : "0",
    test = down ? "i > 0" : "i < n",
    update = down ? "i--" : even ? "i += 2" : "i++";
  return {
    ...loopPrompts(index),
    required: [0, 1],
    firstFault: ([, update, stop]) => (update && !stop ? 1 : 0),
    styles: ["while", "for"],
    defaultStyle: (c) => (c.includes("for") ? "for" : "while"),
    entry: "collect",
    program(style, fault) {
      const init = fault === 2 ? (down ? "n - 1" : even ? "2" : "1") : start;
      const guard = fault === 1 ? (down ? "i >= 0" : "i <= n") : test;
      const change =
        fault === 0
          ? even
            ? "i++"
            : ""
          : fault === 3
            ? down
              ? "i++"
              : even
                ? "i -= 2"
                : "i--"
            : update;
      const body =
        style === "for"
          ? [`  for (let i = ${init}; ${guard}; ${change}) {`, "    values.push(i);"]
          : [
              `  let i = ${init};`,
              `  while (${guard}) {`,
              "    values.push(i);",
              ...(change ? [`    ${change};`] : []),
            ];
      return [
        "function collect(n) {",
        "  const values = [];",
        ...body,
        "  }",
        "  return values;",
        "}",
      ].join("\n");
    },
    examples: [0, 1, 2, 3, 6, 11].map((input) => ({
      input,
      expected: Array.from({ length: input }, (_, i) => (down ? input - i : i)).filter(
        (i) => !even || i % 2 === 0,
      ),
    })),
  };
}

export const loops: Topic = { id: "loops", lessons: loopDialogue.map((_, i) => buildLesson(i)) };
