"use client";
import { LibraryBig, Map as MapIcon, Settings, Star, Volume2, VolumeX } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { art, framing } from "./assets.config";
import { useChapterTransition } from "./chapter-transition";
import { Effects } from "./sound";
import { sites, type Village } from "./village";
import type { Cue } from "./world";

export type Panel = "settings" | "guide" | "map" | "gallery";
export function GameTitle() {
  return (
    <div className="brand">
      <Image
        src={art.title}
        alt="Sagar · सागर"
        width={600}
        height={300}
        loading="eager"
        unoptimized
        draggable={false}
      />
      <span className="brand-credit">
        Powered by
        <Image
          src={art.sarvam}
          alt="Sarvam"
          width={202}
          height={32}
          loading="eager"
          unoptimized
          draggable={false}
        />
      </span>
    </div>
  );
}
export function useSound() {
  const [effects] = useState(() => new Effects());
  const [mute, setMute] = useState(false);
  useEffect(() => {
    effects.muted = localStorage.getItem("kurma.muted") === "1";
    setMute(effects.muted);
    if (!effects.muted) effects.preloadThunder();
    const tap = (event: MouseEvent) => {
      if (
        event.target instanceof Element &&
        event.target.closest("button") &&
        !event.target.closest(".bench")
      )
        effects.play("tap");
    };
    const hide = () => {
      if (document.hidden) effects.dispose();
    };
    document.addEventListener("click", tap, true);
    document.addEventListener("visibilitychange", hide);
    return () => {
      document.removeEventListener("click", tap, true);
      document.removeEventListener("visibilitychange", hide);
      effects.dispose();
    };
  }, [effects]);
  function toggle() {
    effects.muted = !effects.muted;
    localStorage.setItem("kurma.muted", effects.muted ? "1" : "0");
    setMute(effects.muted);
    if (effects.muted) effects.dispose();
    else effects.play("tap");
  }
  return { effects, mute, toggle };
}
export function Tools({
  sound,
  show,
}: {
  sound: ReturnType<typeof useSound>;
  show: (panel: Panel) => void;
}) {
  const { go } = useChapterTransition();
  return (
    <>
      <Link
        className="round chapters-link"
        href="/"
        title="Chapters"
        aria-label="Chapters"
        onNavigate={(event) => {
          event.preventDefault();
          go("/");
        }}
      >
        <LibraryBig aria-hidden="true" />
      </Link>
      <button
        className="round map-button"
        onClick={() => show("map")}
        title="Map"
        aria-label="Map"
        aria-haspopup="dialog"
      >
        <MapIcon aria-hidden="true" />
      </button>
      <button
        className="round guide-button"
        onClick={() => show("guide")}
        title="How to play"
        aria-label="How to play"
        aria-haspopup="dialog"
      >
        i
      </button>
      <button
        className="round"
        onClick={sound.toggle}
        title={sound.mute ? "Enable sound" : "Mute sound"}
        aria-label={sound.mute ? "Enable sound" : "Mute sound"}
      >
        {sound.mute ? <VolumeX /> : <Volume2 />}
      </button>
      <button className="round" onClick={() => show("settings")} title="Settings" aria-label="Settings">
        <Settings />
      </button>
    </>
  );
}
export function Balance({ village, cue, sound }: { village: Village; cue?: Cue; sound: Effects }) {
  const played = useRef("");
  const wallet = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!cue || document.hidden || wallet.current?.closest(".in-lab")) return;
    if (played.current === cue.id) return;
    played.current = cue.id;
    sound.play(cue.kind);
    if (!cue.coins || !wallet.current || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const node = wallet.current;
    const box = node.getBoundingClientRect();
    if (!box.width) return;
    const targetX = box.left + box.width / 2 - 12,
      targetY = box.top + box.height / 2 - 12;
    const map = framing(innerWidth, innerHeight);
    const site = sites(village)[village.active];
    const x = map.x + (map.span * (site.x - 768)) / 1536;
    const y = map.y + (map.span * (site.y - 512)) / 1536;
    const delay = 780;
    const coins = Array.from({ length: Math.min(6, cue.coins) }, (_, i) => {
      const coin = document.createElement("span");
      coin.className = "coin flying";
      document.body.append(coin);
      const anim = coin.animate(
        [
          { opacity: 1, transform: `translate(${x}px,${y}px) scale(.45)` },
          {
            opacity: 1,
            transform: `translate(${x + (i - 2.5) * 37}px,${y - 65}px) scale(1.2)`,
            offset: 0.32,
          },
          { opacity: 1, transform: `translate(${targetX}px,${targetY}px) scale(.7)` },
        ],
        { duration: 540, delay: delay + i * 48, easing: "ease-in" },
      );
      anim.onfinish = () => coin.remove();
      return coin;
    });
    const ding = setTimeout(() => {
      sound.play("coin");
      node.animate([{ scale: "1" }, { scale: "1.4" }, { scale: "1" }], 260);
    }, delay + 635);
    return () => {
      clearTimeout(ding);
      for (const item of coins) item.remove();
    };
  }, [cue, sound, village]);
  const stages = village.books.reduce((n, p) => n + Math.floor(p.step / 2), 0);
  return (
    <div className="hud" aria-live="polite">
      <div title="Experience">
        <Star aria-hidden="true" className="gem" />
        {stages * 10}
        <span className="sr"> XP</span>
      </div>
      <div title="Coins">
        <span aria-hidden="true" className="coin" ref={wallet} />
        {stages * 5}
        <span className="sr"> coins</span>
      </div>
    </div>
  );
}
