import type Phaser from "phaser";
import { skyPeriodMs } from "./assets.config";
import { createSkyEffects, skyMask } from "./sky-effects";

const width = 1536;
const height = 864;
const tau = Math.PI * 2;

// Vary the height and shape of each figure so a moving slice of the sky
// always has something to follow above or below the island.
const figures: [number, number][][] = [
  [
    [62, 323],
    [119, 289],
    [145, 334],
    [213, 367],
    [239, 322],
    [174, 290],
    [145, 334],
  ],
  [
    [308, 621],
    [366, 654],
    [401, 604],
    [465, 618],
    [506, 557],
  ],
  [
    [469, 146],
    [527, 189],
    [609, 160],
    [577, 115],
    [527, 189],
    [551, 236],
  ],
  [
    [667, 475],
    [709, 423],
    [787, 444],
    [842, 376],
    [864, 410],
    [787, 444],
    [803, 504],
  ],
  [
    [937, 717],
    [996, 670],
    [1036, 698],
    [1078, 656],
    [1154, 677],
  ],
  [
    [1010, 182],
    [1083, 135],
    [1131, 182],
    [1095, 238],
    [1010, 182],
    [966, 208],
  ],
  [
    [1261, 367],
    [1303, 415],
    [1378, 391],
    [1418, 441],
    [1372, 479],
    [1303, 415],
  ],
  [
    [1375, 747],
    [1408, 679],
    [1482, 665],
    [1457, 611],
  ],
];

// Interpolate a repeating grid so wisps join at the edges of the texture.
function noiseGrid(size: number, random: () => number) {
  const cells = Float32Array.from({ length: size * size }, random);
  return (u: number, v: number) => {
    const x = u * size,
      y = v * size;
    const col = Math.floor(x),
      row = Math.floor(y);
    const a = col % size,
      b = (a + 1) % size;
    const top = (row % size) * size,
      bottom = ((row + 1) % size) * size;
    const t = x - col,
      s = y - row;
    const dx = t * t * (3 - 2 * t),
      dy = s * s * (3 - 2 * s);
    return (
      (cells[top + a] * (1 - dx) + cells[top + b] * dx) * (1 - dy) +
      (cells[bottom + a] * (1 - dx) + cells[bottom + b] * dx) * dy
    );
  };
}

function paintDust(ctx: CanvasRenderingContext2D, random: () => number) {
  // Sample once at half resolution. Only the finished layer moves per frame.
  const dust = ctx.createImageData(width / 2, height / 2);
  const broad = noiseGrid(6, random),
    detail = noiseGrid(24, random),
    grain = noiseGrid(112, random);
  for (let x = 0; x < dust.width; x++) {
    const u = x / dust.width;
    const blue = (1 + Math.cos(tau * u * 2)) / 2;
    for (let y = 0; y < dust.height; y++) {
      const v = y / dust.height;
      const n = broad(u, v) * 0.58 + detail(u, v) * 0.3 + grain(u, v) * 0.12;
      const bend = v + 0.22 * (n - 0.5) + 0.16 * Math.sin(tau * u * 2);
      const band = Math.abs(Math.cos(tau * bend));
      const i = (y * dust.width + x) * 4;
      dust.data[i] = 105 - 75 * blue;
      dust.data[i + 1] = 84 + 94 * blue;
      dust.data[i + 2] = 247;
      dust.data[i + 3] = Math.max(0, n - 0.22) * (24 + 112 / (1 + band * band * 24));
    }
  }
  ctx.putImageData(dust, 0, 0);
  ctx.globalCompositeOperation = "copy";
  ctx.drawImage(ctx.canvas, 0, 0, dust.width, dust.height, 0, 0, width, height);
  ctx.globalCompositeOperation = "source-over";
}

