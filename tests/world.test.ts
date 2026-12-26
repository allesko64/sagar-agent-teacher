import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createBus } from "../apps/web/features/game/bus";
import { raid, tasks } from "../apps/web/lab/catalog";
import { advance, Locked, locked, project, type Stage } from "../apps/web/lab/world";
import { run } from "../apps/web/runner/exercise";
import { type DB, fixture, type Query } from "../apps/web/server/db";
import { rebuild } from "../apps/web/server/fixtures";
import { check, lab, profile, save } from "../apps/web/server/service";
import { answers } from "./answers";

let db: DB;
const uuid = () => crypto.randomUUID();
const all = { decision: 1, tool: 1, loop: 1 };
const view = (owner: string) => db.tx((q) => lab(q, owner)).then((l) => l.world);
async function learner(owner: string, files = answers) {
  await db.tx(async (q) => {
    await profile(q, owner);
    for (const t of tasks) await save(q, owner, { task: t.id, revision: 0, source: files[t.id] });
  });
}
beforeAll(async () => {
  db = await fixture();
});
afterAll(() => db.close());
describe("world state", () => {
  it("table-tests every stage transition", () => {
    const table: [Stage, string, Stage | "locked"][] = [
      ["resting", "decision", "learning"],
      ["resting", "workshop", "locked"],
      ["resting", "raid", "locked"],
      ["learning", "tool", "learning"],
      ["learning", "workshop", "powered"],
      ["learning", "raid", "locked"],
      ["powered", "loop", "powered"],
      ["powered", "workshop", "powered"],
      ["powered", "raid", "swimming"],
      ["swimming", "decision", "swimming"],
      ["swimming", "workshop", "swimming"],
      ["swimming", "raid", "swimming"],
    ];
    for (const [from, fact, to] of table) {
      if (to === "locked") expect(() => advance(from, fact)).toThrow(Locked);
      else expect(advance(from, fact)).toBe(to);
    }
    expect(() => advance("resting", "unknown")).toThrow();
  });
  it("derives buildings, unlocks and actions from progress", () => {
    const fresh = project([]);
    expect(fresh).toMatchObject({ stage: "resting", workshop: "available", raid: "locked", passed: 0 });
    expect(locked(fresh, "raid")).toMatch(/final exercise/);
    expect(locked(fresh, "practice")).toBeNull();
    expect(project(["loop", "decision"])).toMatchObject({ stage: "learning", workshop: "in progress" });
    const powered = project([...tasks.map((t) => t.id), "workshop"]);
    expect(powered).toMatchObject({ stage: "powered", raid: "ready", teach: "ready" });
    expect(locked(powered, "raid")).toBeNull();
    expect(project(["raid", ...powered.completed])).toMatchObject({
      stage: "swimming",
      raid: "cleared",
    });
    expect(() => project(["decision", "raid"])).toThrow(Locked);
  });
  it("refuses the raid endpoint to a new learner", async () => {
    await learner("newcomer");
    await expect(
      db.tx((q) => save(q, "newcomer", { task: raid.id, revision: 0, source: answers.raid })),
    ).rejects.toMatchObject({ status: 403 });
    await expect(check(db, "newcomer", uuid(), { raid: 1 }, 50, run)).rejects.toMatchObject({
      status: 403,
    });
    await expect(
      check(db, "newcomer", uuid(), { decision: 1, tool: 1, raid: 1 }, 50, run),
    ).rejects.toMatchObject({ status: 400 });
    expect((await view("newcomer")).stage).toBe("resting");
  });
});
describe("rewards", () => {
  it("pays one award when a single check and check all race", async () => {
    await learner("racer");
    const [single, batch] = await Promise.all([
      check(db, "racer", uuid(), { decision: 1 }, 50, run),
      check(db, "racer", uuid(), all, 50, run),
    ]);
    expect([single.state, batch.state]).toEqual(["pass", "pass"]);
    expect([...single.awards, ...batch.awards].filter((a) => a.endsWith("/decision"))).toHaveLength(1);
    const [{ n }] = await db.tx((q) =>
      q<{ n: number }>("SELECT count(*)::int n FROM reward_events WHERE owner='racer'"),
    );
    expect(n).toBe(3);
    expect(await view("racer")).toMatchObject({ xp: 30, coins: 15, stage: "powered" });
  });
  it("credits only the unchecked task on the first batch and nothing on a repeat", async () => {
    await learner("steady");
    await check(db, "steady", uuid(), { decision: 1 }, 50, run);
    await check(db, "steady", uuid(), { tool: 1 }, 50, run);
    const first = await check(db, "steady", uuid(), all, 50, run);
    expect(first.awards).toEqual(["agent-loop/loop"]);
    expect((await check(db, "steady", uuid(), all, 50, run)).awards).toEqual([]);
    expect(await view("steady")).toMatchObject({ xp: 30, coins: 15, stage: "powered" });
  });
  it("rolls back progress when the award insert fails", async () => {
    await learner("fragile");
    const broken: DB = {
      close: db.close,
      tx: (fn) =>
        db.tx((q) =>
          fn(((sql: string, values?: unknown[]) => {
            if (sql.startsWith("INSERT INTO reward_events")) throw Error("forced");
            return q(sql, values);
          }) as Query),
        ),
    };
    await expect(check(broken, "fragile", uuid(), { decision: 1 }, 50, run)).rejects.toThrow("forced");
    expect(await view("fragile")).toMatchObject({ completed: [], xp: 0, revision: 0 });
    expect((await check(db, "fragile", uuid(), { decision: 1 }, 50, run)).awards).toHaveLength(1);
    expect(await view("fragile")).toMatchObject({
      completed: ["decision"],
      xp: 10,
      coins: 5,
      revision: 1,
    });
  });
});
describe("raid", () => {
  it("keeps chapter files on failure, clears once and pays 50 XP and 25 coins in total", async () => {
    await learner("raider");
    expect((await check(db, "raider", uuid(), all, 50, run)).state).toBe("pass");
    await db.tx((q) => save(q, "raider", { task: raid.id, revision: 0, source: raid.starter }));
    const failed = await check(db, "raider", uuid(), { raid: 1 }, 50, run);
    expect(failed.state).toBe("fail");
    const drafts = (await db.tx((q) => lab(q, "raider"))).drafts;
    for (const t of tasks) expect(drafts.find((d) => d.task === t.id)?.source).toBe(answers[t.id]);
    await db.tx((q) => save(q, "raider", { task: raid.id, revision: 1, source: answers.raid }));
    const cleared = await check(db, "raider", uuid(), { raid: 2 }, 50, run);
    expect(cleared).toMatchObject({ state: "pass", awards: ["agent-loop/raid"] });
    for (let i = 0; i < 2; i++)
      expect((await check(db, "raider", uuid(), { raid: 2 }, 50, run)).awards).toEqual([]);
    const won = await view("raider");
    expect(won).toMatchObject({ stage: "swimming", raid: "cleared", xp: 50, coins: 25 });
    const elsewhere = await view("raider");
    expect(elsewhere).toEqual(won);
  });
});
describe("test fixtures", () => {
  it("are unavailable outside local mode and rebuild each checkpoint", async () => {
    await expect(db.tx((q) => rebuild(q, "fixture", "won"))).rejects.toMatchObject({ status: 400 });
    process.env.KURMA_LOCAL = "1";
    try {
      await expect(db.tx((q) => rebuild(q, "fixture", "elsewhere"))).rejects.toMatchObject({
        status: 400,
      });
      for (const [checkpoint, stage, xp] of [
        ["won", "swimming", 50],
        ["new", "resting", 0],
        ["partial", "learning", 10],
        ["won", "swimming", 50],
      ] as const) {
        await db.tx((q) => rebuild(q, "fixture", checkpoint));
        expect(await view("fixture")).toMatchObject({ stage, xp });
      }
    } finally {
      delete process.env.KURMA_LOCAL;
    }
  });
});
describe("game bus", () => {
  it("delivers nested events in order, isolates errors and unsubscribes", () => {
    const failures: string[] = [];
    const bus = createBus((kind) => failures.push(kind));
    const stamp = { session: "a", generation: 1 };
    const order: string[] = [];
    const off = bus.on("scene.ready", () => {
      order.push("ready");
      bus.emit("cue.finished", { ...stamp, cueId: "x", outcome: "settled" });
      order.push("after emit");
    });
    bus.on("scene.ready", () => {
      throw Error("bad listener");
    });
    bus.on("cue.finished", (d) => order.push("finished " + d.cueId));
    bus.emit("scene.ready", stamp);
    expect(order).toEqual(["ready", "after emit", "finished x"]);
    expect(failures).toEqual(["scene.ready"]);
    expect(bus.listeners()).toBe(3);
    off();
    off();
    expect(bus.listeners()).toBe(2);
  });
});
