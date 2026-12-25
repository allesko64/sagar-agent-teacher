import { tasks } from "../lab/catalog";
import type { Query } from "./db";
import { credit, Problem, profile } from "./service";
import { localMode } from "./settings";
export const checkpoints: Record<string, string[]> = {
  new: [],
  partial: [tasks[0].id],
  won: [...tasks.map((t) => t.id), "workshop", "raid"],
};
export async function rebuild(q: Query, owner: string, checkpoint: string) {
  if (!localMode() || !Object.hasOwn(checkpoints, checkpoint)) throw new Problem(400, "Unknown action");
  await q("DELETE FROM profiles WHERE owner=$1", [owner]);
  await profile(q, owner);
  for (const objective of checkpoints[checkpoint])
    await credit(q, owner, objective, crypto.randomUUID());
}
