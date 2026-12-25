import type Phaser from "phaser";
import { campFrame, starSpots } from "./assets.config";
import type { SeaInput } from "./bus";

type Sound = (name: "bubble" | "star" | "pet") => void;
const tau = Math.PI * 2;
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(n, max));
const mod = (n: number, m: number) => ((n % m) + m) % m;

// The coral branches pivot with the current. Only the flexible tips move far.
function reef(scene: Phaser.Scene, layer: Phaser.GameObjects.Container) {
  const tex = scene.textures.createCanvas("kelp", 80, 225);
  if (!tex) throw Error("Reef texture unavailable");
  const ctx = tex.getContext();
  const green = ctx.createLinearGradient(40, 0, 40, 221);
  green.addColorStop(0, "#d6ff9b");
  green.addColorStop(0.34, "#62d698");
  green.addColorStop(1, "#046978");
  ctx.fillStyle = green;
  ctx.fill(new Path2D("M39 225 C43 158 -11 149 25 91 S37 32 61 0 C61 52 79 55 51 108 S68 157 39 225"));
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#daffad72";
  ctx.stroke(new Path2D("M39 219 C48 158 4 154 41 96 Q61 70 58 23"));
  tex.refresh();
  const blades = Array.from({ length: 12 }, (_, i) => {
    const stem = scene.add
      .image(0, 0, "kelp")
      .setOrigin(0.5, 1)
      .setAlpha(0.78)
      .setFlipX(i % 2 === 1);
    layer.add(stem);
    return stem;
  });
  const corals = Array.from({ length: 8 }, (_, i) => {
    const fan = scene.add.graphics().setAlpha(0.53);
    for (const [width, color] of [
      [10, 0xbd556e],
      [6, 0xff9579],
      [2, 0xffd0ac],
    ]) {
      fan.lineStyle(width, color, 0.87);
      fan
        .beginPath()
        .moveTo(0, 0)
        .lineTo(1, -27)
        .lineTo(-9, -41)
        .lineTo(-8, -54)
        .moveTo(0, -21)
        .lineTo(12, -30)
        .lineTo(11, -44)
        .strokePath();
      fan
        .fillStyle(color, 0.95)
        .fillCircle(-8, -54, width / 2)
        .fillCircle(11, -44, width / 2);
    }
    layer.add(fan);
    return { fan, angle: ((i % 4) - 1.5) * 22 };
  });
  return (w: number, h: number, t: number, unit: number) => {
    blades.forEach((leaf, i) => {
      const right = i >= 6;
      leaf
        .setPosition(right ? w - 11 : 11, h * (right ? 0.82 : 0.8))
        .setAngle((right ? -1 : 1) * ((i % 6) * 13 - 8) + 6 * Math.sin(t * 1.32 + i))
        .setScale(unit * (0.5 + 0.13 * (i % 3)));
    });
    corals.forEach(({ fan, angle }, i) => {
      fan
        .setPosition(i >= 4 ? w - 33 : 19, h * (i >= 4 ? 0.86 : 0.88))
        .setAngle(angle + 3 * Math.sin(t * 1.4 + i))
        .setScale(unit * (0.71 + (i % 3) * 0.16));
    });
  };
}

