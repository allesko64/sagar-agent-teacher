import type Phaser from "phaser";

type Point = { x: number; y: number };
type Figure = [number, number][];
type Highlight = { figure: Figure; ox: number; oy: number; color: number };
type Mark = Point & { age: number; hit?: Highlight };
const ice = 0x9feeff,
  gold = 0xffd078;
const range = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

// Read a small silhouette once. No per-pointer GPU reads or rectangular
// dead zones between the flippers when the player pans or zooms.
export function skyMask(scene: Phaser.Scene) {
  const mask = document.createElement("canvas");
  mask.width = 192;
  mask.height = 128;
  const ctx = mask.getContext("2d");
  if (!ctx) throw Error("Cannot create sky mask");
  ctx.drawImage(scene.textures.get("sagar").getSourceImage() as HTMLImageElement, 0, 0, 192, 128);
  const pixels = ctx.getImageData(0, 0, 192, 128).data;
  return (p: Point, frame: Point & { scale: number }) => {
    if (!frame.scale) return false;
    const x = Math.floor((p.x - frame.x) / (8 * frame.scale) + 96);
    const y = Math.floor((p.y - frame.y) / (8 * frame.scale) + 64);
    return x < 0 || x >= 192 || y < 0 || y >= 128 || pixels[(y * 192 + x) * 4 + 3] < 75;
  };
}

