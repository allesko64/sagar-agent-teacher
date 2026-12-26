import * as Phaser from "phaser";
import { art, skyPeriodMs } from "./assets.config";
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
  private swimming = false;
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
  private cue?: { id: string; done: (outcome: "skipped" | "settled") => void };
  private zoom = 1;
  private celebrating = false;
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
    this.load.spritesheet("buildings", art.buildings, { frameWidth: 320, frameHeight: 320 });
    this.load.image("sagar", art.sagar);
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
    const off = [
      this.bus.on("sea.input", (d) => {
        if (sameStamp(d, this.stamp) && this.atSea && this.input.enabled)
          this.ocean?.interact(d.input, this.motion === "reduced");
      }),
      this.bus.on("world.sync", (d) => {
        if (sameStamp(d, this.stamp)) this.sync(d.village, d.moving);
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
    if (!this.locations.length || document.hidden || !this.cameras.main.visible) return;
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
    const swimming = this.swimming;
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
    const { x, y } = frame;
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
    this.creature.update(phase, swimming, still, this.celebrating, 1);
    this.town.update(still ? 0 : phase);
  }
  private fit() {
    const { width, height } = this.scale;
    this.starfield.resize(width, height);
    this.cameraRig.resize(width, height);
    this.needsFrame = true;
  }
  private sync(village: Village, moving: boolean) {
    if (moving) this.starfield.effects.clear();
    this.locations = sites(village);
    this.swimming = this.locations.some((s) => s.phase === 3);
    this.town.sync(
      this.locations,
      this.input.enabled && this.motion === "full" && !document.hidden,
      moving,
    );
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
      this.zoom = 1;
      this.needsFrame = true;
      this.bus.emit("cue.finished", { ...this.stamp, cueId: id, outcome });
    };
    this.cue = { id, done };
    if (this.motion === "reduced" || document.hidden) return done("settled");
    this.cameraRig.control({ kind: "reset" }, this.locations);
    this.celebrating = true;
    this.tweens.add({
      targets: this,
      zoom: 1.15,
      duration: 420,
      ease: "Sine.easeInOut",
      hold: 810,
      yoyo: true,
    });
    if (kind === "build") this.town.celebrate(objectives);
    this.time.delayedCall(1680, () => done("settled"));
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
