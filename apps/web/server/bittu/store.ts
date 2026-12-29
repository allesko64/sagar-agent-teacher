import type { ScoreReview, TopicId, Transcript } from "../../bittu/contract";
import type { Preference } from "../../bittu/languages";
import type { DB, Query } from "../db";
import { Problem } from "../service";
import { begin, respond } from "./engine";
import { generateReview } from "./review";
import { topics } from "./topics";
import type { Attempt, Evaluate } from "./types";
import type { parseStart } from "./validation";

type Row = { state: Attempt; topic: TopicId; round: number };
const stale = () =>
  new Problem(409, "This lesson changed or expired. Reopen it to load the latest turn.");
async function limit(q: Query, bucket: string, cap: number, seconds: number) {
  const rows = await q(
    `INSERT INTO bittu_usage (bucket,calls,expires_at)
    VALUES($1,1,now()+make_interval(secs=>$2))
    ON CONFLICT (bucket) DO UPDATE SET calls=bittu_usage.calls+1
    WHERE bittu_usage.calls < $3 RETURNING calls`,
    [bucket, seconds, cap],
  );
  if (!rows.length) throw new Problem(429, "Voice lesson limit reached. Try again later.");
}
export async function openAttempt(db: DB, owner: string, input: ReturnType<typeof parseStart>) {
  const { topic, round, context, retry } = input;
  const lesson = topics[topic].lessons[round];
  const a = begin(lesson, context);
  return db.tx(async (q) => {
    await q("DELETE FROM bittu_usage WHERE expires_at<=now()");
    await q(
      "DELETE FROM bittu_attempts WHERE expires_at<=now() AND (lease_until IS NULL OR lease_until<=now())",
    );
    await limit(q, `open:${owner}:${Math.floor(Date.now() / 60000)}`, 30, 120);
    const args = [owner, topic, round, a.view.id, JSON.stringify(a)];
    if (retry) {
      const rows = await q(
        `UPDATE bittu_attempts SET id=$4,state=$5,revision=0,expires_at=now()+interval '1 hour'
       WHERE owner=$1 AND topic=$2 AND round=$3 AND id=$6 AND state->'view'->>'status'='retry'
       RETURNING id`,
        [...args, retry],
      );
      if (!rows.length) throw stale();
    } else {
      await q(
        `INSERT INTO bittu_attempts(owner,topic,round,id,revision,state,expires_at)
       VALUES($1,$2,$3,$4,0,$5,now()+interval '1 hour') ON CONFLICT(owner,topic,round) DO NOTHING`,
        args,
      );
    }
    const [row] = await q<Row>(
      "SELECT state FROM bittu_attempts WHERE owner=$1 AND topic=$2 AND round=$3",
      [owner, topic, round],
    );
    return row.state.view;
  });
}

async function mediaLimit(q: Query, owner: string, kind: "listen" | "translate" | "review") {
  const day = Math.floor(Date.now() / 86400000);
  await limit(q, `${kind}:${owner}:${Math.floor(Date.now() / 60000)}`, 10, 120);
  await limit(q, `${kind}:${owner}:day:${day}`, 60, 86400);
  await limit(q, `${kind}:all:${day}`, Number(process.env.BITTU_DAILY_TURNS ?? 300), 86400);
}

