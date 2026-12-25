import type { World } from "../../lab/world";
import type { Landmark } from "./assets.config";
import type { Village } from "./village";
export type CameraInput =
  | { kind: "pan"; x: number; y: number }
  | { kind: "zoom"; x: number; y: number; factor: number }
  | { kind: "reset" | "pet" }
  | { kind: "hover" | "focus"; target?: Landmark };
export type MapInput =
  | CameraInput
  | { kind: "point"; x: number; y: number; action: "hover" | "track" | "tap" }
  | { kind: "leaveMap" };
export type Stamp = { session: string; generation: number };
export type Target = Landmark | "raid";
export type CueKind = "task" | "build" | "fail" | "raid";
export type SeaInput =
  | { kind: "water"; x: number; y: number; tap: boolean }
  | { kind: "pet" }
  | { kind: "star"; index: number };
export type GameEvents = {
  "sea.input": Stamp & { input: SeaInput };
  "world.sound": Stamp & { effect: "bubble" | "star" | "pet" | "twinkle" };
  "sea.ready": Stamp;
  "scene.ready": Stamp;
  "world.intent": Stamp & { target: Target; action: "focus" | "open"; inputId: string };
  "world.sync": Stamp & { revision: number; view: World; village: Village; moving: boolean };
  "map.control": Stamp & { input: MapInput };
  "map.cursor": Stamp & { onTurtle: boolean };
  "map.frame": Stamp & { x: number; y: number; scale: number };
  "input.policy": Stamp & {
    worldEnabled: boolean;
    mapVisible: boolean;
    ocean: boolean;
    motion: "full" | "reduced";
  };
  "cue.play": Stamp & { cueId: string; kind: CueKind; coins: number; objectives?: string[] };
  "cue.finished": Stamp & { cueId: string; outcome: "settled" | "skipped" };
  "scene.fault": Stamp & { kind: "asset" | "context" | "boot" | "ocean" };
};
type Name = keyof GameEvents;
type Listener<K extends Name> = (detail: GameEvents[K]) => void;
export interface GameBus {
  emit<K extends Name>(name: K, detail: GameEvents[K]): void;
  on<K extends Name>(name: K, fn: Listener<K>): () => void;
  listeners(): number;
}
export function createBus(
  report = (kind: string) => console.error({ event: "bus_listener_failed", kind }),
) {
  const table = new Map<Name, Set<Listener<Name>>>();
  const queue: { name: Name; detail: GameEvents[Name] }[] = [];
  let dispatching = false;
  const bus: GameBus = {
    emit(name, detail) {
      queue.push({
        name,
        detail: process.env.NODE_ENV === "production" ? detail : Object.freeze(detail),
      });
      if (dispatching) return;
      dispatching = true;
      try {
        for (let next = queue.shift(); next; next = queue.shift()) {
          for (const fn of [...(table.get(next.name) ?? [])]) {
            try {
              fn(next.detail);
            } catch {
              report(next.name);
            }
          }
        }
      } finally {
        dispatching = false;
      }
    },
    on(name, fn) {
      const set = table.get(name) ?? new Set();
      table.set(name, set);
      const entry = fn as Listener<Name>;
      set.add(entry);
      return () => {
        set.delete(entry);
      };
    },
    listeners: () => [...table.values()].reduce((n, s) => n + s.size, 0),
  };
  return bus;
}
export const sameStamp = (a: Stamp, b: Stamp) =>
  a.session === b.session && a.generation === b.generation;
