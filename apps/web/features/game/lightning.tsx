import type { CSSProperties } from "react";
import { strikeBeats } from "./assets.config";

type Point = [number, number];
// The endpoints stay fixed while smaller forks grow from the main channel.
// Draw each path once per crossing so its glow never flickers between frames.
function bolt(start: Point, end: Point, width: number) {
  let seed = start[0] + 113;
  function noise() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647 - 0.5;
  }
  function split(a: Point, b: Point, depth: number): Point[] {
    if (!depth) return [a];
    const offset = noise() * 0.33;
    const middle: Point = [
      (a[0] + b[0]) / 2 + (b[1] - a[1]) * offset,
      (a[1] + b[1]) / 2 - (b[0] - a[0]) * offset,
    ];
    return [...split(a, middle, depth - 1), ...split(middle, b, depth - 1)];
  }
  const path = (points: Point[]) =>
    "M" + points.map(([x, y]) => Math.round(x) + " " + Math.round(y)).join("L");
  const points = [...split(start, end, 5), end];
  const forks = [5, 11, 17, 23, 28].map((index, i) => {
    const [x, y] = points[index];
    const side = i % 2 === 0 ? 1 : -1;
    const tip: Point = [x + side * (74 + noise() * 86), y + 49 + noise() * 102];
    const arm = split([x, y], tip, 4);
    const [u, v] = arm[7];
    return path([...arm, tip]) + path(split([u, v], [u + side * 12, v + 58], 3));
  });
  return { key: start[0], d: path(points), branches: forks.join(""), width };
}

const waves = [
  [bolt([-15, 86], [389, 306], 2.6), bolt([1015, 59], [620, 294], 2.6)],
  [bolt([158, -10], [458, 305], 3.6), bolt([857, -10], [552, 303], 3.6)],
  [bolt([342, -10], [481, 301], 4.5), bolt([694, -10], [515, 304], 4.5)],
  [bolt([520, -16], [500, 302], 9)],
];

export function Lightning() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1000 600"
      preserveAspectRatio="none"
      fill="none"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      {waves.map((wave, i) => (
        <g
          key={strikeBeats[i]}
          className="bolt-wave"
          style={{ "--lag": strikeBeats[i] - 0.045 } as CSSProperties}
        >
          {wave.map(({ key, d, branches, width }) => (
            <g key={key} className="thunderbolt">
              <path d={branches} stroke="#ffd052" strokeWidth={width > 5 ? 1.8 : 1.05} />
              <path d={d} stroke="#ff8400" strokeWidth={width * 5} opacity=".19" />
              <path d={d} stroke="#ffb700" strokeWidth={width * 2.1} />
              <path d={d} stroke="#ffffea" strokeWidth={width} />
            </g>
          ))}
        </g>
      ))}
    </svg>
  );
}