// Split the illustrated flippers at their shoulders, keeping the joints
// overlapped beneath the shell throughout the stroke.
function baby(scene: Phaser.Scene) {
  const source = scene.textures.get("bittu").getSourceImage() as HTMLImageElement;
  const parts = [
    {
      key: "bittuBack",
      bounds: [0, 230, 360, 370],
      x: 309,
      y: 456,
      path: "M0 235 L131 235 L353 416 L271 592 L0 560Z",
      cut: "M0 220 L123 220 L331 402 Q215 415 170 557 L0 527Z",
    },
    {
      key: "bittuFront",
      bounds: [690, 610, 560, 414],
      x: 778,
      y: 738,
      path: "M698 736 Q730 596 863 715 L1238 882 L1245 1024 L691 1024 L698 867Z",
      cut: "M721 769 L868 759 L1247 869 L1255 1024 L710 1024 L716 847Z",
    },
  ];
  const shell = scene.textures.createCanvas("bittuShell", 1536, 1024);
  if (!shell) throw Error("Camp texture unavailable");
  const ctx = shell.getContext();
  ctx.drawImage(source, 0, 0);
  const fins = parts.map(({ key, x, y, path, cut, bounds }) => {
    const [left, top, width, height] = bounds;
    const tex = scene.textures.createCanvas(key, width, height);
    if (!tex) throw Error("Flipper texture unavailable");
    const brush = tex.getContext();
    brush.translate(-left, -top);
    brush.clip(new Path2D(path));
    brush.drawImage(source, 0, 0);
    tex.refresh();
    ctx.save();
    ctx.globalCompositeOperation = "destination-out";
    ctx.fill(new Path2D(cut));
    ctx.restore();
    return scene.add.image(x, y, key).setOrigin((x - left) / width, (y - top) / height);
  });
  shell.refresh();
  const body = scene.add.container(-768, -512, [
    fins[0],
    scene.add.image(0, 0, "bittuShell").setOrigin(0),
    fins[1],
  ]);
  const glow = scene.add.circle(1086, 270, 44, 0xffce45, 0.2).setBlendMode("ADD");
  body.add(glow);
  const hearts = [0, 1, 2].map(() =>
    scene.add
      .text(0, 0, "♥", {
        fontFamily: "Arial",
        fontSize: "66px",
        color: "#ff6685",
        stroke: "#fff5d8",
        strokeThickness: 6,
      })
      .setOrigin(0.5),
  );
  body.add(hearts);
  let love = 2;
  return {
    body,
    pet: () => {
      love = 0;
    },
    step(t: number, dt: number, still: boolean) {
      love += dt;
      fins[0].angle = still ? 0 : Math.sin(t * 2) * 3;
      fins[1].angle = still ? 0 : Math.sin(t * 2 + 0.7) * 4;
      body.angle = still ? 0 : Math.sin(t * 1.3) * 0.48;
      glow.alpha = 0.18 + 0.09 * Math.sin(t * 4);
      hearts.forEach((heart, i) => {
        const p = still ? love : love - i * 0.14;
        heart
          .setVisible(p >= 0 && p < 1)
          .setAlpha(still ? 1 : 1 - Math.max(0, p) ** 3)
          .setPosition(252 + i * 74, 367 - (i % 2) * 49 - (still ? 0 : p * 119));
      });
    },
  };
}

