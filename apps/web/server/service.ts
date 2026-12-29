import { createHash } from "node:crypto";
import { exercises, raid, tasks, version } from "../lab/catalog";
import { awardKey, awards, locked, project } from "../lab/world";
import type { DB, Query } from "./db";
import { assess, type Runner } from "./grader";
export class Problem extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export type Draft = { task: string; source: string; revision: number };
export type Revisions = Record<string, number>;
type Check = { state: string; results: Record<string, string>; revisions: Revisions; awards: string[] };
const columns = "state,results,revisions,awards";
function validTask(id: string) {
  return exercises.some((t) => t.id === id);
}
export async function profile(q: Query, owner: string) {
  await q("INSERT INTO profiles(owner) VALUES($1) ON CONFLICT DO NOTHING", [owner]);
  await q("INSERT INTO enrollments VALUES($1,'kurma',$2) ON CONFLICT DO NOTHING", [owner, version]);
}
export async function world(q: Query, owner: string) {
  const progress = await q<{ objective: string }>(
    "SELECT objective FROM progress WHERE owner=$1 AND version=$2",
    [owner, version],
  );
  const [totals] = await q<{ xp: number; coins: number }>(
    "SELECT coalesce(sum(xp),0)::int xp,coalesce(sum(coins),0)::int coins FROM reward_events WHERE owner=$1",
    [owner],
  );
  const [p] = await q<{ world_revision: number }>("SELECT world_revision FROM profiles WHERE owner=$1", [
    owner,
  ]);
  return project(
    progress.map((r) => r.objective),
    totals,
    p?.world_revision ?? 0,
  );
}
export async function lab(q: Query, owner: string) {
  await profile(q, owner);
  const [p] = await q<{ active: string; locale: string; fullAccess: boolean }>(
    `SELECT active, locale, EXISTS (
       SELECT 1 FROM enrollments
       WHERE owner=$1 AND lab='sagar-full-access' AND version='1'
     ) AS "fullAccess"
     FROM profiles WHERE owner=$1`,
    [owner],
  );
  const drafts = await q<Draft>(
    "SELECT task,source,revision FROM drafts WHERE owner=$1 AND version=$2",
    [owner, version],
  );
  const w = await world(q, owner);
  return { ...p, owner, drafts, version, completed: w.completed, world: w };
}
async function gate(q: Query, owner: string, task: string) {
  if (task !== raid.id) return;
  const reason = locked(await world(q, owner), "raid");
  if (reason) throw new Problem(403, reason);
}
// Call inside the caller's transaction so progress, award and world revision commit together.
export async function credit(q: Query, owner: string, objective: string, first: string) {
  const [row] = await q(
    "INSERT INTO progress VALUES($1,$2,$3,$4,now()) ON CONFLICT DO NOTHING RETURNING objective",
    [owner, objective, version, first],
  );
  if (!row) return [];
  await q("UPDATE profiles SET world_revision=world_revision+1 WHERE owner=$1", [owner]);
  const prize = awards[objective];
  if (!prize) return [];
  const paid = await q<{ award: string }>(
    "INSERT INTO reward_events(owner,award,xp,coins) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING award",
    [owner, awardKey(objective), prize.xp, prize.coins],
  );
  return paid.map((r) => r.award);
}
export async function save(q: Query, owner: string, draft: Draft) {
  const { task, revision, source } = draft;
  if (!validTask(task) || typeof source !== "string" || !Number.isSafeInteger(revision) || revision < 0)
    throw new Problem(400, "Invalid draft");
  if (Buffer.byteLength(source) > 32768) throw new Problem(413, "Maximum file size is 32 KiB");
  await gate(q, owner, task);
  const p = [owner, task, version, source];
  const [saved] =
    revision === 0
      ? await q<Draft>(
          "INSERT INTO drafts(owner,task,version,source,revision) VALUES($1,$2,$3,$4,1) ON CONFLICT DO NOTHING RETURNING task,source,revision",
          p,
        )
      : await q<Draft>(
          "UPDATE drafts SET source=$4,revision=revision+1,saved_at=now() WHERE owner=$1 AND task=$2 AND version=$3 AND revision=$5 RETURNING task,source,revision",
          [...p, revision],
        );
  if (saved) return { saved };
  const [conflict] = await q<Draft>(
    "SELECT task,source,revision FROM drafts WHERE owner=$1 AND task=$2 AND version=$3",
    p.slice(0, 3),
  );
  return { conflict };
}
export async function preferences(q: Query, owner: string, task: string, locale: string) {
  if (!validTask(task) || !["en", "hi"].includes(locale)) throw new Problem(400, "Invalid preferences");
  await q("UPDATE profiles SET active=$2,locale=$3 WHERE owner=$1", [owner, task, locale]);
}
export async function reserve(q: Query, owner: string, id: string, units: number, limit: number) {
  await q("LOCK TABLE reservations IN SHARE ROW EXCLUSIVE MODE");
  const [r] = await q<{ used: number }>(
    "SELECT coalesce(sum(units),0)::int used FROM reservations WHERE expires_at>now()",
  );
  if (!Number.isSafeInteger(limit) || r.used + units > limit)
    throw new Problem(429, "Daily check limit reached");
  await q("INSERT INTO reservations VALUES($1,$2,$3,now()+interval '3 minutes',false)", [
    id,
    owner,
    units,
  ]);
}
export async function lookup(q: Query, owner: string, id: string) {
  await q(
    "UPDATE checks SET state='unavailable' WHERE owner=$1 AND id=$2 AND state='running' AND created_at<now()-interval '2 minutes'",
    [owner, id],
  );
  return (await q<Check>("SELECT " + columns + " FROM checks WHERE owner=$1 AND id=$2", [owner, id]))[0];
}
export async function check(
  db: DB,
  owner: string,
  id: string,
  revisions: Revisions,
  limit: number,
  runner?: Runner,
) {
  const keys = Object.keys(revisions);
  const batch = keys.length > 1;
  if (
    ![1, tasks.length].includes(keys.length) ||
    keys.some(
      (k) =>
        !validTask(k) ||
        (batch && !tasks.some((t) => t.id === k)) ||
        !Number.isSafeInteger(revisions[k]),
    )
  )
    throw new Problem(400, "Invalid task list");
  const prepared = await db.tx(async (q) => {
    await q("SELECT owner FROM profiles WHERE owner=$1 FOR UPDATE", [owner]);
    const prior = await lookup(q, owner, id);
    if (prior) {
      if (
        keys.length !== Object.keys(prior.revisions).length ||
        keys.some((k) => prior.revisions[k] !== revisions[k])
      )
        throw new Problem(409, "Request already used");
      return { prior };
    }
    await gate(q, owner, keys[0]);
    const rows = await q<Draft>(
      "SELECT task,source,revision FROM drafts WHERE owner=$1 AND version=$2",
      [owner, version],
    );
    const files = keys.map((k) => {
      const file = rows.find((r) => r.task === k);
      if (!file || file.revision !== revisions[k])
        throw new Problem(409, "Save the current version first");
      return file;
    });
    await reserve(q, owner, id, files.length, limit);
    await q("INSERT INTO checks(owner,id,version,revisions,state) VALUES($1,$2,$3,$4,'running')", [
      owner,
      id,
      version,
      JSON.stringify(revisions),
    ]);
    // Charge before dispatch so a dropped connection cannot free spent quota.
    await q("UPDATE reservations SET settled=true,expires_at=now()+interval '24 hours' WHERE id=$1", [
      id,
    ]);
    return { files };
  });
  if (prepared.prior) return prepared.prior;
  const results: Record<string, string> = {};
  for (const f of prepared.files) {
    try {
      results[f.task] = await assess(f.task, f.source, runner);
    } catch {
      results[f.task] = "unavailable";
    }
  }
  return db.tx(async (q) => {
    await q("SELECT owner FROM profiles WHERE owner=$1 FOR UPDATE", [owner]);
    const [current] = await q<Check>(
      "SELECT " + columns + " FROM checks WHERE owner=$1 AND id=$2 FOR UPDATE",
      [owner, id],
    );
    if (current.state !== "running") return current;
    const latest = await q<Draft>(
      "SELECT task,revision FROM drafts WHERE owner=$1 AND version=$2 FOR UPDATE",
      [owner, version],
    );
    const stale = keys.some((k) => latest.find((r) => r.task === k)?.revision !== revisions[k]);
    const state = stale
      ? "stale"
      : Object.values(results).includes("unavailable")
        ? "unavailable"
        : keys.every((k) => results[k] === "pass")
          ? "pass"
          : "fail";
    const paid: string[] = [];
    for (const f of prepared.files) {
      await q("INSERT INTO submissions VALUES($1,$2,$3,$4,$5,$6)", [
        owner,
        id,
        f.task,
        f.revision,
        createHash("sha256").update(f.source).digest("hex"),
        results[f.task],
      ]);
      if (!stale && results[f.task] === "pass") paid.push(...(await credit(q, owner, f.task, id)));
    }
    if (state === "pass" && batch) paid.push(...(await credit(q, owner, "workshop", id)));
    await q("UPDATE checks SET state=$3,results=$4,awards=$5 WHERE owner=$1 AND id=$2", [
      owner,
      id,
      state,
      JSON.stringify(results),
      JSON.stringify(paid),
    ]);
    return { state, results, revisions, awards: paid };
  });
}
