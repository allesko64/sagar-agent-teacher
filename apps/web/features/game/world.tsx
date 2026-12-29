"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { framing, type Landmark } from "./assets.config";
import { type CueKind, createBus, type MapInput, type Stamp, sameStamp, type Target } from "./bus";
import { useChapterTransition } from "./chapter-transition";
import Plots from "./plots";
import { SeaControls } from "./sea-controls";
import type { Effects } from "./sound";
import { sites, type Village } from "./village";
export type Cue = { id: string; kind: CueKind; coins: number; objectives?: string[] };
let teardown: Promise<void> = Promise.resolve();
let generations = 0;
export default function WorldView({
  session,
  cue,
  open,
  enabled,
  village,
  focus,
  moving,
  cancel,
  place,
  lab,
  ocean,
  onSea,
  onFrame,
  teach,
  learned,
  sound,
}: {
  ocean: boolean;
  onSea: (state: "ready" | "error") => void;
  onFrame?: () => void;
  teach: () => void;
  learned: boolean;
  sound: Effects;
  session: string;
  cue?: Cue;
  enabled: boolean;
  village: Village;
  focus?: Landmark;
  moving?: Landmark;
  cancel: () => void;
  place: (plot: number) => void;
  lab: boolean;
  open: (target: Target) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const latest = useRef({ open, enabled, village, focus, lab, moving, ocean, onFrame });
  const stamp = useRef<Stamp>({ session, generation: 0 });
  const [bus] = useState(createBus);
  const markers = useRef<HTMLDivElement>(null);
  const send = useCallback(
    (input: MapInput) => bus.emit("map.control", { ...stamp.current, input }),
    [bus],
  );
  const paint = useCallback((x: number, y: number, scale: number) => {
    if (!markers.current) return;
    const style = markers.current.style;
    style.width = 1536 * scale + "px";
    style.left = x + "px";
    style.top = y + "px";
  }, []);
  useEffect(() => {
    const { x, y, span } = framing(innerWidth, innerHeight);
    paint(x, y, span / 1536);
  }, [paint]);
  const [ready, setReady] = useState(false);
  const [fault, setFault] = useState(false);
  const { reveal } = useChapterTransition();
  useEffect(() => {
    if (ready || fault) reveal?.();
  }, [ready, fault, reveal]);
  useEffect(() => {
    latest.current = { open, enabled, village, focus, lab, moving, ocean, onFrame };
  });
  useEffect(() => {
    const mine = { session, generation: ++generations };
    stamp.current = mine;
    let disposed = false;
    let game: { destroy: () => Promise<void> } | undefined;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const policy = () =>
      bus.emit("input.policy", {
        ...mine,
        worldEnabled: latest.current.enabled,
        mapVisible: !latest.current.lab,
        ocean: latest.current.ocean,
        motion: reduced.matches ? "reduced" : "full",
      });
    const off = [
      bus.on("sea.ready", (d) => {
        if (sameStamp(d, mine)) onSea("ready");
      }),
      bus.on("world.sound", (d) => {
        if (sameStamp(d, mine)) sound.play(d.effect);
      }),
      bus.on("scene.ready", (d) => {
        if (!sameStamp(d, mine)) return;
        setReady(true);
        policy();
        bus.emit("world.sync", {
          ...mine,
          village: latest.current.village,
          moving: !!latest.current.moving,
        });
        if (latest.current.focus) send({ kind: "focus", target: latest.current.focus });
      }),
      bus.on("map.frame", (d) => {
        if (!sameStamp(d, mine)) return;
        paint(d.x, d.y, d.scale);
        latest.current.onFrame?.();
      }),
      bus.on("map.cursor", (d) => {
        if (sameStamp(d, mine)) markers.current?.toggleAttribute("data-turtle", d.onTurtle);
      }),
      bus.on("world.intent", (d) => {
        if (sameStamp(d, mine)) latest.current.open(d.target);
      }),
      bus.on("scene.fault", (d) => {
        if (!sameStamp(d, mine)) return;
        onSea("error");
        if (d.kind !== "ocean") setFault(true);
      }),
    ];
    const hide = () => {
      if (document.hidden) policy();
    };
    document.addEventListener("visibilitychange", hide);
    reduced.addEventListener("change", policy);
    const previous = teardown;
    void (async () => {
      try {
        await previous;
        const { boot } = await import("./scene");
        if (disposed || !host.current) return;
        game = boot(host.current, bus, mine);
      } catch {
        if (!disposed) setFault(true);
      }
    })();
    return () => {
      disposed = true;
      document.removeEventListener("visibilitychange", hide);
      reduced.removeEventListener("change", policy);
      for (const f of off) f();
      if (game) teardown = game.destroy();
    };
  }, [bus, session, paint, send, onSea, sound]);
  useEffect(() => {
    bus.emit("world.sync", {
      ...stamp.current,
      village,
      moving: !!moving,
    });
  }, [bus, village, moving]);
  useEffect(() => {
    send({ kind: "hover" });
    send({ kind: "focus", target: lab || ocean ? undefined : focus });
  }, [send, focus, lab, ocean]);
  useEffect(() => {
    if (cue)
      bus.emit("cue.play", {
        ...stamp.current,
        cueId: cue.id,
        kind: cue.kind,
        coins: cue.coins,
        objectives: cue.objectives,
      });
  }, [bus, cue]);
  useEffect(() => {
    bus.emit("input.policy", {
      ...stamp.current,
      worldEnabled: enabled,
      mapVisible: !lab,
      ocean,
      motion: matchMedia("(prefers-reduced-motion: reduce)").matches ? "reduced" : "full",
    });
  }, [bus, enabled, lab, ocean]);
  return (
    <>
      <div className="world" data-ready={ready} ref={host} aria-hidden="true">
        {!ready && !fault && <div className="boot">Finding Sagar…</div>}
        {fault && <p>World view unavailable. Use the controls below.</p>}
      </div>
      <div className="map-overlay" inert={!enabled} hidden={lab}>
        {ocean ? (
          <SeaControls
            markers={markers}
            teach={teach}
            learned={learned}
            send={(input) => bus.emit("sea.input", { ...stamp.current, input })}
          />
        ) : (
          <Plots
            markers={markers}
            sites={sites(village)}
            send={send}
            choose={open}
            moving={moving}
            cancel={cancel}
            place={place}
          />
        )}
      </div>
    </>
  );
}
