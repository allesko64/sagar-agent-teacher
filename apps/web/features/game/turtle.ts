import type Phaser from "phaser";

// Articulated parts share the meadow's original coordinates. Overlap the
// shoulders and neck so the joints remain covered through a swimming stroke.
export function turtle(scene: Phaser.Scene, body: Phaser.GameObjects.Container) {
  const a = scene.add;
  const source = scene.textures.get("sagar").getSourceImage() as HTMLImageElement;
  const near = "M 0 1024 L 0 826 L 352 826 Q 553 752 669 741 L 748 715 L 808 778 L 706 865 L 710 1024 Z";
  const far =
    "M 1441 343 L 1540 343 L 1540 635 L 1366 635 Q 1318 566 1212 552 L 1280 514 C 1403 494 1410 447 1425 368 L 1430 343 Z";
  const face =
    "M 966 682 Q 971 598 1100 567 Q 1261 519 1356 617 L 1450 720 L 1450 921 L 1092 921 L 1075 826 Q 985 789 966 664 Z";
  const layer = (key: string, path: string, x: number, y: number, w: number, h: number) => {
    const tex = scene.textures.createCanvas(key, w, h);
    if (!tex) throw Error("Missing sprite layer");
    const ctx = tex.getContext();
    ctx.save();
    ctx.translate(-x, -y);
    ctx.clip(new Path2D(path));
    ctx.drawImage(source, 0, 0);
    ctx.restore();
    tex.refresh();
    return a.image(x, y, key).setOrigin(0);
  };
  const shell = scene.textures.createCanvas("shell", 1536, 1024);
  if (!shell) throw Error("Missing shell layer");
  const ctx = shell.getContext();
  ctx.drawImage(source, 0, 0);
  // Cut only the exposed tips out of the base. Keep the inner shoulders
  // intact behind the moving sprites so the sky never shows through a joint.
  for (const path of [
    "M 0 1024 L 0 826 L 375 826 L 474 801 L 692 800 L 665 888 L 665 1024 Z",
    "M 1437 350 L 1540 350 L 1540 630 L 1370 630 L 1295 551 L 1320 504 C 1403 494 1410 447 1425 390 Z",
    "M 1045 691 Q 1095 538 1280 595 L 1345 618 L 1450 720 L 1450 921 L 1096 921 L 1090 804 Z",
  ]) {
    ctx.save();
    ctx.globalCompositeOperation = "destination-out";
    ctx.fill(new Path2D(path));
    ctx.restore();
  }
  shell.refresh();
  const back = layer("far", far, 1200, 240, 336, 430)
    .setOrigin(94 / 336, 286 / 430)
    .setPosition(1294, 526);
  const fin = layer("near", near, 0, 700, 815, 324)
    .setOrigin(697 / 815, 89 / 324)
    .setPosition(697, 789);
  const headSprite = layer("face", face, 960, 490, 500, 440).setPosition(-59, -200);
  const head = a.container(1019, 690, [headSprite]);
  body.add([back, a.image(0, 0, "shell").setOrigin(0), fin, head]);
  const eyes = a.container(-1019, -690);
  head.add(eyes);
  const pupils: Phaser.GameObjects.Container[] = [];
  const sockets: Phaser.GameObjects.Container[] = [];
  for (const [x, y, w, h, angle] of [
    [1200, 735, 100, 88, -3],
    [1382, 678, 34, 59, -23],
  ]) {
    const iris = a.container(0, 0, [
      a.ellipse(2, -1, w * 0.78, h * 0.95, 0x653822),
      a.ellipse(4, -6, w * 0.68, h * 0.81, 0x112138),
      a.ellipse(-w * 0.08, -h * 0.24, w * 0.21, h * 0.21, 0xffffff),
      a.circle(w * 0.2, h * 0.14, 4, 0x89e7e5),
    ]);
    pupils.push(iris);
    const socket = a
      .container(x, y, [a.ellipse(0, 0, w + 6, h + 8, 0x572f1c), a.ellipse(0, 2, w, h, 0xfff2cf), iris])
      .setAngle(angle);
    sockets.push(socket);
    eyes.add(socket);
  }
  eyes.visible = false;
  let petUntil = 0;
  return {
    pet(time: number, still: boolean) {
      petUntil = still && petUntil > time ? 0 : time + 1.7;
    },
    // wake runs from 0 to 1 during the finale. The near eye opens before the far one.
    update(t: number, swimming: boolean, still: boolean, celebrate: boolean, wake = 1) {
      const petted = t < petUntil;
      const happy = celebrate || petted;
      const awake = swimming && wake > 0;
      const wave = still ? 0 : Math.sin(t * (awake ? 1.52 : 0.96));
      fin.angle = wave * (awake ? 5 : 2.25);
      back.angle = still ? 0 : Math.sin(t * (awake ? 1.52 : 0.96) + 1.4) * (awake ? 7 : 3);
      head.angle = still ? 0 : wave * 0.85 - (happy ? 2.5 : 0);
      head.y = 690 + (still ? 0 : wave * 2 - (happy ? 6 : 0));
      eyes.visible = (awake || petted) && (still || wake < 1 || t % 5.7 > 0.13);
      sockets.forEach((socket, i) => {
        socket.scaleY = wake < 1 ? Math.max(0.04, Math.min(1, wake * 1.45 - i * 0.45)) : 1;
      });
      pupils.forEach((p, i) => {
        p.x = (happy ? -1 : still ? 0 : Math.sin(t * 1.2)) * (i ? 1 : 5);
      });
    },
  };
}
