import { afterAll, beforeAll, expect, it } from "vitest";
import { aiRounds } from "../apps/web/lab/ai-tasks";
import { loopTasks, tasks, validate } from "../apps/web/lab/catalog";
import { run } from "../apps/web/runner/exercise";
import { passes } from "../apps/web/runner/local";
import { type DB, fixture, migration } from "../apps/web/server/db";
import { assess } from "../apps/web/server/grader";
import { check, lab, lookup, profile, reserve, save } from "../apps/web/server/service";
import { enabled, required } from "../apps/web/server/settings";
import { solutions } from "./ai-solutions";
import { answers } from "./answers";

let db: DB;
const owner = "first";
const uuid = () => crypto.randomUUID();
const revisions = { decision: 1, tool: 1, loop: 1 };
beforeAll(async () => {
  db = await fixture();
  await db.tx(async (q) => {
    await profile(q, owner);
    await profile(q, "second");
    for (const t of tasks) await save(q, owner, { task: t.id, revision: 0, source: answers[t.id] });
  });
});
afterAll(() => db.close());
it("grants full island access only to the enrolled profile without awarding a pass", async () => {
  await db.tx(async (q) => {
    const before = await lab(q, "showcase");
    expect(before.fullAccess).toBe(false);
    await q("INSERT INTO enrollments (owner,lab,version) VALUES ($1,'sagar-full-access','1')", [
      "showcase",
    ]);
    expect(await lab(q, "showcase")).toEqual({ ...before, fullAccess: true });
    expect((await lab(q, "second")).fullAccess).toBe(false);
  });
});
it("validates catalog shape and dependency order", () => {
  validate();
  for (const bad of [
    [...tasks, tasks[0]],
    [{ ...tasks[0], starter: "" }],
    [...tasks].reverse(),
    [{ ...tasks[0], requires: ["missing"] }],
  ]) {
    expect(() => validate(bad)).toThrow();
  }
});
it("requires opt in and fails closed without settings", () => {
  expect(() => required("KURMA_MISSING")).toThrow("KURMA_MISSING");
  expect(enabled("SANDBOX")).toBe(false);
});
it("ten deterministic runs and failed starters", async () => {
  for (const task of tasks) {
    for (let i = 0; i < 10; i++) expect(await assess(task.id, answers[task.id], run)).toBe("pass");
    expect(await assess(task.id, task.starter, run)).not.toBe("pass");
  }
});
it("unlocks teaching only for a complete passing run of the current solution", async () => {
  for (const task of [...tasks, ...loopTasks, ...aiRounds.flat()]) {
    const source = answers[task.id] ?? solutions[task.id];
    const inputs = task.examples.map((e) => e.input);
    const report = { task: task.id, source, run: await run({ id: task.id, source, inputs }) };
    expect(passes(task, source, report)).toBe(true);
    expect(passes(task, source + " ", report)).toBe(false);
    expect(passes(task, source, { ...report, run: report.run.slice(1) })).toBe(false);
    expect(passes(task, source, { ...report, task: "other" })).toBe(false);
    expect(passes(task, task.starter, { ...report, source: task.starter })).toBe(false);
    const starter = await run({ id: task.id, inputs, source: task.starter });
    expect(passes(task, source, { ...report, run: starter })).toBe(false);
  }
});
it("rejects syntax, loops, oversized output and fabricated grades", async () => {
  for (const [source, code] of [
    ["function solve(", "syntax"],
    ["function solve(){while(true){}}", "timeout"],
    ['function solve(){return "a".repeat(5000)}', "output"],
    ['function solve(){return "pass"}', "answer"],
  ]) {
    expect(await assess("decision", source, run)).toBe(code);
  }
  expect(await assess("decision", "", async () => [])).toBe("output");
});
it("preserves drafts across repeat migrations and enforces uniqueness", async () => {
  for (const s of (await migration()).split(";").filter((s) => s.trim())) await db.tx((q) => q(s));
  expect((await db.tx((q) => lab(q, owner))).drafts).toHaveLength(3);
  const add = () =>
    db.tx((q) => q("INSERT INTO reward_events(owner,award,xp,coins) VALUES('first','task',10,5)"));
  await add();
  await expect(add()).rejects.toThrow();
});
it("scopes saves and detects stale writes", async () => {
  const r = await db.tx((q) => save(q, owner, { task: "tool", source: "other", revision: 0 }));
  expect(r.conflict?.source).toBe(answers.tool);
  expect((await db.tx((q) => lab(q, "second"))).drafts).toHaveLength(0);
});
it("admits one concurrent reservation and releases expired capacity", async () => {
  const hold = () => db.tx((q) => reserve(q, owner, uuid(), 1, 1));
  const attempts = await Promise.allSettled([hold(), hold()]);
  expect(attempts.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  await db.tx((q) => q("UPDATE reservations SET expires_at=now()-interval '1 second'"));
  await hold();
});
it("deduplicates lost responses and isolates results", async () => {
  const id = uuid();
  const first = await check(db, owner, id, { decision: 1 }, 50, run);
  expect(first.state).toBe("pass");
  expect(
    (
      await check(db, owner, id, { decision: 1 }, 50, async () => {
        throw Error();
      })
    ).state,
  ).toBe("pass");
  expect(await db.tx((q) => lookup(q, "second", id))).toBeUndefined();
  await expect(check(db, owner, id, { tool: 1 }, 50, run)).rejects.toMatchObject({ status: 409 });
});
it("blocks partial, unavailable and stale batches, accepts a fresh snapshot", async () => {
  expect(
    (await check(db, owner, uuid(), revisions, 50, async (job) => (job.id === "loop" ? [] : run(job))))
      .state,
  ).toBe("fail");
  expect(
    (
      await check(db, owner, uuid(), { tool: 1 }, 50, async () => {
        throw Error();
      })
    ).state,
  ).toBe("unavailable");
  const stale = await check(db, owner, uuid(), revisions, 50, async (job) => {
    if (job.id === "loop")
      await db.tx((q) => save(q, owner, { task: "tool", revision: 1, source: answers.tool + " " }));
    return run(job);
  });
  expect(stale.state).toBe("stale");
  expect((await db.tx((q) => lab(q, owner))).completed).not.toContain("workshop");
  expect((await check(db, owner, uuid(), { ...revisions, tool: 2 }, 50, run)).state).toBe("pass");
  expect((await db.tx((q) => lab(q, owner))).completed).toContain("workshop");
});
