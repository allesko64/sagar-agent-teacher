import * as Phaser from "phaser";
import type { World } from "../../lab/world";
import { art, facePoint, finaleMs, raidSpot, skyPeriodMs } from "./assets.config";
import { type CueKind, type GameBus, type Stamp, sameStamp } from "./bus";
import { IslandCamera } from "./camera";
import { createOcean } from "./ocean";
import { settlement } from "./settlement";
import { createStarfield } from "./starfield";
import { turtle } from "./turtle";
import { type Site, sites, type Village } from "./village";

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}
class Island extends Phaser.Scene {
  private view?: World;
  private motion: "full" | "reduced" = "reduced";
  private starfield!: ReturnType<typeof createStarfield>;
  private creature!: ReturnType<typeof turtle>;
  private town!: ReturnType<typeof settlement>;
  private cameraRig = new IslandCamera();
  private ocean?: ReturnType<typeof createOcean>;
  private atSea = false;
  private locations: Site[] = [];
  private clock = 0;
  private lastFrame = { x: 0, y: 0, scale: 0 };
  private pointer?: { x: number; y: number };
  private onTurtle = false;
  private root!: Phaser.GameObjects.Container;
  private sagar!: Phaser.GameObjects.Container;
  private bug!: Phaser.GameObjects.Container;
  private cue?: { id: string; done: (outcome: "skipped" | "settled") => void };
  private zoom = 1;
  private celebrating = false;
  private look = 0;
  private wake = 1;
  private sparks: Phaser.GameObjects.GameObject[] = [];
  private needsFrame = true;
  private stars: { dot: Phaser.GameObjects.Arc; speed: number; x: number; y: number; phase: number }[] =
    [];
  constructor(
    private bus: GameBus,
    private stamp: Stamp,
  ) {
    super("island");
  }
  preload() {
    this.load.once("loaderror", this.assetFault, this);
    this.load.spritesheet("village", art.village, { frameWidth: 627, frameHeight: 627 });
    this.load.image("sagar", art.sagar);
    this.load.spritesheet("tree", art.tree, { frameWidth: 627, frameHeight: 627 });
  }
  private assetFault() {
    this.bus.emit("scene.fault", { ...this.stamp, kind: "asset" });
  }
  private updateCursor(point?: { x: number; y: number }) {
    this.pointer = point;
    const onTurtle = !!point && this.lastFrame.scale > 0 && !this.starfield.isSky(point, this.lastFrame);
    if (this.onTurtle === onTurtle) return;
    this.onTurtle = onTurtle;
    if (onTurtle) this.starfield.effects.leave();
    this.bus.emit("map.cursor", { ...this.stamp, onTurtle });
  }
  create() {
    this.load.off("loaderror", this.assetFault, this);
    this.starfield = createStarfield(this, seeded(43));
    const random = seeded(7);
    for (let i = 0; i < 108; i++) {
      const layer = [0, 0, 0, 1, 1, 2][i % 6];
      const x = random(),
        y = random();
      const dot = this.add.circle(
        x * this.scale.width,
        y * this.scale.height,
        0.55 + layer * 0.45 + random() * 0.5,
        i % 3 ? 0xfff6de : 0x98ebff,
        0.6,
      );
      this.stars.push({ dot, speed: [1.5, 2.6, 4.5][layer], x, y, phase: random() * Math.PI * 2 });
    }
    this.root = this.add.container();
    this.sagar = this.add.container(-768, -512);
    this.root.add(this.sagar);
    this.creature = turtle(this, this.sagar);
    this.town = settlement(this, this.sagar);
    this.bug = this.add.container(raidSpot.x, raidSpot.y, [
      this.add.ellipse(0, 26, 97, 35, 0x301644, 0.3),
      ...[-1, 1].flatMap((side) =>
        [-15, 6, 24].map((y) => this.add.ellipse(side * 36, y, 36, 10, 0x291431).setAngle(side * y)),
      ),
      this.add.ellipse(0, 0, 88, 79, 0x511e38),
      this.add.ellipse(0, -6, 79, 67, 0xf94952),
      this.add.ellipse(0, 0, 68, 37, 0x231531),
      ...[-1, 1].map((side) => this.add.ellipse(side * 14, -3, 18, 10, 0xffec91).setAngle(-side * 26)),
    ]);
    this.sagar.add(this.bug);
    const off = [
      this.bus.on("sea.input", (d) => {
        if (sameStamp(d, this.stamp) && this.atSea && this.input.enabled)
          this.ocean?.interact(d.input, this.motion === "reduced");
      }),
      this.bus.on("world.sync", (d) => {
        if (sameStamp(d, this.stamp) && (!this.view || d.revision >= this.view.revision))
          this.sync(d.view, d.village, d.moving);
      }),
      this.bus.on("map.control", (d) => {
        if (!sameStamp(d, this.stamp)) return;
        const input = d.input;
        const { effects, isSky } = this.starfield;
        if (input.kind === "leaveMap") {
          this.updateCursor();
          return effects.leave();
        }
        if (input.kind === "point") {
          if (this.atSea || !this.input.enabled) return;
          const tap = input.action === "tap";
          if (!tap) this.updateCursor(input);
          if (input.action === "track" || !isSky(input, this.lastFrame)) return effects.leave();
          effects.interact(input, tap, this.motion === "reduced");
          if (tap) this.bus.emit("world.sound", { ...this.stamp, effect: "twinkle" });
          return;
        }
        if (input.kind === "hover") this.town.hover(input.target);
        if (input.kind === "pet") this.creature.pet(this.clock, this.motion === "reduced");
        this.cameraRig.control(input, this.locations);
        this.needsFrame = true;
      }),
      this.bus.on("input.policy", (d) => {
        if (!sameStamp(d, this.stamp)) return;
        if (!d.worldEnabled || d.ocean || document.hidden) this.updateCursor();
        if (!d.worldEnabled || d.ocean || document.hidden || this.motion !== d.motion)
          this.starfield.effects.clear();
        this.input.enabled = d.worldEnabled;
        this.cameras.main.setVisible(d.mapVisible);
        if (this.atSea !== d.ocean) {
          this.atSea = d.ocean;
          this.ocean?.show(d.ocean);
          this.root.visible = !d.ocean;
          this.needsFrame = true;
          this.lastFrame.scale = 0;
        }
        if (this.motion === d.motion && !document.hidden) return;
        this.motion = d.motion;
        if (this.motion === "reduced") {
          this.tweens.killAll();
          this.town.settle();
        }
        this.cue?.done("skipped");
        this.needsFrame = true;
      }),
      this.bus.on("cue.play", (d) => {
        if (sameStamp(d, this.stamp)) this.play(d.cueId, d.kind, d.objectives);
      }),
    ];
    const lost = () => this.bus.emit("scene.fault", { ...this.stamp, kind: "context" });
    this.game.canvas.addEventListener("webglcontextlost", lost);
    const cleanup = () => {
      for (const f of off.splice(0)) f();
      this.game.canvas?.removeEventListener("webglcontextlost", lost);
      this.scale.off(Phaser.Scale.Events.RESIZE, this.fit, this);
      this.cue = undefined;
    };
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, cleanup);
    this.events.once(Phaser.Scenes.Events.DESTROY, cleanup);
    this.scale.on(Phaser.Scale.Events.RESIZE, this.fit, this);
    this.fit();
    this.bus.emit("scene.ready", this.stamp);
    // Load the destination after the home map is playable.
    this.load.image("bittu", art.bittu);
    this.load.image("lagoon", art.lagoon);
    this.load.image("cloud", art.cloud);
    this.load.spritesheet("seaLife", art.seaLife, { frameWidth: 384, frameHeight: 384 });
    this.load.once("complete", () => {
      if (!["bittu", "lagoon", "seaLife"].every((key) => this.textures.exists(key))) {
        this.bus.emit("scene.fault", { ...this.stamp, kind: "ocean" });
        return;
      }
      this.ocean = createOcean(this, (effect) =>
        this.bus.emit("world.sound", { ...this.stamp, effect }),
      );
      this.bus.emit("sea.ready", this.stamp);
    });
    this.load.start();
  }

  update(_time: number, delta: number) {
    const still = this.motion === "reduced";
    if (!this.view || document.hidden || !this.cameras.main.visible) return;
    if (this.atSea && this.ocean) {
      const frame = this.ocean.render(delta, still);
      if (
        frame.y !== this.lastFrame.y ||
        frame.x !== this.lastFrame.x ||
        frame.scale !== this.lastFrame.scale
      ) {
        this.lastFrame = frame;
        this.bus.emit("map.frame", { ...this.stamp, ...frame });
      }
      return;
    }
    const swimming = this.view.stage === "swimming";
    if (!still) this.clock += Math.min(delta, 75) / 1000;
    const phase = this.clock;
    if (!still && this.input.enabled) {
      this.starfield.move(delta);
      const { width, height } = this.scale;
      const drift = (Math.max(width, (height * 16) / 9) * Math.min(delta, 75)) / skyPeriodMs;
      for (const star of this.stars) {
        // Wrap outside the viewport and preserve the star field across resizes.
        star.x = (star.x + 1 - (drift * star.speed * (swimming ? 1.6 : 1)) / (width + 6)) % 1;
        const x = star.x * (width + 6) - 3,
          y = star.y * height;
        const { cursor } = this.starfield.effects;
        const pull = this.starfield.effects.pull(x, y);
        star.dot
          .setPosition(cursor ? x + (cursor.x - x) * pull : x, cursor ? y + (cursor.y - y) * pull : y)
          .setScale(1 + pull * 1.6);
        star.dot.alpha = Math.min(
          1,
          0.58 + 0.25 * Math.sin(phase * star.speed * 0.65 + star.phase) + pull,
        );
      }
    }

    this.starfield.effects.step(delta, still);
    if (still && !this.needsFrame) return;
    this.needsFrame = false;
    const frame = this.cameraRig.step(delta, still);
    const scale = frame.scale * this.zoom;
    // Lean toward Sagar's face during the finale.
    const x = frame.x - (facePoint.x - 768) * 0.55 * this.look * scale,
      y = frame.y - (facePoint.y - 512) * 0.55 * this.look * scale;
    this.root.setPosition(x, y).setScale(scale);
    this.sagar.setPosition(
      -768 + (swimming && !still ? 7 * Math.sin(phase * 1.42) : 0),
      -512 + (still ? 0 : Math.sin(phase * (swimming ? 1.58 : 0.95)) * (swimming ? 10 : 6)),
    );
    const projected = {
      x: x + (this.sagar.x + 768) * scale,
      y: y + (this.sagar.y + 512) * scale,
      scale,
    };
    if (
      Math.abs(projected.x - this.lastFrame.x) > 0.25 ||
      Math.abs(projected.y - this.lastFrame.y) > 0.25 ||
      Math.abs(scale - this.lastFrame.scale) > 0.0002
    ) {
      this.bus.emit("map.frame", { ...this.stamp, ...projected });
      this.lastFrame = projected;
      if (this.pointer) this.updateCursor(this.pointer);
    }
    this.creature.update(phase, swimming, still, this.celebrating, this.wake);
    this.town.update(still ? 0 : phase);
    if (!this.celebrating) this.bug.y = raidSpot.y + (still ? 0 : 10 * Math.sin(phase * 5));
  }
  private fit() {
    const { width, height } = this.scale;
    this.starfield.resize(width, height);
    this.cameraRig.resize(width, height);
    this.needsFrame = true;
  }
  private sync(view: World, village: Village, moving: boolean) {
    if (moving) this.starfield.effects.clear();
    this.view = view;
    this.locations = sites(view, village);
    this.town.sync(
      this.locations,
      this.input.enabled && this.motion === "full" && !document.hidden,
      moving,
    );
    this.bug.visible = view.raid === "ready" && !moving;
    this.needsFrame = true;
  }
  private play(id: string, kind: CueKind, objectives?: string[]) {
    this.cue?.done("skipped");
    const done = (outcome: "settled" | "skipped") => {
      if (this.cue?.id !== id) return;
      this.cue = undefined;
      this.time.removeAllEvents();
      this.tweens.killAll();
      this.town.settle();
      this.celebrating = false;
      for (const spark of this.sparks.splice(0)) spark.destroy();
      this.look = 0;
      this.wake = 1;
      this.zoom = 1;
      this.bug
        .setAngle(0)
        .setPosition(raidSpot.x, raidSpot.y)
        .setAlpha(1)
        .setVisible(this.view?.raid === "ready");
      this.needsFrame = true;
      this.bus.emit("cue.finished", { ...this.stamp, cueId: id, outcome });
    };
    this.cue = { id, done };
    if (this.motion === "reduced" || document.hidden || kind === "fail") return done("settled");
    this.cameraRig.control({ kind: "reset" }, this.locations);
    this.celebrating = true;
    if (kind === "raid") this.finale();
    else
      this.tweens.add({
        targets: this,
        zoom: 1.15,
        duration: 420,
        ease: "Sine.easeInOut",
        hold: 810,
        yoyo: true,
      });
    if (kind === "build" || kind === "task") {
      this.town.celebrate(objectives);
    } else {
      this.bug.visible = true;
      this.tweens.add({
        targets: this.bug,
        x: 1570,
        y: 50,
        angle: 370,
        alpha: 0,
        duration: 790,
        ease: "Quad.easeIn",
      });
    }
    this.time.delayedCall(kind === "raid" ? finaleMs.total : 1680, () => done("settled"));
  }
  private finale() {
    const { light, wake, total } = finaleMs;
    this.wake = 0;
    this.tweens.chain({
      targets: this,
      tweens: [
        { zoom: 1.34, look: 1, duration: 900, delay: light, ease: "Sine.easeInOut" },
        { zoom: 1, look: 0, duration: 800, delay: total - light - 1800, ease: "Sine.easeInOut" },
      ],
    });
    this.tweens.add({ targets: this, wake: 1, duration: 620, delay: wake, ease: "Quad.easeOut" });
    // Workshop, Heart Core, then Sagar.
    const [start = raidSpot, ...rest] = ["workshop", "core"].flatMap((id) => {
      const site = this.locations.find((s) => s.id === id);
      return site ? [{ x: site.x, y: site.center }] : [];
    });
    const orb = this.add.container(start.x, start.y, [
      this.add.circle(0, 0, 40, 0xffd35c, 0.28).setBlendMode("ADD"),
      this.add.circle(0, 0, 21, 0xffefa8, 0.6),
      this.add.circle(0, 0, 10, 0xffffff),
    ]);
    orb.setAlpha(0);
    this.sagar.add(orb);
    this.sparks.push(orb);
    const leg = (wake - light) / (rest.length + 1);
    this.tweens.add({ targets: orb, alpha: 1, duration: 160, delay: light - 160 });
    this.tweens.chain({
      targets: orb,
      tweens: [...rest, facePoint].map(({ x, y }, i) => ({
        x,
        y,
        duration: leg,
        delay: i ? 0 : light,
        ease: "Sine.easeInOut",
      })),
    });
    this.tweens.add({ targets: orb, alpha: 0, scale: 3.2, duration: 380, delay: wake });
    for (let i = 0; i < 18; i++) {
      const angle = (i / 18) * Math.PI * 2;
      const spark = this.add
        .star(facePoint.x, facePoint.y, 4, 5, 15, i % 3 ? 0xffdc75 : 0x9ff7ff)
        .setAlpha(0);
      this.sagar.add(spark);
      this.sparks.push(spark);
      this.tweens.add({
        targets: spark,
        x: facePoint.x + Math.cos(angle) * (190 + (i % 3) * 55),
        y: facePoint.y + Math.sin(angle) * (150 + (i % 3) * 45),
        angle: 200,
        alpha: { from: 1, to: 0 },
        duration: 1150,
        delay: wake + 60,
        ease: "Quad.easeOut",
      });
    }
  }
}
export function boot(host: HTMLElement, bus: GameBus, stamp: Stamp) {
  const game = new Phaser.Game({
    type: Phaser.CANVAS,
    parent: host,
    transparent: true,
    banner: false,
    // A single Web Audio mixer handles both DOM and scene effects.
    audio: { noAudio: true },
    scale: {
      mode: Phaser.Scale.RESIZE,
      width: host.clientWidth || 640,
      height: host.clientHeight || 360,
    },
    scene: [new Island(bus, stamp)],
  });
  return {
    destroy: () =>
      new Promise<void>((resolve) => {
        game.events.once(Phaser.Core.Events.DESTROY, () => resolve());

        game.destroy(true);
      }),
  };
}
