import { aiRounds } from "./ai-tasks";
export const version = "agent-loop@1";
export type Example = { input: unknown; expected: unknown };
export type Exercise = "classify" | "dispatch" | "loop" | "collect";
export type Task = {
  id: string;
  file: string;
  title: string;
  type: Exercise;
  goal: string;
  starter: string;
  hints: string[];
  examples: Example[];
  requires: string[];
};
export const ask = { kind: "tool", name: "sensor", args: { unit: "C" } };
export const end = { kind: "final", text: "24 degrees" };
export const tasks: Task[] = [
  {
    id: "decision",
    file: "01-decision.js",
    title: "Read the reply",
    type: "classify",
    requires: [],
    goal: 'Ira needs to tell a reading from a request. In solve(reply), return the original reply for a final with nonblank text, or a sensor tool call with args.unit equal to "C". For everything else return {kind:"invalid"}.',
    starter: `// Round 1 · Read the reply
// Keep a final with nonblank text or a sensor request in C.
// Return {kind:"invalid"} for any other reply.
// Careful: A missing reply has no kind.
// Stuck? Open Your task and choose Hint.
function solve(reply) {
  // Handle final text and sensor requests here.
  return { kind: "invalid" }
}`,
    hints: [
      "What separates an answer from a request?",
      "Use reply?.kind to handle a missing reply.",
      "const text = reply?.text\nconst hasText = typeof text === 'string' && text.trim().length > 0",
    ],
    examples: [
      { input: end, expected: end },
      { input: ask, expected: ask },
      { input: { kind: "final", text: "  " }, expected: { kind: "invalid" } },
      { input: { kind: "final", text: 24 }, expected: { kind: "invalid" } },
      { input: { ...ask, args: { unit: "F" } }, expected: { kind: "invalid" } },
      { input: { ...ask, name: "pump" }, expected: { kind: "invalid" } },
      { input: null, expected: { kind: "invalid" } },
      { input: { kind: "final", text: "  0  " }, expected: { kind: "final", text: "  0  " } },
    ],
  },
  {
    id: "tool",
    file: "02-tool.js",
    title: "Call the sensor",
    type: "dispatch",
    requires: ["decision"],
    goal: 'Dev wants one reading per valid call. In solve(call), accept only {name:"sensor", args:{unit:"C"}}. Call sensor() once and return {value:reading}. Return {error:"invalid"} for invalid calls or {error:"failed"} if the sensor throws.',
    starter: `// Round 2 · Call the sensor
// Accept only the sensor with args.unit equal to "C".
// sensor() returns a number or throws. Wrap it as {value}.
// Use {error:"invalid"} for bad calls and {error:"failed"} on throw.
// Careful: Zero is a valid reading.
// Stuck? Open Your task and choose Hint.
function solve(call) {
  // Validate the request before calling the tool.
  return { error: "invalid" }
}`,
    hints: [
      "Check name and unit before doing any work.",
      "Inside try, wrap the sensor reading in an object. Zero is a valid reading.",
      "try { /* read once */ } catch { return {error: 'failed'} }",
    ],
    examples: [
      { input: { call: ask, reading: 24 }, expected: { value: 24 } },
      { input: { call: ask, reading: 0 }, expected: { value: 0 } },
      { input: { call: ask, failed: true }, expected: { error: "failed" } },
      { input: { call: { ...ask, args: { unit: "F" } } }, expected: { error: "invalid" } },
      { input: { call: { name: "sensor" } }, expected: { error: "invalid" } },
      { input: { call: { name: "pump" }, reading: 24 }, expected: { error: "invalid" } },
    ],
  },
  {
    id: "loop",
    file: "03-loop.js",
    title: "Interview · Stop the loop",
    type: "loop",
    requires: ["tool"],
    goal: 'Meera needs a fixed request budget. In solve(limit), start with an empty history. Call chat(history) at most limit times. For each tool reply append tool(reply) to history. Return the final text, "invalid" for bad replies, "failed" for tool errors or "limit" when out of steps.',
    starter: `// Round 3 · Interview · Stop the loop
// Return final text or "invalid", "failed" or "limit".
// chat(history) returns {kind:"tool"|"final"|"invalid", ...}
// tool(reply) returns {value:number} or {error:"failed"}
// Careful: The last permitted call can still give a final answer.
// Stuck? Open Your task and choose Hint.
function solve(limit) {
  const history = []
  // Each chat call costs one step. Stop immediately on final.
  return "limit"
}`,
    hints: [
      "A zero budget means zero calls.",
      "Use a bounded for loop. Read reply.kind on every step.",
      "const reply = chat(history)\nif (reply.kind === 'final') return reply.text",
    ],
    examples: [
      { input: { limit: 2, script: [ask, end], reading: 24 }, expected: end.text },
      { input: { limit: 1, script: [ask], reading: 24 }, expected: "limit" },
      { input: { limit: 0, script: [end] }, expected: "limit" },
      { input: { limit: 2, script: [end, ask] }, expected: end.text },
      { input: { limit: 1, script: [{ kind: "invalid" }] }, expected: "invalid" },
      { input: { limit: 2, script: [ask], failed: true }, expected: "failed" },
      { input: { limit: 3, script: [ask, ask, end], reading: 24 }, expected: end.text },
    ],
  },
];
export const raid: Task = {
  id: "raid",
  file: "fix-loop.js",
  title: "Fix the loop",
  type: "loop",
  requires: [],
  goal: 'The agent takes one extra step. Fix the loop so it never calls chat more than limit times. Return the final text, "invalid", "failed" or "limit".',
  starter: `// The agent asks the model once too often. Fix the stopping condition.
// chat(history) and tool(reply) work exactly as in 03-loop.js.
function solve(limit) {
  const history = []
  let steps = 0
  while (steps <= limit) {
    const reply = chat(history)
    steps++
    if (reply.kind === "final") return reply.text
    if (reply.kind !== "tool") return "invalid"
    const result = tool(reply)
    if (result.error) return "failed"
    history.push(result)
  }
  return "limit"
}`,
  hints: [
    "Count the chat calls when limit is 3.",
    "Compare steps with limit before each call, not after.",
    "Use steps < limit. The last allowed call can still return a final answer.",
  ],
  examples: [
    { input: { limit: 3, script: [ask, ask, ask, ask], reading: 24 }, expected: "limit" },
    { input: { limit: 2, script: [ask, end], reading: 24 }, expected: end.text },
  ],
};
export const exercises = [...tasks, raid];

