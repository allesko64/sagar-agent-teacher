"use client";
import { Download, Share2, Swords, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { World } from "../../lab/world";
import { art } from "./assets.config";

const size = { width: 1200, height: 675 };
const summary = (world: World) => `${world.xp} XP  ·  ${world.coins} coins  ·  Bug raid cleared`;
function picture(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = src;
  });
}
// Draw the learner's own island from the live scene. Nothing leaves the device here.
async function paint(world: World) {
  const [sky, sign] = await Promise.all([
    picture(art.sky),
    picture(art.title),
    document.fonts.load('400 60px "Lilita One"'),
  ]);
  const canvas = document.createElement("canvas");
  Object.assign(canvas, size);
  const { width, height } = size;
  const g = canvas.getContext("2d");
  if (!g) throw Error("Canvas unavailable");
  const cover = Math.max(width / sky.width, height / sky.height);
  g.drawImage(
    sky,
    (width - sky.width * cover) / 2,
    (height - sky.height * cover) / 2,
    sky.width * cover,
    sky.height * cover,
  );
  const scene = document.querySelector<HTMLCanvasElement>(".world canvas");
  const island = document.querySelector(".markers")?.getBoundingClientRect();
  const view = scene?.getBoundingClientRect();
  const space = { x: 180, y: 10, width: 840, height: 560 };
  if (scene && view?.width && island?.width) {
    const ratio = scene.width / view.width;
    g.drawImage(
      scene,
      (island.left - view.left) * ratio,
      (island.top - view.top) * ratio,
      island.width * ratio,
      island.height * ratio,
      space.x,
      space.y,
      space.width,
      space.height,
    );
  } else g.drawImage(await picture(art.sagar), space.x, space.y, space.width, space.height);
  const shade = g.createLinearGradient(0, height - 240, 0, height);
  shade.addColorStop(0, "#0a122900");
  shade.addColorStop(0.55, "#0a1229e0");
  shade.addColorStop(1, "#0a1229");
  g.fillStyle = shade;
  g.fillRect(0, height - 240, width, 240);
  g.drawImage(sign, 24, 20, 230, (230 * sign.height) / sign.width);
  g.textAlign = "center";
  g.fillStyle = "#ffdb8a";
  g.font = '400 60px "Lilita One", sans-serif';
  g.fillText("I woke Sagar", width / 2, height - 78);
  g.fillStyle = "#e9f3ff";
  g.font = '400 27px "Lilita One", sans-serif';
  g.fillText(summary(world), width / 2, height - 32);
  return new Promise<File>((resolve, reject) =>
    canvas.toBlob(
      (blob) =>
        blob
          ? resolve(new File([blob], "sagar-win.png", { type: "image/png" }))
          : reject(Error("Image unavailable")),
      "image/png",
    ),
  );
}
export function WinCard({ world, next, close }: { world: World; next?: () => void; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [image, setImage] = useState<{ file: File; url: string }>();
  const [message, setMessage] = useState("");
  const first = useRef(world);
  useEffect(() => {
    const el = ref.current;
    el?.showModal();
    return () => el?.close();
  }, []);
  useEffect(() => {
    let url = "";
    let live = true;
    paint(first.current)
      .then((file) => {
        if (!live) return;
        url = URL.createObjectURL(file);
        setImage({ file, url });
      })
      .catch(() => {
        if (live) setMessage("The picture could not be made on this device. Your win is saved.");
      });
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, []);
  const shareable = !!image && !!navigator.share && !!navigator.canShare?.({ files: [image.file] });
  async function share() {
    if (!image) return;
    try {
      await navigator.share({ files: [image.file], text: "I fixed the agent loop and woke Sagar." });
    } catch (e) {
      if (!(e instanceof Error && e.name === "AbortError"))
        setMessage("Sharing is unavailable. Save the image instead.");
    }
  }
  return (
    <dialog
      ref={ref}
      className="win-card"
      aria-labelledby="win-title"
      onCancel={close}
      onPointerDown={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="sheet">
        <button className="round close" aria-label="Close" onClick={close}>
          <X />
        </button>
        <div className="win-picture">
          {image ? (
            // biome-ignore lint/performance/noImgElement: a local object URL needs no optimizer
            <img src={image.url} alt="Your island with Sagar awake" {...size} />
          ) : (
            <Swords aria-hidden="true" />
          )}
        </div>
        <small>BUG RAID CLEARED</small>
        <h1 id="win-title">Sagar is awake</h1>
        <p>You repaired the loop. The agent now stops on time.</p>
        <div className="pay">
          {world.xp} XP · {world.coins} coins · {world.passed} tasks passed
        </div>
        <div className="win-actions">
          {shareable && (
            <button onClick={share}>
              <Share2 aria-hidden="true" /> Share
            </button>
          )}
          {image && (
            <a href={image.url} download={image.file.name}>
              <Download aria-hidden="true" /> Save image
            </a>
          )}
        </div>
        <button className="gold" onClick={next ?? close}>
          {next ? "Meet Bittu next" : "Keep exploring"}
        </button>
        <span role="status">{message}</span>
      </div>
    </dialog>
  );
}
