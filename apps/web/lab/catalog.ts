export const version = "agent-loop@1";
export type Example = { input: unknown; expected: unknown };
export type Exercise = "classify" | "dispatch" | "loop";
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
    goal: 'Return the original reply for a final with nonblank text, or a sensor tool call with args.unit equal to "C". For everything else return {kind:"invalid"}.',
    starter: `// Return a valid reply unchanged. Check the kind first.
function solve(reply) {
  // Handle final text and sensor requests here.
  return { kind: "invalid" }
}`,
    hints: [
      "What separates an answer from a request?",
      "Use reply?.kind to handle a missing reply.",
      "Check typeof text before calling trim(). Check the tool name and args?.unit too.",
    ],
    examples: [
      { input: end, expected: end },
      { input: ask, expected: ask },
      { input: { kind: "final", text: "" }, expected: { kind: "invalid" } },
    ],
  },
  {
    id: "tool",
    file: "02-tool.js",
    title: "Call the sensor",
    type: "dispatch",
    requires: ["decision"],
    goal: 'Accept only {name:"sensor", args:{unit:"C"}}. Call sensor() once and return {value:reading}. Return {error:"invalid"} for invalid calls or {error:"failed"} if the sensor throws.',
    starter: `// sensor() is supplied. It returns a number or throws.
function solve(call) {
  // Validate the request before calling the tool.
  return { error: "invalid" }
}`,
    hints: [
      "Check name and unit before doing any work.",
      "Inside try, wrap the sensor reading in an object. Zero is a valid reading.",
      "Use catch to turn a thrown error into the failed result.",
    ],
    examples: [
      { input: { call: ask, reading: 24 }, expected: { value: 24 } },
      { input: { call: { name: "pump" }, reading: 24 }, expected: { error: "invalid" } },
    ],
  },
  {
    id: "loop",
    file: "03-loop.js",
    title: "Stop the loop",
    type: "loop",
    requires: ["tool"],
    goal: 'Call chat(history) at most limit times. For each tool reply append tool(reply) to history. Return the final text, "invalid" for bad replies, "failed" for tool errors or "limit" when out of steps.',
    starter: `// chat(history) returns {kind:"tool"|"final"|"invalid", ...}
// tool(reply) returns {value:number} or {error:"failed"}
function solve(limit) {
  const history = []
  // Each chat call costs one step. Stop immediately on final.
  return "limit"
}`,
    hints: [
      "A zero budget means zero calls.",
      "Use a bounded for loop. Read reply.kind on every step.",
      "Return reply.text immediately on final. Check the tool result for error before history.push(result).",
    ],
    examples: [
      { input: { limit: 2, script: [ask, end], reading: 24 }, expected: end.text },
      { input: { limit: 1, script: [ask], reading: 24 }, expected: "limit" },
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
export function teachingQuestion(ready: boolean) {
  return ready ? "When should a loop stop?" : "What is a loop?";
}
export const chapter = {
  title: "AI Agents",
  lab: "kurma",
  id: version,
  primer:
    "The model can answer or request a tool. Your agent runs that tool, remembers its observation, then asks the model again. One model call uses one step. A final answer on the last allowed step counts.",
  trace: ["Model requests sensor", "Sensor returns 24°C", "Model answers on step 2", "Stop immediately"],
  tasks,
  raid,
};
export function validate(list = tasks, extra = [raid]) {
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
  const task = exercises.find((t) => t.id === id);
  if (!task) throw Error("Unknown task");
  return task;
}
