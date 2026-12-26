import { type Landmark, plots } from "./assets.config";
import { designs, frame, journey, type Progress, stages, validProgress } from "./journey";
import { volumes } from "./library";

export type Village = { active: number; order: Landmark[]; books: Progress[] };
export const landmark = (chapter: number): Landmark => `chapter-${chapter + 1}`;
export function emptyVillage(active = 0): Village {
  return {
    active,
    order: volumes.map((_, i) => landmark(i)),
    books: volumes.map(() => ({ design: null, step: 0 })),
  };
}
const key = (owner: string) => "sagar:construction:v1:" + owner;
export function restoreVillage(owner: string, active = 0): Village {
  const original = emptyVillage(active);
  try {
    const data = JSON.parse(localStorage.getItem(key(owner)) ?? "null");
    if (
      Array.isArray(data?.order) &&
      data.order.length === plots.length &&
      original.order.every((id) => data.order.includes(id))
    )
      original.order = data.order;
    if (Array.isArray(data?.books))
      original.books = original.books.map((p, i) =>
        volumes[i].path && validProgress(data.books[i]) ? data.books[i] : p,
      );
  } catch {
    /* Keep the default empty shell. */
  }
  return original;
}
export function saveVillage(owner: string, { order, books }: Village) {
  try {
    localStorage.setItem(key(owner), JSON.stringify({ order, books }));
    return true;
  } catch {
    return false;
  }
}
export const draftFile = (chapter: number, round: number) =>
  `chapter-${chapter + 1}-round-${round + 1}.js`;
export const draftKey = (owner: string, file: string) => `sagar:draft:${owner}:${file}`;
// Claim a guest save once, and only after it has been stored under the signed-in profile.
export function carryVillage(owner: string) {
  try {
    if (owner === "guest" || localStorage.getItem(key(owner)) || !localStorage.getItem(key("guest")))
      return;
    const village = restoreVillage("guest");
    if (!saveVillage(owner, village)) return;
    localStorage.removeItem(key("guest"));
    for (const [chapter, book] of village.books.entries()) {
      if (book.design === null) continue;
      for (const i of stages.keys()) {
        const file = draftFile(chapter, i);
        const guest = draftKey("guest", file);
        const target = draftKey(owner, file);
        const draft = localStorage.getItem(guest);
        if (draft === null || localStorage.getItem(target) !== null) continue;
        localStorage.setItem(target, draft);
        localStorage.removeItem(guest);
      }
    }
  } catch {
    /* A failed transfer leaves the original draft in place. */
  }
}
export function updateBook(v: Village, progress: Progress): Village {
  if (!volumes[v.active]?.path || !validProgress(progress)) return v;
  return { ...v, books: v.books.map((p, i) => (i === v.active ? progress : p)) };
}
export function swapPlots(v: Village, a: Landmark, b: Landmark | number): Village {
  const from = v.order.indexOf(a),
    to = typeof b === "number" ? b : v.order.indexOf(b);
  if (from < 0 || !Number.isInteger(to) || to < 0 || to >= plots.length || from === to) return v;
  const order = [...v.order];
  [order[from], order[to]] = [order[to], order[from]];
  return { ...v, order };
}

export function sites(layout: Village) {
  return layout.books.map((p, i) => {
    const id = landmark(i),
      plot = layout.order.indexOf(id);
    const { x, y, u, v } = plots[plot];
    const { phase, action, next } = journey(p);
    const size = plot === 8 ? 208 : 262;
    const built = phase > 0;
    return {
      id,
      chapter: i,
      active: i === layout.active,
      phase,
      action,
      next,
      label: p.design === null ? "Empty plot" : designs[p.design],
      texture: "buildings",
      frame: built ? frame(p.design ?? 0, phase) : 0,
      plot,
      x,
      y,
      u,
      v,
      built,
      size,
      center: built ? y - size * (phase === 1 ? 0.14 : 0.29) : y,
    };
  });
}
export type Site = ReturnType<typeof sites>[number];
