"use client";
import {
  ArrowLeftRight,
  BookOpen,
  ChevronRight,
  GraduationCap,
  Hammer,
  LockKeyhole,
  Map as MapIcon,
  Mic,
  Settings,
  Star,
  Stars,
  Swords,
  Volume2,
  VolumeX,
  Waves,
  X,
  Zap,
} from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { tasks } from "../../lab/catalog";
import type { World } from "../../lab/world";
import { art, framing, type Landmark, landmarks, raidSpot } from "./assets.config";
import type { Target } from "./bus";
import { Effects } from "./sound";
import { type Site, sites, type Village } from "./village";
import type { Cue } from "./world";

const sitesForTask = (id: string) => landmarks.find((l) => l.task === id)?.label;
export type Panel = Target | "journal" | "settings" | "guide";
export function GameTitle() {
  return (
    <Image
      className="brand"
      src={art.title}
      alt="Sagar · सागर"
      width={600}
      height={300}
      loading="eager"
      unoptimized
      draggable={false}
    />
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
  return (
    <>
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
export function Balance({
  world,
  village,
  cue,
  sound,
}: {
  village: Village;
  world: World;
  cue?: Cue;
  sound: Effects;
}) {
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
    const mapSites = sites(world, village);
    const site =
      cue.kind === "task"
        ? (mapSites.find((s) => s.task && cue.objectives?.includes(s.task)) ?? mapSites[0])
        : mapSites[0];
    const x = map.x + (map.span * ((cue.kind === "raid" ? raidSpot.x : site.x) - 768)) / 1536;
    const y = map.y + (map.span * ((cue.kind === "raid" ? raidSpot.y : site.y) - 512)) / 1536;
    const delay = cue.kind === "build" ? 780 : 160;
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
  }, [cue, sound, village, world]);
  return (
    <div className="hud" aria-live="polite">
      <div title="Experience">
        <Star aria-hidden="true" className="gem" />
        {world.xp}
        <span className="sr"> XP</span>
      </div>
      <div title="Coins">
        <span aria-hidden="true" className="coin" ref={wallet} />
        {world.coins}
        <span className="sr"> coins</span>
      </div>
    </div>
  );
}
export function MapControls({ world, show }: { world: World; show: (p: Panel) => void }) {
  return (
    <div className="dock">
      <button className="orb" title="Journal" aria-label="Journal" onClick={() => show("journal")}>
        <span>
          <BookOpen />
        </span>
      </button>
      <button
        className={"orb raid " + world.raid}
        title={"Raid · " + world.raid}
        aria-label={"Raid · " + world.raid}
        onClick={() => show("raid")}
      >
        <span>
          <Swords />
          {world.raid === "locked" && <LockKeyhole className="badge" />}
        </span>
      </button>
    </div>
  );
}
function PlayGuide({ ocean, camp, world }: { ocean: boolean; camp: boolean; world: World }) {
  const steps = ocean
    ? ([
        [
          GraduationCap,
          "Open the chalkboard",
          world.teach === "ready"
            ? "Teach Bittu when to stop a loop."
            : "Try a practice question. Pass all three Workshop tasks to unlock the next question.",
        ],
        [
          Mic,
          "Teach by voice",
          "Tap the mic and speak in any language. Tap again to stop and listen back.",
        ],
        [
          Waves,
          "Play in the water",
          "Tap the water to make ripples. Pop bubbles, tickle starfish or pet Bittu.",
        ],
        [Zap, "Head home", "Tap Sagar’s face in the bottom right."],
      ] as const)
    : ([
        [
          Hammer,
          "Build your village",
          camp || world.passed
            ? "Open the Workshop to code. Each task you pass adds a building."
            : "Tap the hammer, then Start Lab. Pass coding tasks to add buildings.",
        ],
        [
          BookOpen,
          "Earn XP and coins",
          "Sign in to earn 10 XP and 5 coins per new task you pass. Tap the book to track progress.",
        ],
        [
          Swords,
          "Wake Sagar",
          "Pass all three with “Check all tasks”. Tap the swords to fight the bug.",
        ],
        [Stars, "Explore the sky", "Drag to move. Pinch or scroll to zoom. Tap the sky to draw stars."],
        [Zap, "Visit Bittu", "Tap Bittu’s face in the bottom right."],
      ] as const);
  return (
    <ul className="guide-steps">
      {steps.map(([Icon, title, text]) => (
        <li key={title}>
          <Icon aria-hidden="true" />
          <div>
            <strong>{title}</strong>
            {text}
          </div>
        </li>
      ))}
    </ul>
  );
}
export function Preview({
  panel,
  ocean,
  camp,
  site,
  move,
  world,
  close,
  start,
  locale,
  choose,
  replay,
}: {
  replay: () => void;
  panel: Panel;
  ocean: boolean;
  camp: boolean;
  site?: Site;
  move: (id: Landmark) => void;
  world: World;
  close: () => void;
  start: (target: Target) => void;
  locale: string;
  choose: (locale: string) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    el?.showModal();
    return () => el?.close();
  }, []);
  const lesson = tasks.find((t) => t.id === site?.task);
  const canRaid = world.raid !== "locked";
  const guide = panel === "guide";
  const heading = guide
    ? ocean
      ? "Bittu’s ocean"
      : "Sagar’s island"
    : panel === "journal"
      ? "Quest journal"
      : panel === "settings"
        ? "Settings"
        : panel === "raid"
          ? "Bug raid"
          : site?.label;
  return (
    <dialog
      ref={ref}
      className={guide ? "play-guide" : site ? "site-sheet" : undefined}
      aria-labelledby="preview-title"
      onCancel={close}
      onPointerDown={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="sheet">
        <button className="round close" aria-label="Close" onClick={close}>
          <X />
        </button>
        {site?.built && (
          <button
            className="round relocate"
            title="Move building"
            aria-label="Move building"
            onClick={() => move(site.id)}
          >
            <ArrowLeftRight />
          </button>
        )}
        {guide ? null : panel === "raid" ? (
          <Swords />
        ) : panel === "settings" ? (
          <Settings />
        ) : site ? (
          <span
            className="miniature"
            style={{
              backgroundImage: `url(${art[site.texture]})`,
              backgroundPosition: `${(site.frame % 2) * 100}% ${Math.floor(site.frame / 2) * 100}%`,
            }}
          />
        ) : (
          <MapIcon />
        )}
        <small>
          {guide ? "HOW TO PLAY" : panel === "workshop" ? "CHAPTER 01  /  AGENT LOOPS" : "SAGAR"}
        </small>
        <h1 id="preview-title">{heading}</h1>
        {guide ? (
          <PlayGuide ocean={ocean} camp={camp} world={world} />
        ) : panel === "settings" ? (
          <label>
            Preferred language{" "}
            <select
              aria-label="Preferred language"
              value={locale}
              onChange={(e) => choose(e.target.value)}
            >
              <option value="en">English</option>
              <option value="hi">हिन्दी</option>
            </select>
          </label>
        ) : panel === "journal" || panel === "workshop" ? (
          <>
            <p>
              {panel === "journal"
                ? world.stage === "swimming"
                  ? "Sagar is awake and swimming"
                  : canRaid
                    ? "Fix the broken agent in the raid to wake Sagar."
                    : "Power the Workshop to unlock the bug raid and wake Sagar."
                : world.workshop === "powered"
                  ? "Your Workshop is powered."
                  : "Complete the tasks to build your village."}
            </p>
            <ol className="objectives">
              {tasks.map(({ id, title }, i) => (
                <li key={id}>
                  <strong>{world.completed.includes(id) ? "✓" : "0" + (i + 1)}</strong>
                  {title}
                  <span>{sitesForTask(id)}</span>
                </li>
              ))}
            </ol>
            <div className="pay">
              {world.passed} / {world.total} tasks · 30 XP · 15 coins total
            </div>
            <button className="gold" onClick={() => start("workshop")}>
              {world.passed ? "Resume Lab" : "Start Lab"} <ChevronRight />
            </button>
          </>
        ) : panel === "raid" ? (
          <>
            <p>
              {canRaid
                ? "The sensor keeps running. Repair the loop so the agent stops on time."
                : "Check all three tasks to power the Workshop and unlock the raid."}
            </p>
            {canRaid && (
              <div className="pay">
                {world.raid === "cleared" ? "Cleared · Practice anytime" : "20 XP · 10 coins"}
              </div>
            )}
            <button className="gold" onClick={() => start(canRaid ? "raid" : "workshop")}>
              {canRaid ? "Enter raid" : "Open Workshop"} <ChevronRight />
            </button>
            {world.raid === "cleared" && (
              <button className="plain" onClick={replay}>
                View win card
              </button>
            )}
          </>
        ) : (
          <>
            <p>
              {site?.built
                ? "Built with “" + lesson?.title + "”."
                : "Complete “" + lesson?.title + "” to build here."}
            </p>
            {site && (
              <button className="gold" onClick={() => start(site.id)}>
                {site.built ? "Practice" : "Open task"}
                <ChevronRight />
              </button>
            )}
          </>
        )}
      </div>
    </dialog>
  );
}
