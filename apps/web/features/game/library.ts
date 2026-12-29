export type Volume = {
  title: string;
  spine?: string;
  description: string;
  cover: number;
  cloth: string;
  path: string;
};

// Art coordinates stay independent of chapter order.
export const volumes: Volume[] = [
  {
    title: "AI Agents",
    description:
      "Week 1 · Design a single agent, verify a sensor call and decide when to hand off or stop.",
    cover: 0,
    cloth: "#123852",
    path: "/play",
  },
  {
    title: "Conditionals and Loops",
    path: "/play?chapter=2",
    description: "Explore how programs choose and repeat actions. Teach Bittu after each round.",
    cover: 1,
    cloth: "#a04429",
  },
  {
    title: "Context & Memory",
    description:
      "Week 1 · Build a context window from recent turns and saved facts. Hand work to a specialist.",
    path: "/play?chapter=3",
    cover: 2,
    cloth: "#166158",
  },
  {
    title: "Data Ingestion",
    description:
      "Week 2 · Index changing delivery notes, handle deletions and check access before search.",
    path: "/play?chapter=4",
    cover: 3,
    cloth: "#384471",
  },
  {
    title: "Search & Retrieval",
    description:
      "Week 2 · Build a retrieval-augmented generation (RAG) pipeline with input and output checks.",
    path: "/play?chapter=5",
    cover: 4,
    cloth: "#355842",
  },
  {
    title: "Agent Evaluations",
    description: "Week 3 · Compare tool traces, calibrate a model judge and catch regressions.",
    path: "/play?chapter=6",
    cover: 5,
    cloth: "#9e4329",
  },
  {
    title: "Agent Security",
    description: "Week 3 · Keep instructions separate from documents and block unauthorized tool calls.",
    path: "/play?chapter=7",
    cover: 6,
    cloth: "#1c5159",
  },
  {
    title: "Deployment & CI/CD",
    spine: "Deployment",
    description: "Week 4 · Check API requests, queue database work and test a container release.",
    path: "/play?chapter=8",
    cover: 7,
    cloth: "#772937",
  },
  {
    title: "Scaling & Alerts",
    description: "Week 5 · Trace MCP calls, budget tokens, cache results and schedule async work.",
    path: "/play?chapter=9",
    cover: 8,
    cloth: "#264477",
  },
  {
    title: "Production Capstone",
    spine: "Capstone",
    description:
      "Week 6 · Review the design, weigh cost against speed and demonstrate a reliable delivery assistant.",
    path: "/play?chapter=10",
    cover: 0,
    cloth: "#624023",
  },
];

export const chapterNumber = (index: number) => String(index + 1).padStart(2, "0");

export function slotFor(index: number, current: number) {
  const count = volumes.length;
  const half = Math.floor(count / 2);
  return ((index - current + count + half) % count) - half;
}
