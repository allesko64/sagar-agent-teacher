import type Phaser from "phaser";
import { type Landmark, plots } from "./assets.config";
import { drawField, highlight, lane } from "./field";
import type { Site } from "./village";

type Group = Phaser.GameObjects.Container;
export function settlement(scene: Phaser.Scene, body: Group) {
  const a = scene.add;
  const paths = a.graphics();
  const terrain = a.container();
  const buildings = a.container();
  body.add([paths, terrain, buildings]);
  const robots = [0, 1].map((i) => {
    const hue = i ? 0x4ddbd4 : 0xffbc45;
    const bot = a
      .container(0, 0, [
        a.ellipse(0, 29, 54, 16, 0x281635, 0.36),
        a.rectangle(0, -31, 4, 20, 0x542815),
        a.circle(0, -43, 6, hue),
        a.ellipse(-10, 25, 15, 14, 0x59331d),
        a.ellipse(10, 25, 15, 14, 0x59331d),
        a.ellipse(0, 15, 33, 30, 0x703513),
        a.ellipse(0, 14, 28, 26, hue),
        a.ellipse(0, -8, 66, 53, 0x673a23),
        a.ellipse(0, -10, 60, 49, 0xffe3a4),
        a.ellipse(0, -7, 51, 34, 0x112d42),
        a.ellipse(-11, -6, 8, 14, 0x59fff9),
        a.ellipse(11, -6, 8, 14, 0x59fff9),
        ...(i
          ? [
              a.rectangle(0, 16, 46, 29, 0x703913),
              a.rectangle(0, 16, 42, 25, 0xe7a658),
              a.rectangle(0, 16, 6, 25, 0xa45a29),
            ]
          : []),
      ])
      .setScale(0.92);
    buildings.add(bot);
    return bot;
  });
  const blades = Array.from({ length: 23 }, (_, i) => {
    const x = 750 + Math.cos(i * 2.4) * (525 + (i % 5) * 12),
      y = 350 + Math.sin(i * 2.4) * (218 + (i % 7) * 5) - (x - 750) * 0.07;
    const tuft = a.container(
      x,
      y,
      [-1, 0, 1].map((j) =>
        a
          .ellipse(3 * j, 0, 5, 12 + (i % 4) * 2, j ? 0x8dab27 : 0xd0dc44)
          .setOrigin(0.5, 1)
          .setAngle(j * 32),
      ),
    );
    terrain.add(tuft);
    return tuft;
  });
  const lamps = [
    [333, 522],
    [583, 634],
    [1190, 456],
  ].map(([x, y]) => {
    const glow = a.circle(x, y - 60, 27, 0xffcf5a, 0.23);
    const lamp = a.container(0, 0, [
      a.ellipse(x, y, 35, 13, 0x563b11, 0.4),
      a.rectangle(x, y - 32, 9, 66, 0x78421b),
      a.rectangle(x, y - 62, 24, 30, 0x602f1a),
      a.rectangle(x, y - 62, 18, 22, 0xffd452),
      a.triangle(x, y - 82, 0, 16, 16, 0, 32, 16, 0x80421b),
      glow,
      a.ellipse(x, y - 62, 11, 19, 0xfffdc5),
    ]);
    terrain.add(lamp);
    return { lamp, glow };
  });
  const smoke = Array.from({ length: 6 }, () => {
    const p = a.circle(0, 0, 12, 0xfde6c7);
    body.add(p);
    return p;
  });
  const dust = Array.from({ length: plots.length * 8 }, () => {
    const p = a.circle(0, 0, 8, 0xffe3a0, 0);
    body.add(p);
    return p;
  });
  const crates = Array.from({ length: plots.length * 2 }, () => {
    const crate = a
      .container(0, 0, [
        a.rectangle(0, 0, 46, 40, 0x61321a),
        a.rectangle(0, 0, 39, 34, 0xd48b3d),
        a.rectangle(0, 0, 31, 25, 0x99501f),
        a.rectangle(0, 0, 7, 39, 0xffc871).setAngle(49),
        a.rectangle(0, -16, 43, 5, 0xffda8d),
      ])
      .setVisible(false);
    body.add(crate);
    return crate;
  });
  const houses = new Map<
    Landmark,
    {
      sprite: Phaser.GameObjects.Image;
      group: Group;
      spot: Site;
      ring: Phaser.GameObjects.Graphics;
      light: Phaser.GameObjects.Arc;
    }
  >();
  let hover: Landmark | undefined;
  let home: Site;
  let built: Site[] = [];
  let routes: Site[] = [];
  const land = (site: Site, delay: number) => {
    const h = houses.get(site.id);
    if (!h || !site.built) return;
    if (delay) {
      for (let i = 0; i < 2; i++) {
        const crate = crates[site.plot * 2 + i];
        crate
          .setPosition(site.x + (i ? 27 : -27), site.y - 190)
          .setVisible(true)
          .setAlpha(0)
          .setAngle(i ? 13 : -11);
        scene.tweens.add({
          targets: crate,
          alpha: 1,
          y: site.y + 8,
          angle: 0,
          duration: 220,
          delay: i * 70,
          ease: "Quad.easeIn",
          onComplete: () =>
            scene.tweens.add({
              targets: crate,
              alpha: 0,
              duration: 160,
              delay: Math.max(0, delay - 180),
            }),
        });
      }
    }
    scene.tweens.killTweensOf(h.sprite);
    h.sprite.setY(-124).setAlpha(0);
    scene.tweens.add({
      targets: h.sprite,
      y: 0,
      alpha: 1,
      duration: 365,
      delay,
      ease: "Bounce.easeOut",
    });
    const start = site.plot * 8;
    for (let i = 0; i < 8; i++) {
      const dot = dust[start + i];
      scene.tweens.killTweensOf(dot);
      dot
        .setPosition(site.x + (i - 3.5) * 18, site.y + 20)
        .setAlpha(0)
        .setScale(0.5);
      scene.tweens.add({
        targets: dot,
        x: dot.x + (i - 3.5) * 29,
        y: dot.y - 25 - (i % 3) * 12,
        scale: 2.3,
        alpha: { from: 0.8, to: 0 },
        delay: delay + 240,
        duration: 560,
        ease: "Quad.easeOut",
      });
    }
  };
  function sync(sites: Site[], animate: boolean, moving: boolean) {
    home = sites[0];
    built = sites.filter((s) => s.built);
    routes = built.filter((s) => s.u !== 0 || s.v !== 0);
    drawField(paths, sites, moving);
    for (const s of sites) {
      let house = houses.get(s.id);
      const previous = house?.spot;
      if (!house) {
        const ring = a.graphics();
        const sprite = a.image(0, 0, s.texture, s.frame);
        const light = a.circle(0, 0, 24, 0xffec78, 0.25).setBlendMode("ADD");
        const group = a.container(s.x, s.y, [ring, sprite, light]);
        buildings.add(group);
        house = { ring, sprite, light, group, spot: s };
        houses.set(s.id, house);
      }
      const { group, sprite, ring, light } = house;
      house.spot = s;
      group.setPosition(s.x, s.y).setDepth(s.y);
      highlight(ring, s.built ? s.size * 0.49 : 102);
      sprite
        .setVisible(s.built)
        .setTexture(s.texture, s.frame)
        .setOrigin(0.5, s.id === "tree" ? 0.8 : s.id === "dome" ? 0.72 : s.id === "core" ? 0.62 : 0.71)
        .setDisplaySize(s.size, s.size);
      light
        .setVisible(s.built)
        .setPosition(
          s.id === "workshop" ? (s.powered ? 30 : 84) : 0,
          -s.size * (s.id === "workshop" ? 0.23 : 0.34),
        );
      light.setFillStyle(s.id === "core" || s.id === "dome" ? 0x72fff3 : 0xffbd46);
      if (
        animate &&
        previous &&
        s.built &&
        (!previous.built || previous.plot !== s.plot || previous.powered !== s.powered)
      )
        land(s, 0);
    }
    // Walk behind taller buildings when traversing the back half of the shell.

    buildings.sort("depth");
    lamps.forEach(({ lamp }, i) => {
      lamp.visible = built.length > i + 1;
    });
    robots[0].visible = !!built.length && !moving;
    robots[1].visible = built.length >= 2 && !moving;
  }
  function update(t: number) {
    if (!home) return;
    for (const { group, spot: s, ring, sprite, light } of houses.values()) {
      const hot = hover === s.id;
      group.y = s.y - (hot && s.built ? 10 : 0);
      ring.visible = hot || (s.id === "workshop" && !s.built);
      ring.alpha = hot ? 1 : 0.55 + Math.sin(t * 3) * 0.25;
      sprite.angle = s.id === "tree" ? 1.35 * Math.sin(t * 1.4) : 0;
      light.alpha = sprite.alpha * (0.22 + 0.09 * Math.cos(t * 4 + s.x));
      light.scale = (s.id === "core" ? 1.7 : 1) + 0.15 * Math.sin(t * 3 + s.y);
    }
    lamps.forEach(({ glow }, i) => {
      glow.alpha = 0.28 + 0.09 * Math.sin(t * 5 + i);
    });
    blades.forEach((tuft, i) => {
      tuft.angle = Math.sin(t * 2 + i) * 14;
    });
    robots.forEach((bot, i) => {
      if (!bot.visible) return;
      const route = routes[i] ?? routes[0] ?? home;
      const p = 0.5 + 0.5 * Math.sin(t * 0.74 + i * Math.PI);
      const point = lane(route, 0.18 + 0.7 * p);
      const x =
        built.length > 1
          ? point.x
          : home.x + (home.x > 950 || home.y > 550 ? -1 : 1) * (129 + 43 * Math.cos(t));
      const y = built.length > 1 ? point.y + 7 : home.y + (home.y > 550 ? -22 : 18) + 24 * Math.sin(t);
      bot
        .setDepth(y + 24)
        .setPosition(x, y - 4 * Math.abs(Math.sin(t * 6)))
        .setAngle(Math.sin(t * 6) * 5);
    });
    buildings.sort("depth");
    smoke.forEach((p, i) => {
      const u = (t * 0.52 + i / smoke.length) % 1;
      p.visible = home.powered;
      p.setPosition(home.x - 69 + Math.sin(4 * u) * 17, home.y - 181 - u * 106)
        .setAlpha(0.36 * Math.sin(u * Math.PI))
        .setScale(0.6 + u);
    });
  }
  return {
    sync,
    update,
    hover: (id?: Landmark) => {
      hover = id;
    },
    celebrate: (objectives?: string[]) => {
      built.forEach((s, i) => {
        if (!objectives || objectives.includes(s.task ?? "workshop"))
          land(s, s.id === "workshop" ? 440 : 80 + i * 80);
      });
    },
    settle: () => {
      for (const h of houses.values()) h.sprite.setY(0).setAlpha(1);
      for (const d of dust) d.alpha = 0;
      for (const c of crates) c.visible = false;
    },
  };
}
