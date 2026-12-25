// All coordinates are pixels in the original 1536 × 1024 painting.
export const art = {
  title: "/game/sagar-sign.webp",
  sagar: "/game/iso-meadow.webp",
  village: "/game/iso-village.webp",
  tree: "/game/village.webp",
  sky: "/game/sky.webp",
  bittu: "/game/bittu.webp",
  lagoon: "/game/lagoon.webp",
  seaLife: "/game/ocean-life.webp",
  cloud: "/game/cloud.webp",
};
export const crossingMs = { first: 3600, repeat: 2400 };
export const thunderClip = { path: "/game/thunder-strike-3s.mp3", impactSeconds: 0.2 };
// Fraction of the crossing at which each pair, then the central bolt, lands.
export const strikeBeats = [0.17, 0.21, 0.245, 0.28] as const;
export const starSpots = [
  [0.125, 0.72],
  [0.87, 0.28],
  [0.81, 0.82],
] as const;
export function campFrame(width: number, height: number) {
  const span = Math.min(
    width * (width < 700 ? 0.96 : 0.74),
    (height - (height < 550 ? 106 : 178)) * 1.5,
  );
  return { x: width / 2, y: height / 2 + 6, scale: Math.max(160, span) / 1536 };
}
export const skyPeriodMs = 132_000;
// One tile spans 96 × 48 art pixels. The two build axes run down-right and down-left.
export const halfTile = 48;
export function projectTile(u: number, v: number) {
  return { x: 748 + (u - v) * halfTile, y: 354 + ((u + v) * halfTile) / 2 };
}
function plot(u: number, v: number, name: string) {
  return { u, v, name, ...projectTile(u, v) };
}
// The first four indices are stable across saved layouts. The rear tip is too narrow to build on.
export const plots = [
  plot(0, 5, "lower left"),
  plot(-5, 0, "upper left"),
  plot(0, -5, "upper right"),
  plot(5, 0, "lower right"),
  plot(0, 0, "center"),
  plot(-5, 5, "left"),
  plot(5, -5, "right"),
  plot(5, 5, "front"),
];
export const raidSpot = { x: 875, y: 565 };
export const facePoint = { x: 1240, y: 700 };
// Raid finale: the bug flees, a light crosses the island, then Sagar opens each eye.
export const finaleMs = { light: 500, wake: 1700, total: 3900 };
export const landmarks = [
  { id: "workshop", label: "Workshop", topic: "Agent loops", frame: 3, size: 254, task: null },
  {
    id: "tree",
    label: "Memory Tree",
    topic: "Retrieval and memory",
    frame: 0,
    size: 276,
    task: "decision",
  },
  {
    id: "dome",
    label: "Shield Dome",
    topic: "Evaluations and safety",
    frame: 1,
    size: 263,
    task: "loop",
  },
  { id: "core", label: "Heart Core", topic: "Model calls", frame: 2, size: 214, task: "tool" },
] as const;
export type Landmark = (typeof landmarks)[number]["id"];
export function framing(width: number, height: number) {
  const short = height < 550;
  const span = Math.min(
    width * (width < 640 ? 0.99 : 0.94),
    Math.max(180, (height - (short ? 86 : 133)) * 1.5),
  );
  return { x: width / 2, y: height / 2 + (short ? 0 : 1), span };
}
// Short synthesized effects, no remote audio files.
export const sounds = {
  twinkle: [
    [720, 1180, 0.18, 0],
    [1560, 1850, 0.25, 0.055],
  ],
  bubble: [[480, 1460, 0.095, 0]],
  pet: [
    [390, 760, 0.14, 0],
    [620, 980, 0.19, 0.1],
  ],
  star: [
    [820, 1500, 0.18, 0],
    [1310, 2060, 0.22, 0.075],
  ],
  tap: [[440, 240, 0.065, 0]],
  fail: [[165, 75, 0.23, 0]],
  task: [[630, 1240, 0.14, 0]],
  build: [
    [95, 40, 0.24, 0.53],
    [1050, 1820, 0.22, 0.93],
  ],
  raid: [
    [195, 730, 0.6, 0.3],
    [880, 1450, 0.35, 1.25],
  ],
  coin: [
    [1250, 1950, 0.1, 0],
    [1510, 2070, 0.13, 0.07],
  ],
} as const;