export const draftFile = (chapter: number, round: number) =>
  aiRounds[chapter - 2]?.[round]?.file ?? `chapter-${chapter + 1}-round-${round + 1}.js`;

// Chapter two runs locally. Keep it out of the agent lab's server submission list.
export const loopTasks: Task[] = [
  {
    id: "shells",
    title: "Number the shells",
    goal: "Write collect(n) to return the numbers from 0 up to, but excluding, n. For 4 shells, return [0, 1, 2, 3].",
    hints: [
      "Start your counter at zero.",
      "Add the counter to values with values.push(i).",
      "Increase i by one each time and stop before n.",
    ],
    examples: [
      { input: 0, expected: [] },
      { input: 1, expected: [0] },
      { input: 4, expected: [0, 1, 2, 3] },
      { input: 7, expected: [0, 1, 2, 3, 4, 5, 6] },
    ],
  },
  {
    id: "countdown",
    title: "Count down",
    goal: "Write collect(n) to count down from n to 1. For 4, return [4, 3, 2, 1]. Leave zero out.",
    hints: [
      "Start your counter at n.",
      "Push the current number before changing it.",
      "Decrease the counter by one while it is positive.",
    ],
    examples: [
      { input: 0, expected: [] },
      { input: 1, expected: [1] },
      { input: 4, expected: [4, 3, 2, 1] },
      { input: 7, expected: [7, 6, 5, 4, 3, 2, 1] },
    ],
  },
  {
    id: "evens",
    title: "Collect even numbers",
    goal: "Write collect(n) to return only the even numbers from 0 up to, but excluding, n. For 5, return [0, 2, 4].",
    hints: [
      "Zero is even.",
      "Try a loop that takes two steps at a time.",
      "Test both even and odd values of n.",
    ],
    examples: [
      { input: 0, expected: [] },
      { input: 1, expected: [0] },
      { input: 4, expected: [0, 2] },
      { input: 5, expected: [0, 2, 4] },
      { input: 8, expected: [0, 2, 4, 6] },
    ],
  },
].map((lesson, round) => ({
  ...lesson,
  file: draftFile(1, round),
  type: "collect" as const,
  requires: [],
  starter: `function collect(n) {
  const values = [];
  // Write your loop here.
  return values;
}`,
}));

const chapters = [tasks, loopTasks, ...aiRounds];
const allTasks = [...chapters.flat(), raid];
export function roundTask(chapter: number, round: number) {
  const task = chapters[chapter]?.[round];
  if (!task) throw Error("Unknown exercise");
  return task;
}
export function validate(list = chapters.flat(), extra = [raid]) {
  const ids = new Set([...list, ...extra].map((t) => t.id));
  if (!list.length || ids.size !== list.length + extra.length)
    throw Error("Duplicate or empty task list");
  const seen = new Set<string>();
  for (const t of [...list, ...extra]) {
    if (!t.starter.trim() || !t.examples.length || t.hints.length !== 3 || !t.id.match(/^[a-z]+$/))
      throw Error("Incomplete task");
    if (t.requires.some((id) => !seen.has(id))) throw Error("Unknown prerequisite or cycle");
    seen.add(t.id);
  }
}
export function getTask(id: string) {
  const task = allTasks.find((t) => t.id === id);
  if (!task) throw Error("Unknown task");
  return task;
}