export async function scoreReview(
  db: DB,
  owner: string,
  id: string,
  preference: Preference,
): Promise<ScoreReview> {
  const { row, language } = await db.tx(async (q) => {
    const [row] = await q<Row>(
      "SELECT state,topic,round FROM bittu_attempts WHERE owner=$1 AND id=$2 AND expires_at>now()",
      [owner, id],
    );
    const view = row?.state.view;
    if (!view?.score || (view.status !== "passed" && view.status !== "retry"))
      throw new Problem(404, "Score unavailable.");
    const language = preference === "auto" ? (view.messages.at(-1)?.language ?? "en-IN") : preference;
    if (row.state.review?.language !== language) await mediaLimit(q, owner, "review");
    return { row, language };
  });
  if (row.state.review?.language === language) return row.state.review;
  const review = await generateReview(topics[row.topic].lessons[row.round], row.state, language);
  // Cache only a complete review, within this attempt's existing lifetime. A
  // retry replaces the id and must never inherit the previous review.
  if (language === "en-IN" || review.notes.every((note) => note.local)) {
    await db.tx((q) =>
      q(
        `UPDATE bittu_attempts SET state=jsonb_set(state,'{review}',$3::jsonb)
       WHERE owner=$1 AND id=$2 AND expires_at>now()`,
        [owner, id, JSON.stringify(review)],
      ),
    );
  }
  return review;
}

// Audio submissions and playback already have their own budgets. Limit uncached
// translations on open/resume separately so a language switch never costs a turn.
export function reserveTranslation(db: DB, owner: string) {
  return db.tx((q) => mediaLimit(q, owner, "translate"));
}

// Playback is scoped to an existing Bittu line. Clients may never submit synthesis text.
export async function playbackLine(db: DB, owner: string, id: string, index: number) {
  return db.tx(async (q) => {
    const [row] = await q<Row>(
      "SELECT state FROM bittu_attempts WHERE owner=$1 AND id=$2 AND expires_at>now()",
      [owner, id],
    );
    const message = row?.state.view.messages[index];
    if (message?.role !== "bittu") throw new Problem(404, "Question unavailable.");
    await mediaLimit(q, owner, "listen");
    return message.text;
  });
}

export async function submit(
  db: DB,
  owner: string,
  id: string,
  revision: number,
  transcribe: () => Promise<Transcript>,
  evaluate: Evaluate,
) {
  const lease = crypto.randomUUID();
  const args = [owner, id, revision, lease];
  // Claim before using any paid service. Never hold a database transaction across a provider call.
  const row = await db.tx(async (q) => {
    const [row] = await q<Row>(
      `UPDATE bittu_attempts SET lease=$4,lease_until=now()+interval '75 seconds'
      WHERE owner=$1 AND id=$2 AND revision=$3 AND expires_at>now()
        AND (lease_until IS NULL OR lease_until<=now()) AND state->'view'->>'status' IN ('explain','debug')
      RETURNING topic,round,state`,
      args,
    );
    if (!row) throw stale();
    const day = Math.floor(Date.now() / 86400000);
    await limit(q, `turn:${owner}:${Math.floor(Date.now() / 60000)}`, 10, 120);
    await limit(q, `day:${owner}:${day}`, 60, 86400);
    await limit(q, `all:${day}`, Number(process.env.BITTU_DAILY_TURNS ?? 300), 86400);
    return row;
  });
  try {
    const lesson = topics[row.topic].lessons[row.round];
    const next = await respond(lesson, row.state, await transcribe(), evaluate);
    return await db.tx(async (q) => {
      const written = await q(
        `UPDATE bittu_attempts SET state=$5,revision=revision+1,lease=NULL,lease_until=NULL,
       expires_at=now()+interval '1 hour' WHERE owner=$1 AND id=$2 AND revision=$3 AND lease=$4
       AND lease_until>now() AND expires_at>now() RETURNING id`,
        [...args, JSON.stringify(next)],
      );
      if (!written.length) throw stale();
      if (next.view.status === "passed" && next.view.score) {
        await q(
          `INSERT INTO bittu_mastery(owner,topic,round,attempt,score)
         VALUES($1,$2,$3,$4,$5) ON CONFLICT(owner,topic,round) DO NOTHING`,
          [owner, row.topic, row.round, id, next.view.score.total],
        );
      }
      return next.view;
    });
  } catch (error) {
    await db.tx((q) =>
      q(
        "UPDATE bittu_attempts SET lease=NULL,lease_until=NULL WHERE owner=$1 AND id=$2 AND revision=$3 AND lease=$4",
        args,
      ),
    );
    throw error;
  }
}
