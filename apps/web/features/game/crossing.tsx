import { Zap } from "lucide-react";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { art, crossingMs } from "./assets.config";
import { Lightning } from "./lightning";
import type { Effects } from "./sound";

type Trip = { destination: boolean; duration: number };

const sparks = Array.from(
  { length: 56 },
  (_, i) => "rotate(" + i * 137 + "deg) translateY(" + (12 + (i % 7) * 4) + "vmin)",
);

export function useCrossing(sound: Effects) {
  const [ocean, setOcean] = useState(false);
  const [ready, setReady] = useState<"loading" | "ready" | "error">("loading");
  const [trip, setTrip] = useState<Trip>();
  const portal = useRef<HTMLButtonElement>(null);
  const visited = useRef(false);
  function travel() {
    if (trip || ready !== "ready") return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const duration = reduced ? 0 : visited.current ? crossingMs.repeat : crossingMs.first;
    visited.current = true;
    if (!duration) {
      setOcean(!ocean);
      return;
    }
    setTrip({ destination: !ocean, duration });
    void sound.cross(duration / 1000);
  }
  useEffect(() => {
    if (!trip) return;
    const change = () => setOcean(trip.destination);
    const switchBase = setTimeout(change, trip.duration * 0.575);
    const finish = () => {
      change();
      setTrip(undefined);
      portal.current?.focus({ preventScroll: true });
    };
    const done = setTimeout(finish, trip.duration);
    const visibility = () => {
      if (document.hidden) finish();
    };
    document.addEventListener("visibilitychange", visibility);
    return () => {
      clearTimeout(switchBase);
      clearTimeout(done);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [trip]);
  const label =
    ready === "loading"
      ? "Loading Bittu’s ocean"
      : ready === "error"
        ? "Ocean unavailable · Reload to retry"
        : ocean
          ? "Return to Sagar"
          : "Visit Bittu";
  const button = (
    <button
      ref={portal}
      className="portal"
      data-ocean={ocean}
      aria-label={label}
      aria-disabled={!!trip || ready !== "ready"}
      onClick={travel}
    >
      <span
        className="portal-face"
        style={{ backgroundImage: "url(" + (ocean ? art.sagar : art.bittu) + ")" }}
      />
      <Zap fill="currentColor" aria-hidden="true" />
      <span className="travel-label">{label}</span>
    </button>
  );
  // A fast learner can open the lab before the ocean finishes loading.
  function visitSide(destination: boolean) {
    if (destination === ocean) return;
    if (ready === "loading") setOcean(destination);
    else travel();
  }
  return { ocean, button, ready, setReady, trip, visitSide };
}

export function Crossing({ duration }: { duration: number }) {
  return (
    <div
      aria-hidden="true"
      className="crossing"
      style={{ "--travel": duration + "ms", "--cloud": "url(" + art.cloud + ")" } as CSSProperties}
    >
      <div className="charge" />
      <div className="sparks">
        {sparks.map((transform) => (
          <i key={transform} style={{ transform }} />
        ))}
      </div>
      <div className="strike">
        <Lightning />
      </div>
      <div className="impact" />
      <div className="shock" />
      <div className="shock echo" />
      <div className="mist" />
      <div className="clouds">
        <i />
        <i />
        <i />
        <i />
        <i />
        <i />
      </div>
    </div>
  );
}
