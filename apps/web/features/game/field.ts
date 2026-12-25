import * as Phaser from "phaser";
import { halfTile, plots, projectTile } from "./assets.config";
import type { Site } from "./village";

type Brush = Phaser.GameObjects.Graphics;
type Point = { x: number; y: number };

function diamond({ x, y }: Point, r: number) {
  return [
    new Phaser.Math.Vector2(x, y - r / 2),
    new Phaser.Math.Vector2(x + r, y),
    new Phaser.Math.Vector2(x, y + r / 2),
    new Phaser.Math.Vector2(x - r, y),
  ];
}

export function highlight(brush: Brush, r: number) {
  const outline = diamond({ x: 0, y: 0 }, r);
  brush
    .clear()
    .fillStyle(0xffd766, 0.2)
    .fillPoints(outline, true)
    .lineStyle(4, 0xfff4a6, 1)
    .strokePoints(outline, true);
}

// Lane centers and pavers follow the same two diagonal axes as the plots.
// Corner plots turn once, so every road joins the center without a diagonal shortcut.
export function lane(s: Site, t: number) {
  const length = Math.abs(s.u) + Math.abs(s.v);
  const progress = length * t;
  return projectTile(
    s.u - Math.sign(s.u) * Math.min(Math.abs(s.u), progress),
    s.v - Math.sign(s.v) * Math.max(0, progress - Math.abs(s.u)),
  );
}

function paving(g: Brush, sites: Site[]) {
  const placed = new Set<string>();
  for (const s of sites) {
    const count = (Math.abs(s.u) + Math.abs(s.v)) * 2;
    for (let i = 0; i <= count; i++) {
      const p = lane(s, count ? i / count : 0);
      const key = p.x + "," + p.y;
      if (placed.has(key)) continue;
      placed.add(key);
      g.fillStyle(0x624019, 0.55).fillPoints(diamond({ ...p, y: p.y + 4 }, 24), true);
      g.fillStyle(i % 3 === 0 ? 0xe2bb82 : 0xcca775).fillPoints(diamond(p, 23), true);
      g.lineStyle(2, 0xffe8ae, 0.65).strokePoints(diamond(p, 21).slice(0, 2));
    }
  }
}

function drawGrid(g: Brush) {
  for (const plot of plots) {
    for (let du = -2; du <= 2; du++)
      for (let dv = -2; dv <= 2; dv++) {
        const p = projectTile(plot.u + du, plot.v + dv);
        // Trim the corners along the curved front and side edges of the grass.
        if (p.x < 173 || p.x > 1340 || p.y > 630 || p.x + 2 * p.y > 2050 || p.x - 2 * p.y < -657)
          continue;
        const cell = diamond(p, halfTile);
        g.fillStyle(0x104d38, (du + dv) % 2 ? 0.17 : 0.11).fillPoints(cell, true);
        g.lineStyle(1.6, 0xf7ffe0, 0.52).strokePoints(cell, true);
      }
    g.lineStyle(3, 0xb9ffe3, 0.92).strokePoints(diamond(plot, halfTile * 2.35), true);
  }
}

export function drawField(g: Brush, locations: Site[], moving: boolean) {
  g.clear();
  const built = locations.filter((s) => s.built);
  if (built.length >= 2) paving(g, built);
  if (moving) drawGrid(g);
  for (const s of locations) {
    const starter = s.id === "workshop";
    if (!s.built && !starter && !built.length) continue;
    if (s.built) {
      // Sunlight falls from the upper left. The footprint stays put on hover.
      const r = s.size * 0.42;
      const corners = diamond(s, r);
      const dx = r * 0.48,
        dy = r * 0.21;
      const shadow = [
        corners[0],
        corners[1],
        ...corners.slice(1, 4).map((p) => new Phaser.Math.Vector2(p.x + dx, p.y + dy)),
        corners[3],
      ];
      g.fillStyle(0x273019, 0.26).fillPoints(shadow, true);
      g.fillStyle(0x533019, 0.32).fillPoints(diamond({ ...s, y: s.y + 7 }, r), true);
    } else if (!moving && starter) {
      const r = halfTile * 2.1;
      g.fillStyle(0x6b4c0f, 0.24).fillPoints(diamond(s, r), true);
      for (const p of diamond(s, r)) {
        g.fillStyle(0x6b3e1f).fillRoundedRect(p.x - 5, p.y - 14, 10, 19, 2);
        g.fillStyle(0xffdc89).fillEllipse(p.x, p.y - 14, 11, 7);
      }
    }
  }
}