export function createSkyEffects(
  scene: Phaser.Scene,
  layer: Phaser.GameObjects.TileSprite,
  figures: Figure[],
  width: number,
  height: number,
) {
  const g = scene.add.graphics().setBlendMode("ADD");
  const marks: Mark[] = [],
    trail: Mark[] = [];
  let cursor: Point | undefined;
  let dirty = false;
  const scaleX = () => layer.tileScaleX * layer.scaleX,
    scaleY = () => layer.tileScaleY * layer.scaleY;

  // Find the nearest copy, including figures straddling a repeating tile edge.
  function nearest(p: Point, radius: number) {
    const u = p.x / scaleX() + layer.tilePositionX,
      v = p.y / scaleY() + layer.tilePositionY;
    let hit: Highlight | undefined;
    for (const [i, figure] of figures.entries()) {
      for (const [x, y] of figure) {
        const ox = Math.round((u - x) / width) * width,
          oy = Math.round((v - y) / height) * height;
        const d = Math.hypot((x + ox - u) * scaleX(), (y + oy - v) * scaleY());
        if (d >= radius) continue;
        radius = d;
        hit = { figure, ox, oy, color: i % 2 ? gold : ice };
      }
    }
    return hit;
  }
  function jewel(x: number, y: number, r: number, color: number, alpha: number) {
    g.fillStyle(color, 0.09 * alpha)
      .fillCircle(x, y, 2.8 * r)
      .fillStyle(color, 0.2 * alpha)
      .fillCircle(x, y, 1.38 * r)
      .fillStyle(color, 0.85 * alpha)
      .fillEllipse(x, y, 4 * r, 0.52 * r)
      .fillEllipse(x, y, 0.52 * r, 5 * r)
      .fillStyle(0xffffff, alpha)
      .fillCircle(x, y, r * 0.66);
  }
  function trace(hit: Highlight, alpha: number) {
    const { figure, ox, oy, color } = hit;
    let prev: Point | undefined;
    for (const [x, y] of figure) {
      const px = (x + ox - layer.tilePositionX) * scaleX(),
        py = (y + oy - layer.tilePositionY) * scaleY();
      if (prev)
        g.lineStyle(5, color, 0.13 * alpha)
          .lineBetween(prev.x, prev.y, px, py)
          .lineStyle(1.4, color, 0.9 * alpha)
          .lineBetween(prev.x, prev.y, px, py);
      jewel(px, py, 3.7, color, alpha);
      prev = { x: px, y: py };
    }
  }
  function interact(p: Point, tap: boolean, still: boolean) {
    if (tap) {
      cursor = undefined;
      if (marks.length === 7) marks.shift();
      marks.push({ x: p.x, y: p.y, age: 0, hit: nearest(p, 34) });
    } else {
      cursor = p;
      const last = trail.at(-1);
      if (still || (last && range(last, p) < 8)) return;
      if (trail.length === 24) trail.shift();
      trail.push({ x: p.x, y: p.y, age: 0 });
    }
  }
  function burst(mark: Mark) {
    const { x, y, age } = mark;
    if (age >= 0.85) return;
    const p = age / 0.85,
      fade = 1 - p;
    const radius = (1 - fade ** 3) * Math.min(98, scene.scale.width * 0.19);
    g.lineStyle(2, ice, fade * 0.56)
      .strokeCircle(x, y, radius)
      .lineStyle(1, gold, 0.62 * fade)
      .strokeCircle(x, y, radius * 0.75);
    for (let i = 0; i < 14; i++) {
      const a = i * 2.4 + p * 0.4,
        dist = radius * (0.55 + (i % 5) * 0.16);
      jewel(
        x + Math.cos(a) * dist,
        y + Math.sin(a) * dist,
        fade * (i % 3 ? 1.4 : 2.6),
        i % 2 ? ice : gold,
        fade,
      );
    }
    // A comet runs out of the ripple, toward the roomier side of the sky.
    const angle = 0.65 + 0.38 * Math.sin(x * 0.09 + y * 0.04);
    const distance = Math.min(scene.scale.width * 0.64, 385) * (1 - fade * fade);
    const dx = (x < scene.scale.width / 2 ? 1 : -1) * Math.cos(angle);
    const dy = (y < scene.scale.height * 0.35 ? 1 : -1) * Math.sin(angle);
    const hx = x + dx * distance,
      hy = y + dy * distance;
    const length = Math.min(distance, 124 * fade);
    for (const size of [6, 2]) {
      const r = size * fade;
      g.fillStyle(ice, fade * (size === 6 ? 0.21 : 0.92)).fillTriangle(
        hx + dy * r,
        hy - dx * r,
        hx - dy * r,
        hy + dx * r,
        hx - dx * length,
        hy - dy * length,
      );
    }
    jewel(hx, hy, 5 * fade, ice, fade);
  }
  function step(ms: number, still: boolean) {
    if (!cursor && !marks.length && !trail.length && !dirty) return;
    g.clear();
    dirty = !!cursor || !!marks.length || !!trail.length;
    const dt = Math.min(75, ms) / 1000;
    while (trail.length && trail[0].age > 0.42) trail.shift();
    for (const [i, m] of trail.entries()) {
      m.age += dt;
      if (still) continue;
      const f = Math.max(0, 1 - m.age / 0.42);
      jewel(m.x + Math.sin(m.y) * 6, m.y + (1 - f) * 14, 1.9 * f, i % 3 ? ice : gold, f);
    }
    if (cursor) {
      const hit = nearest(cursor, 44);
      if (hit) trace(hit, 0.86);
    }
    while (marks.length && marks[0].age > 3.6) marks.shift();
    for (const [i, m] of marks.entries()) {
      const alpha = Math.min(1, 3.6 - m.age);
      const prev = marks[i - 1];
      if (prev && range(prev, m) < 290) {
        g.lineStyle(1.6, gold, Math.max(0, Math.min(0.72, 3.6 - prev.age))).lineBetween(
          prev.x,
          prev.y,
          m.x,
          m.y,
        );
      }
      if (m.hit && m.age < 1.6) trace(m.hit, Math.min(1, 1.6 - m.age));
      if (!still) burst(m);
      jewel(m.x, m.y, still ? 5 : 4.5 + 3 * Math.exp(-m.age * 5), gold, alpha);
      m.age += dt;
    }
  }
  return {
    interact,
    step,
    leave: () => {
      cursor = undefined;
    },
    clear() {
      marks.length = trail.length = 0;
      cursor = undefined;
      g.clear();
      dirty = false;
    },
    pull(x: number, y: number) {
      if (!cursor) return 0;
      const d = Math.hypot(x - cursor.x, y - cursor.y);
      return Math.max(0, 1 - d / 134) ** 2;
    },
    get cursor() {
      return cursor;
    },
  };
}
