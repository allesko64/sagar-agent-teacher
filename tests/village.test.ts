import { describe, expect, it, vi } from "vitest";
import { plots, projectTile } from "../apps/web/features/game/assets.config";
import { IslandCamera } from "../apps/web/features/game/camera";
import { emptyVillage, restoreVillage, sites, swapPlots } from "../apps/web/features/game/village";
import { project } from "../apps/web/lab/world";

describe("Sagar's meadow", () => {
  it("keeps a new shell clear and never awards progress for moving a camp", () => {
    const layout = emptyVillage(),
      world = project([]);
    expect(sites(world, layout).filter((s) => s.built)).toHaveLength(0);
    const camp = { ...layout, camp: true };
    const moved = swapPlots(camp, "workshop", "tree");
    const placed = sites(world, moved);
    expect(placed.filter((s) => s.built).map((s) => s.id)).toEqual(["workshop"]);
    expect(placed[0].plot).toBe(1);
    expect(swapPlots(moved, "tree", "workshop")).toEqual(camp);
    expect(world.xp).toBe(0);
  });
  it("projects eight distinct plots along two diagonal axes", () => {
    const center = projectTile(0, 0);
    expect(projectTile(1, 0)).toEqual({ x: center.x + 48, y: center.y + 24 });
    expect(projectTile(0, 1)).toEqual({ x: center.x - 48, y: center.y + 24 });
    expect(new Set(plots.map((p) => p.x + "," + p.y)).size).toBe(8);
  });
  it("moves a camp to open ground without displacing another landmark", () => {
    const layout = { ...emptyVillage(), camp: true };
    const moved = swapPlots(swapPlots(layout, "workshop", 4), "workshop", 7);
    expect(moved.order).toEqual([null, "tree", "dome", "core", null, null, null, "workshop"]);
    expect(swapPlots(moved, "workshop", 8)).toBe(moved);
    expect(swapPlots(moved, "workshop", 0)).toEqual(layout);
    expect(sites(project([]), moved)[0].plot).toBe(7);
  });
  it("preserves a saved four-plot village and adds four empty spaces", () => {
    const order = ["tree", "workshop", "core", "dome"];
    vi.stubGlobal("localStorage", { getItem: () => JSON.stringify({ camp: true, order }) });
    try {
      expect(restoreVillage("old")).toEqual({ camp: true, order: [...order, null, null, null, null] });
      order[0] = "core";
      expect(restoreVillage("damaged")).toEqual(emptyVillage());
    } finally {
      vi.unstubAllGlobals();
    }
  });
  it("reconstructs the village from saved tasks in any order", () => {
    const v = emptyVillage();
    for (const [task, id] of [
      ["decision", "tree"],
      ["tool", "core"],
      ["loop", "dome"],
    ]) {
      const map = sites(project([task]), v);
      expect(map.filter((s) => s.built).map((s) => s.id)).toEqual(["workshop", id]);
      expect(map[0].powered).toBe(false);
    }
    const town = sites(project(["tool", "loop", "decision", "workshop", "raid"]), v);
    expect(town.every((s) => s.built)).toBe(true);
    expect(town[0].powered).toBe(true);
  });
  it("limits zoom and frames a building away from its menu", () => {
    const camera = new IslandCamera(),
      village = sites(project([]), emptyVillage());
    camera.resize(1280, 720);
    const base = camera.step(16, true);
    camera.control({ kind: "zoom", x: 640, y: 360, factor: 50 }, village);
    expect(camera.step(16, true).scale).toBeCloseTo(base.scale * 2.65);
    camera.control({ kind: "focus", target: "dome" }, village);
    const frame = camera.step(16, true);
    expect(frame.x + (village[2].x - 768) * frame.scale).toBeLessThan(640);
    camera.control({ kind: "reset" }, village);
    expect(camera.step(16, true)).toEqual(base);
  });
});
