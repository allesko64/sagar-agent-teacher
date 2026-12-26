"use client";

import { usePathname, useRouter } from "next/navigation";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { art } from "./assets.config";

type Passage = { to: string; phase: "leave" | "hold" | "enter" };
type Navigation = {
  busy: boolean;
  go: (to: string) => void;
  reveal?: () => void;
};

const NavigationContext = createContext<Navigation | null>(null);

export function useChapterTransition() {
  const navigation = useContext(NavigationContext);
  if (!navigation) throw new Error("Missing ChapterTransition in the root layout");
  return navigation;
}

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// The sky stays mounted while Next replaces the page underneath it.
export default function ChapterTransition({ children }: { children: ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const previous = useRef(path);
  const veil = useRef<HTMLDivElement>(null);
  const [trip, setTrip] = useState<Passage>();

  const go = useCallback(
    (to: string) => {
      if (reduced()) return router.push(to);
      setTrip((current) => current ?? { to, phase: "leave" });
    },
    [router],
  );

  useLayoutEffect(() => {
    if (previous.current === path) return;
    previous.current = path;
    // Back and forward also get the arrival animation, without a second push.
    setTrip(reduced() ? undefined : { to: path, phase: "hold" });
  }, [path]);

  const reveal = useCallback(() => {
    setTrip((current) =>
      current?.phase === "hold" && current.to === path ? { to: path, phase: "enter" } : current,
    );
  }, [path]);

  useEffect(() => {
    if (!trip) return;
    if (trip.phase === "hold") {
      // A cold route can take longer than its artwork. Bound both waits so a
      // failed navigation or renderer can't leave the controls covered.
      const timer =
        trip.to === path ? setTimeout(reveal, 4000) : setTimeout(() => setTrip(undefined), 20000);
      return () => clearTimeout(timer);
    }
    let live = true;
    const finish = () => {
      if (!live) return;
      if (trip.phase === "leave") {
        setTrip({ to: trip.to, phase: "hold" });
        router.push(trip.to);
      } else {
        setTrip(undefined);
      }
    };
    // Follow the actual CSS timing, including cancellation when motion is disabled.
    const animation = veil.current?.getAnimations()[0];
    if (animation) void animation.finished.then(finish, finish);
    else finish();
    return () => {
      live = false;
    };
  }, [trip, path, router, reveal]);

  return (
    <NavigationContext.Provider
      value={{
        go,
        busy: !!trip,
        reveal: trip?.phase === "hold" && trip.to === path ? reveal : undefined,
      }}
    >
      <div
        className="chapter-stage"
        data-page={path === "/" ? "shelf" : "world"}
        data-phase={trip?.phase}
      >
        <div inert={!!trip}>{children}</div>
        {trip && (
          <div className="chapter-veil" ref={veil} role="status">
            <div className="chapter-sky" style={{ backgroundImage: `url(${art.sky})` }} />
            <span>{trip.to === "/" ? "Returning to chapters…" : "Opening chapter…"}</span>
          </div>
        )}
      </div>
    </NavigationContext.Provider>
  );
}
