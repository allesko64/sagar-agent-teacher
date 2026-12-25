import type { World } from "../../lab/world";
import { type Landmark, landmarks, plots } from "./assets.config";

export type Village = { camp: boolean; order: (Landmark | null)[] };
export function emptyVillage(): Village {
  return { camp: false, order: plots.map((_, i) => landmarks[i]?.id ?? null) };
}
export function restoreVillage(owner: string): Village {
  try {
    const v = JSON.parse(localStorage.getItem("sagar:village:" + owner) ?? "null");
    if (
      Array.isArray(v?.order) &&
      v.order.length <= plots.length &&
      v.order.filter((id: unknown) => id !== null).length === landmarks.length &&
      landmarks.every((l) => v.order.includes(l.id))
    )
      return { camp: v.camp === true, order: plots.map((_, i) => v.order[i] ?? null) };
  } catch {
    /* Corrupt or unavailable storage. Progress still comes from World. */
  }
  return emptyVillage();
}
// A guest who signs in keeps the island they arranged, unless the account already has one.
export function carryVillage(owner: string) {
  try {
    const guest = localStorage.getItem("sagar:village:guest");
    if (guest && !localStorage.getItem("sagar:village:" + owner))
      localStorage.setItem("sagar:village:" + owner, guest);
  } catch {
    /* The default layout is still playable. */
  }
}
export function swapPlots(v: Village, a: Landmark, b: Landmark | number): Village {
  const from = v.order.indexOf(a),
    to = typeof b === "number" ? b : v.order.indexOf(b);
  if (from < 0 || !Number.isInteger(to) || to < 0 || to >= plots.length || from === to) return v;
  const order = [...v.order];
  [order[from], order[to]] = [order[to], order[from]];
  return { ...v, order };
}
export function sites(world: World, layout: Village) {
  return landmarks.map((l) => {
    const plot = layout.order.indexOf(l.id);
    const built = l.task ? world.completed.includes(l.task) : layout.camp || world.passed > 0;
    const powered = l.id === "workshop" && world.workshop === "powered";
    const size = powered ? 294 : l.size;
    const { x, y, u, v } = plots[plot];
    const texture: "tree" | "village" = l.id === "tree" ? "tree" : "village";
    const frame = powered ? 0 : l.frame;
    return {
      ...l,
      texture,
      frame,
      plot,
      x,
      y,
      u,
      v,
      built,
      powered,
      size,
      center: built ? y - size * 0.23 : y,
    };
  });
}
export type Site = ReturnType<typeof sites>[number];
