import { ArrowLeftRight, Hammer, LockKeyhole, Play, Scan, X } from "lucide-react";
import { type RefObject, useEffect, useRef } from "react";
import type { World } from "../../lab/world";
import { type Landmark, plots, raidSpot } from "./assets.config";
import type { MapInput, Target } from "./bus";
import type { Site } from "./village";

type Command = (input: MapInput) => void;
function useExplore(send: Command, placing: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const points = new Map<number, { x: number; y: number }>();
    const leave = () => send({ kind: "leaveMap" });
    function track(e: MouseEvent, hover = false) {
      send({
        kind: "point",
        x: e.clientX,
        y: e.clientY,
        action: hover && !placing && e.target === el ? "hover" : "track",
      });
    }
    let start = { x: 0, y: 0 },
      moved = false;
    function down(e: PointerEvent) {
      if (e.button !== 0) return;
      if (e.pointerType === "touch") leave();
      else track(e);
      const p = { x: e.clientX, y: e.clientY };
      if (!points.size) {
        start = p;
        moved = false;
      }
      points.set(e.pointerId, p);
      if (points.size > 1) moved = true;
      (e.target as Element).setPointerCapture(e.pointerId);
    }
    function move(e: PointerEvent) {
      const prev = points.get(e.pointerId);
      if (e.pointerType !== "touch") track(e, !points.size && !e.buttons);
      if (!prev) return;
      const x = e.clientX,
        y = e.clientY;
      if (!moved && points.size === 1 && Math.hypot(x - start.x, y - start.y) < 6) return;
      moved = true;
      const other = Array.from(points.entries()).find(([id]) => id !== e.pointerId)?.[1];
      if (other) {
        const old = Math.hypot(prev.x - other.x, prev.y - other.y);
        if (old > 10)
          send({
            kind: "zoom",
            x: (x + other.x) / 2,
            y: (y + other.y) / 2,
            factor: Math.hypot(x - other.x, y - other.y) / old,
          });
      } else send({ kind: "pan", x: x - prev.x, y: y - prev.y });
      points.set(e.pointerId, { x, y });
    }
    const up = (e: PointerEvent) => points.delete(e.pointerId);
    function click(e: MouseEvent) {
      if (moved && e.detail) {
        e.preventDefault();
        e.stopPropagation();
      } else if (!placing && e.target === el && e.detail === 1) {
        send({ kind: "point", x: e.clientX, y: e.clientY, action: "tap" });
      }
    }
    function wheel(e: WheelEvent) {
      e.preventDefault();
      track(e);
      send({
        kind: "zoom",
        x: e.clientX,
        y: e.clientY,
        factor: Math.exp(-Math.max(-250, Math.min(e.deltaY * (e.deltaMode ? 16 : 1), 250)) * 0.0019),
      });
    }
    const reset = () => send({ kind: "reset" });
    el.addEventListener("wheel", wheel, { passive: false });
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    el.addEventListener("lostpointercapture", up);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("click", click, true);
    el.addEventListener("dblclick", reset);
    return () => {
      el.removeEventListener("wheel", wheel);
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
      el.removeEventListener("lostpointercapture", up);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("click", click, true);
      el.removeEventListener("dblclick", reset);
    };
  }, [send, placing]);
  return ref;
}
export default function Plots({
  markers,
  sites,
  world,
  send,
  choose,
  moving,
  cancel,
  place,
}: {
  markers: RefObject<HTMLDivElement | null>;
  sites: Site[];
  world: World;
  send: Command;
  choose: (id: Target) => void;
  moving?: Landmark;
  cancel: () => void;
  place: (plot: number) => void;
}) {
  const explorer = useExplore(send, !!moving);
  const started = sites.some((s) => s.built);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (moving) cancel();
        else send({ kind: "reset" });
      }
    };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [moving, cancel, send]);
  return (
    <>
      <div className="explore" ref={explorer}>
        <div className="markers" ref={markers}>
          {moving &&
            plots.map((plot, i) =>
              sites.some((s) => s.plot === i) ? null : (
                <button
                  key={plot.name}
                  className="plot moving vacant"
                  style={{ left: plot.x / 15.36 + "%", top: plot.y / 10.24 + "%" }}
                  aria-label={"Move to " + plot.name + " plot"}
                  onClick={() => place(i)}
                >
                  <span className="plot-tip">{plot.name}</span>
                  <span className="beacon">
                    <ArrowLeftRight />
                  </span>
                </button>
              ),
            )}
          {sites.map((site) => {
            const workshop = site.id === "workshop";
            if (!started && !workshop) return null;
            const locked = !workshop && !site.built;
            const label = moving
              ? site.id === moving
                ? "Cancel move"
                : "Move to " + site.label
              : workshop
                ? site.built
                  ? "Workshop"
                  : "Build Workshop"
                : site.label;
            const state = workshop
              ? site.powered
                ? "powered"
                : world.passed + "/" + world.total
              : locked
                ? "locked"
                : "built";
            return (
              <button
                key={site.id}
                className={
                  "plot " +
                  (workshop ? "launch " : "") +
                  (locked ? "locked " : "") +
                  (moving ? "moving " : "") +
                  (site.built ? "built" : "empty")
                }
                style={{
                  left: site.x / 15.36 + "%",
                  top: (moving ? site.y : site.center) / 10.24 + "%",
                  width: (moving ? 198 : site.built ? site.size * 0.83 : 185) / 15.36 + "%",
                  height: (moving ? 100 : site.built ? site.size * 0.64 : 114) / 10.24 + "%",
                }}
                aria-label={moving ? label : label + " · " + state}
                onPointerEnter={(e) => {
                  if (e.pointerType === "mouse") send({ kind: "hover", target: site.id });
                }}
                onPointerLeave={() => send({ kind: "hover" })}
                onFocus={(e) => {
                  if (e.currentTarget.matches(":focus-visible"))
                    send({ kind: "hover", target: site.id });
                }}
                onBlur={() => send({ kind: "hover" })}
                onClick={() => choose(site.id)}
              >
                <span className="plot-tip">{label}</span>
                {moving ? (
                  <span className="beacon">{moving === site.id ? <X /> : <ArrowLeftRight />}</span>
                ) : workshop ? (
                  <span className="beacon">
                    {site.built ? <Play fill="currentColor" /> : <Hammer />}
                  </span>
                ) : locked ? (
                  <span className="plot-lock">
                    <LockKeyhole />
                  </span>
                ) : null}
              </button>
            );
          })}
          {world.raid === "ready" && !moving && (
            <button
              className="bug-hit"
              style={{ left: raidSpot.x / 15.36 + "%", top: raidSpot.y / 10.24 + "%" }}
              aria-label="Bug raid"
              onClick={() => choose("raid")}
            >
              <span className="plot-tip">Bug raid</span>
            </button>
          )}
          <button className="pet" aria-label="Pet Sagar" onClick={() => send({ kind: "pet" })} />
        </div>
      </div>
      {moving ? (
        <button className="move-cancel gold" onClick={cancel}>
          <X size={18} /> Pick a plot · Cancel
        </button>
      ) : (
        <button
          className="round recenter"
          title="Reset view"
          aria-label="Reset view"
          onClick={() => send({ kind: "reset" })}
        >
          <Scan />
        </button>
      )}
    </>
  );
}
