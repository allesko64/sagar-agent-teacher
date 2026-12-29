import { Zap } from "lucide-react";
import { type CSSProperties, type RefObject, useCallback, useEffect, useRef, useState } from "react";
import { art, crossingMs } from "./assets.config";
import { Lightning } from "./lightning";
import type { Effects } from "./sound";

type Trip = {
  destination: boolean;
  phase: "depart" | "covered" | "arrive";
  timing: typeof crossingMs.first;
};

const sparks = Array.from(
  { length: 56 },
  (_, i) => "rotate(" + i * 137 + "deg) translateY(" + (12 + (i % 7) * 4) + "vmin)",
);

export function useCrossing(sound: Effects) {
  const [ocean, setOcean] = useState(false);
  const [ready, setReady] = useState<"loading" | "ready" | "error">("loading");
  const [trip, setTrip] = useState<Trip>();
  const portal = useRef<HTMLButtonElement>(null);
  const mist = useRef<HTMLDivElement>(null);
  const restoreFocus = useRef(false);
  const visited = useRef(false);
  function travel() {
    if (trip || ready !== "ready") return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setOcean(!ocean);
      return;
    }
    const timing = visited.current ? crossingMs.repeat : crossingMs.first;
    visited.current = true;
    restoreFocus.current = document.activeElement === portal.current;
    setTrip({ destination: !ocean, phase: "depart", timing });
    void sound.cross(timing.depart / 1000);
  }
  const reveal = useCallback(() => {
    setTrip((current) => (current?.phase === "covered" ? { ...current, phase: "arrive" } : current));
  }, []);
  useEffect(() => {
    if (!trip) {
      if (restoreFocus.current) portal.current?.focus({ preventScroll: true });
      restoreFocus.current = false;
      return;
    }
    let live = true;
    const finish = () => {
      if (!live) return;
      live = false;
      setOcean(trip.destination);
      setTrip(undefined);
    };
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const skip = () => {
      if (document.hidden || motion.matches) finish();
    };
    // Freeze the closed clouds until Phaser projects the new map. Only a stalled
    // renderer needs the fallback. The animation itself owns both other phases.
    let fallback: ReturnType<typeof setTimeout> | undefined;
    if (trip.phase === "covered") {
      fallback = setTimeout(reveal, 1000);
    } else {
      const animation = mist.current?.getAnimations()[0];
      if (!animation) finish();
      else
        void animation.finished.then(() => {
          if (!live) return;
          if (trip.phase === "arrive") return finish();
          setOcean(trip.destination);
          setTrip({ ...trip, phase: "covered" });
        }, finish);
    }
    document.addEventListener("visibilitychange", skip);
    motion.addEventListener("change", skip);
    skip();
    return () => {
      live = false;
      clearTimeout(fallback);
      document.removeEventListener("visibilitychange", skip);
      motion.removeEventListener("change", skip);
    };
  }, [trip, reveal]);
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
  const duration = trip?.timing[trip.phase === "arrive" ? "arrive" : "depart"];
  return {
    ocean,
    button,
    ready,
    setReady,
    trip,
    visitSide,
    duration,
    onFrame: trip?.phase === "covered" ? reveal : undefined,
    overlay: trip && <Crossing trip={trip} mist={mist} />,
  };
}

function Crossing({ trip, mist }: { trip: Trip; mist: RefObject<HTMLDivElement | null> }) {
  return (
    <div
      aria-hidden="true"
      className="crossing"
      data-phase={trip.phase}
      data-to={trip.destination ? "sea" : "sky"}
      style={{ "--cloud": "url(" + art.cloud + ")" } as CSSProperties}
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
      <div className="mist" ref={mist} />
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