export function createOcean(scene: Phaser.Scene, sound: Sound) {
  const add = scene.add,
    layer = add.container().setDepth(20).setVisible(false);
  function attach<T extends Phaser.GameObjects.GameObject>(item: T): T {
    layer.add(item);
    return item;
  }
  const water = attach(add.image(0, 0, "lagoon"));
  const ray = attach(add.image(0, 0, "seaLife", 3)).setAlpha(0.22);
  const sway = reef(scene, layer);
  const shine = attach(add.graphics());
  const schools = Array.from({ length: 15 }, (_, i) => ({
    fish: attach(add.image(0, 0, "seaLife", Math.floor(i / 5) % 2)).setAlpha(0.9),
    x: 0,
    y: 0,
    dx: 0,
    dy: 0,
    vx: 0,
    vy: 0,
  }));
  const stars = starSpots.map(() => ({
    halo: attach(add.circle(0, 0, 1, 0xffda35, 0.36)).setBlendMode("ADD"),
    sprite: attach(add.image(0, 0, "seaLife", 2)),
    age: 2,
  }));
  const shadow = attach(add.ellipse(0, 0, 1, 1, 0x00496d, 0.24));
  const wake = attach(add.graphics());
  const turtle = baby(scene);
  const island = attach(add.container(0, 0, [turtle.body]));
  const surface = attach(add.graphics());
  const bubbles = Array.from({ length: 26 }, (_, i) => ({
    x: 0,
    y: 0,
    r: 5 + (i % 8),
    offset: 0,
    age: 1,
  }));
  const splashes = Array.from({ length: 10 }, () => ({ x: 0, y: 0, age: 2 }));
  let splash = 0,
    t = 0,
    age = 0;
  function ripple(x: number, y: number) {
    Object.assign(splashes[splash++ % splashes.length], { x, y, age: 0 });
  }
  function interact(input: SeaInput, still: boolean) {
    if (input.kind === "pet") {
      turtle.pet();
      sound("pet");
      return;
    }
    if (input.kind === "star") {
      const s = stars[input.index];
      if (!s) return;
      s.age = 0;
      ripple(s.sprite.x, s.sprite.y);
      sound("star");
      return;
    }
    const { x, y, tap } = input;
    if (tap) ripple(x, y);
    for (const f of schools) {
      if (still || !f.fish.visible) continue;
      const dx = f.x - x,
        dy = f.y - y,
        d = Math.hypot(dx, dy);
      const impulse = Math.max(0, 1 - d / (tap ? 150 : 95)) * 660;
      if (!impulse) continue;
      f.vx = d < 1 ? impulse : (impulse * dx) / d;
      f.vy = (impulse * dy) / Math.max(d, 1);
    }
    const b = bubbles.find((b) => b.age > 0.4 && Math.hypot(b.x - x, b.y - y) < b.r + (tap ? 14 : 3));
    if (b) {
      ripple(b.x, b.y);
      b.offset += scene.scale.height * 0.63;
      b.age = 0;
    }
    if (tap || b) sound("bubble");
  }
  function render(delta: number, still: boolean) {
    const { width: w, height: h } = scene.scale;
    const small = w < 720 || h < 510,
      dt = Math.min(delta, 65) / 1000;
    age += dt;
    if (!still) t += dt;
    const a = still ? 0 : t,
      unit = clamp(Math.min(w, h) / 730, 0.64, 1.4);
    const frame = campFrame(w, h),
      span = frame.scale * 1536;
    const bob = still ? 0 : Math.sin(t * 1.42) * 4 + Math.max(0, 1 - age / 0.52) ** 2 * 46;
    const x = frame.x,
      y = frame.y + bob;
    island.setScale(frame.scale).setPosition(x, y);
    turtle.step(a, dt, still);
    shadow.setPosition(x, y + span * 0.12).setDisplaySize(span * 0.79, span * 0.35);
    water
      .setPosition(w / 2 + Math.sin(a * 0.21) * 7, h / 2 + Math.sin(a * 0.32) * 5)
      .setDisplaySize(Math.max(w + 24, h * 0.73), Math.max(h + 20, w * 0.49));
    const swim = mod(t + 6, 34) / 17;
    sway(w, h, a, unit);
    ray
      .setVisible(!still && swim <= 1)
      .setPosition(-230 * unit + swim * (w + 460 * unit), h * (0.28 + swim * 0.36))
      .setAngle(15)
      .setDisplaySize(350 * unit, (275 + 14 * Math.sin(a * 2)) * unit);
    shine.clear();
    for (let i = 0; i < (small ? 24 : 52); i++) {
      const sx = mod(w * i * 0.618 + a * 5, w),
        sy = h * mod(i * 0.379, 1) + Math.sin(a + i) * 7;
      const k = Math.max(0, Math.sin(a * 1.5 + i * 17)) ** 5;
      if (k < 0.08) continue;
      shine
        .fillStyle(0xfff8cf, 0.8 * k)
        .fillEllipse(sx, sy, 15 * k, 2)
        .fillEllipse(sx, sy, 2, 10 * k);
    }
    // The school follows a looping path. Damped offsets let individual
    // fish flee a pointer and then rejoin their neighbours.
    schools.forEach((f, i) => {
      const n = Math.floor(i / 5),
        j = i % 5,
        dir = n === 1 ? -1 : 1;
      f.fish.visible = !small || j < 3;
      if (!f.fish.visible) return;
      const path =
        mod(
          [0.17, 0.78, 0.64][n] * w +
            130 +
            a * (34 + n * 6) * dir -
            Math.floor((j + 1) / 2) * 54 * dir * unit,
          w + 360,
        ) - 130;
      f.vx *= Math.exp(-4 * dt);
      f.vy *= Math.exp(-4 * dt);
      f.dx = (f.dx + f.vx * dt) * Math.exp(-1.1 * dt);
      f.dy = (f.dy + f.vy * dt) * Math.exp(-1.1 * dt);
      f.x = path + f.dx;
      f.y =
        h * [0.29, 0.68, 0.87][n] + Math.sin(a * 1.1 + i) * 13 + (j % 2 ? 1 : -1) * j * 9 * unit + f.dy;
      const size = (j ? 44 : 57) * unit;
      f.fish
        .setPosition(f.x, f.y)
        .setFlipX(dir * (36 + n * 6) + f.vx < 0)
        .setDisplaySize(size, size)
        .setAngle(Math.sin(a * 4 + i) * 6 + clamp(f.vy * 0.1, -25, 25) * dir);
    });
    stars.forEach(({ halo, sprite }, i) => {
      stars[i].age += dt;
      const [u, v] = starSpots[i],
        p = stars[i].age;
      const light = Math.max(0, 1 - p),
        size = (i === 1 ? 65 : 79) * unit;
      const sx = w * u,
        sy = h * v;
      halo
        .setPosition(sx, sy)
        .setDisplaySize(size * 1.24, size * 1.24)
        .setAlpha(light * 0.65);
      sprite
        .setPosition(sx, sy)
        .setDisplaySize(size, size)
        .setAngle(i * 37 + 13 + (still ? 0 : light * 32 * Math.sin(p * 23)));
    });
    wake.clear();
    for (let i = 0; i < 3; i++) {
      const p = mod(a * 0.36 + i / 3, 1);
      wake
        .lineStyle(2, 0xddfff8, 0.35 * (1 - p))
        .strokeEllipse(x, y + span * 0.07, span * (0.85 + 0.26 * p), span * (0.41 + 0.22 * p), 96);
    }
    surface.clear();
    if (!still && age < 1.2) {
      for (let i = 0; i < (small ? 26 : 62); i++) {
        const p = age / (0.65 + (i % 5) * 0.12),
          u = tau * i * 0.618;
        if (p >= 1) continue;
        surface
          .fillStyle(0xeaffff, 1 - p)
          .fillCircle(
            x + span * (0.38 + p * 0.19) * Math.cos(u),
            y + span * (0.09 + (0.18 + p * 0.11) * Math.sin(u) - p * (1 - p) * 0.56),
            unit * (3 + (i % 6)),
          );
      }
    }
    for (const s of splashes) {
      s.age += dt * 1.65;
      if (s.age > 1) continue;
      const d = still ? 34 : 18 + s.age * 106;
      surface.lineStyle(2, 0xffffff, 0.87 * (1 - s.age)).strokeEllipse(s.x, s.y, d, d * 0.58);
    }
    bubbles.forEach((b, i) => {
      b.age += dt;
      if (small && i > 13) {
        b.x = -90;
        return;
      }
      b.y = h + 15 - mod(i * h * 0.38197 + a * (18 + (i % 9)) + b.offset, h + 30);
      b.x = mod(i * 0.618 * w + Math.sin(a * 1.25 + i) * 12, w);
      if (b.age < 0.4 || Math.hypot((b.x - x) / span, ((b.y - y) * 1.45) / span) < 0.44) {
        b.x = -90;
        return;
      }
      const r = b.r * unit;
      surface.lineStyle(1.2, 0xeaffff, 0.65).strokeCircle(b.x, b.y, r);
      surface.fillStyle(0xb1fff8, 0.15).fillCircle(b.x, b.y, r);
      surface.fillStyle(0xffffff, 0.86).fillEllipse(b.x - r * 0.28, b.y - r * 0.58, r * 0.48, r * 0.25);
    });
    return { ...frame, y };
  }
  return {
    render,
    interact,
    show(on: boolean) {
      layer.visible = on;
      if (on) age = 0;
    },
  };
}
