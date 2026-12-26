export type Volume = {
  title: string;
  description: string;
  cover: number;
  cloth: string;
  path?: string;
};

// Art coordinates stay independent of chapter order. Only published chapters have a route.
export const volumes: Volume[] = [
  {
    title: "AI Agents",
    description: "Explore how agents make decisions. Code and teach Bittu in three rounds.",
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
    title: "Speech to Text",
    description: "Turn a voice recording into text and check what the model heard.",
    cover: 2,
    cloth: "#166158",
  },
  {
    title: "Text to Speech",
    description: "Make Bittu read a message aloud in a voice you choose.",
    cover: 3,
    cloth: "#384471",
  },
  {
    title: "AI Memory",
    description: "Find the right fact in your notes and use it to answer a question.",
    cover: 4,
    cloth: "#355842",
  },
  {
    title: "Translation",
    description: "Translate a message while keeping names, numbers and code intact.",
    cover: 5,
    cloth: "#9e4329",
  },
  {
    title: "Checking Answers",
    description: "Compare an AI answer with the facts and spot mistakes.",
    cover: 6,
    cloth: "#1c5159",
  },
  {
    title: "Tool Safety",
    description: "Check what an AI agent is asking to do before you let it use a tool.",
    cover: 7,
    cloth: "#772937",
  },
  {
    title: "Voice Commands",
    description: "Use a spoken instruction to control an action on Sagar’s island.",
    cover: 8,
    cloth: "#264477",
  },
];

export const chapterNumber = (index: number) => String(index + 1).padStart(2, "0");

export function slotFor(index: number, current: number) {
  const count = volumes.length;
  const half = Math.floor(count / 2);
  return ((index - current + count + half) % count) - half;
}