function jewel(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  const halo = ctx.createRadialGradient(x, y, 0, x, y, r * 6);
  halo.addColorStop(0, color + "aa");
  halo.addColorStop(0.27, color + "3a");
  halo.addColorStop(1, color + "00");
  ctx.fillStyle = halo;
  ctx.fillRect(x - r * 6, y - r * 6, r * 12, r * 12);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - r * 3.6);
  ctx.quadraticCurveTo(x + r * 0.22, y - r * 0.25, x + r * 2.8, y);
  ctx.quadraticCurveTo(x + r * 0.22, y + r * 0.25, x, y + r * 3.6);
  ctx.quadraticCurveTo(x - r * 0.22, y + r * 0.25, x - r * 2.8, y);
  ctx.quadraticCurveTo(x - r * 0.22, y - r * 0.25, x, y - r * 3.6);
  ctx.fill();
  ctx.fillStyle = "#fffaf1";
  ctx.beginPath();
  ctx.arc(x, y, r * 0.75, 0, tau);
  ctx.fill();
}

export function createStarfield(scene: Phaser.Scene, random: () => number) {
  const texture = scene.textures.createCanvas("constellations", width, height);
  if (!texture) throw new Error("Cannot create star field");
  const ctx = texture.getContext();
  paintDust(ctx, random);
  for (let i = 0; i < 1250; i++) {
    const x = random() * width,
      y = random() * height;
    ctx.globalAlpha = 0.14 + random() * 0.6;
    ctx.fillStyle = i % 4 ? "#cfddff" : "#ffdeb6";
    ctx.beginPath();
    ctx.arc(x, y, 0.35 + random() ** 3 * 0.95, 0, tau);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Smaller, unconnected clusters fill the space between the bright figures.
  for (const [x, y] of [
    [153, 533],
    [371, 318],
    [661, 729],
    [788, 120],
    [1097, 513],
    [1317, 174],
  ]) {
    jewel(ctx, x, y, 2.4, "#c6bbff");
    for (let i = 0; i < 35; i++) {
      const angle = random() * tau,
        radius = 9 + random() ** 2 * 58;
      const dx = radius * Math.cos(angle);
      ctx.fillStyle = i % 3 ? "#b1c9ff99" : "#ffdebbbf";
      ctx.beginPath();
      ctx.arc(x + dx, y + radius * 0.45 * Math.sin(angle) - dx * 0.42, 0.4 + random() * 0.9, 0, tau);
      ctx.fill();
    }
  }
  for (const [i, points] of figures.entries()) {
    const tint = i % 2 ? "#ffcf89" : "#96e5ff";
    ctx.strokeStyle = tint + "70";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (const [x, y] of points) ctx.lineTo(x, y);
    ctx.stroke();
    for (const [j, [x, y]] of points.entries())
      jewel(ctx, x, y, j === 1 ? 3.6 : 1.6 + random() * 1.2, tint);
  }
  texture.refresh();
  const layer = scene.add.tileSprite(0, 0, width, height, texture).setOrigin(0);
  const effects = createSkyEffects(scene, layer, figures, width, height);
  let offset = 0;
  let travel = 0;
  return {
    effects,
    isSky: skyMask(scene),
    resize(w: number, h: number) {
      if (!w || !h) return;
      effects.clear();
      // Integer buffer sizes avoid reallocating the tile canvas on every frame.
      const scale = Math.max(w / width, h / height, 0.65);
      layer.setSize(Math.max(1, Math.round(w / scale)), Math.max(1, Math.round(h / scale)));
      // Show more of the sky on narrow screens without stretching the figures.
      const zoom = Math.max(0.76, Math.min(1, w / h));
      layer.setTileScale(zoom);
      // Frame the gold kite above Sagar on the initial portrait view.
      offset = w < h ? 1083 - layer.width / (2 * zoom) : 0;
      layer.tilePositionX = offset + travel;
      layer.tilePositionY = (height - layer.height / zoom) / 2;
      layer.setDisplaySize(w, h);
    },
    move(delta: number) {
      travel += (width * 0.69 * Math.min(delta, 75)) / skyPeriodMs;
      layer.tilePositionX = offset + travel;
    },
  };
}
