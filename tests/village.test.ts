import { describe, expect, it, vi } from "vitest";
import { plots, projectTile } from "../apps/web/features/game/assets.config";
import { IslandCamera } from "../apps/web/features/game/camera";
import {
  emptyVillage,
  landmark,
  restoreVillage,
  saveVillage,
  sites,
  swapPlots,
  updateBook,
} from "../apps/web/features/game/village";

describe("Sagar's meadow", () => {
  it("keeps an empty shell until a full round has been completed", () => {
    const layout = emptyVillage();
    for (const step of [0, 1]) {
      const map = sites(updateBook(layout, { design: 1, step }));
      expect(map.filter((s) => s.built)).toHaveLength(0);
      expect(map.filter((s) => s.active)).toHaveLength(1);
    }
  });
  it("projects nine distinct plots along two diagonal axes", () => {
    const center = projectTile(0, 0);
    expect(projectTile(1, 0)).toEqual({ x: center.x + 48, y: center.y + 24 });
    expect(projectTile(0, 1)).toEqual({ x: center.x - 48, y: center.y + 24 });
    expect(new Set(plots.map((p) => p.x + "," + p.y)).size).toBe(9);
  });

  it("allows the same building on two chapters, with independent progress and placement", () => {
    const first = updateBook(emptyVillage(), { design: 8, step: 2 });
    const second = updateBook({ ...first, active: 1 }, { design: 8, step: 6 });
    expect(
      sites(second)
        .slice(0, 2)
        .map((s) => s.frame),
    ).toEqual([24, 26]);
    const moved = swapPlots(second, landmark(1), landmark(0));
    expect(sites(moved)[1]).toMatchObject({ plot: 0, frame: 26 });
    expect(swapPlots(moved, landmark(1), 9)).toBe(moved);
    expect(swapPlots(moved, landmark(1), 1)).toEqual(second);
    expect(sites(swapPlots(second, landmark(0), 8))[0].plot).toBe(8);
    expect(updateBook({ ...second, active: 3 }, { design: 0, step: 6 }).books).toEqual(second.books);
  });
  it("isolates accounts and ignores damaged entries without losing another building", () => {
    const store = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => store.get(k),
      setItem: (k: string, value: string) => store.set(k, value),
    });
    try {
      const layout = updateBook(emptyVillage(), { design: 0, step: 5 });
      saveVillage("a", layout);
      expect(restoreVillage("a")).toEqual(layout);
      expect(restoreVillage("b")).toEqual(emptyVillage());
      const invalid = emptyVillage();
      invalid.books[1].step = 99;
      invalid.books[0] = layout.books[0];
      invalid.order[0] = invalid.order[1];
      saveVillage("a", invalid);
      expect(restoreVillage("a")).toEqual(layout);
    } finally {
      vi.unstubAllGlobals();
    }
  });
  it("limits zoom and frames a building away from its menu", () => {
    const camera = new IslandCamera(),
      village = sites(emptyVillage());
    camera.resize(1280, 720);
    const base = camera.step(16, true);
    camera.control({ kind: "zoom", x: 640, y: 360, factor: 50 }, village);
    expect(camera.step(16, true).scale).toBeCloseTo(base.scale * 2.65);
    camera.control({ kind: "focus", target: landmark(2) }, village);
    const frame = camera.step(16, true);
    expect(frame.x + (village[2].x - 768) * frame.scale).toBeLessThan(640);
    camera.control({ kind: "reset" }, village);
    expect(camera.step(16, true)).toEqual(base);
  });
});
