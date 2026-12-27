import { mkdir, readFile } from "node:fs/promises";
import { Pool } from "pg";
import { localMode, required } from "./settings";
export type Query = <T extends object = Record<string, unknown>>(
  sql: string,
  values?: unknown[],
) => Promise<T[]>;
export interface DB {
  tx: <T>(fn: (query: Query) => Promise<T>) => Promise<T>;
  close: () => Promise<void>;
}
export async function migration() {
  const dir = process.cwd().replaceAll("\\", "/").endsWith("/apps/web")
    ? "server/migrations/"
    : "apps/web/server/migrations/";
  const files = await Promise.all(
    ["001.sql", "002.sql", "003.sql"].map((f) => readFile(dir + f, "utf8")),
  );
  return files.join("\n");
}
export async function fixture(dir?: string): Promise<DB> {
  const { PGlite } = await import("@electric-sql/pglite");
  if (dir) await mkdir(dir, { recursive: true });
  const db = new PGlite(dir);
  await db.exec(await migration());
  return {
    tx: (fn) =>
      db.transaction(async (t) =>
        fn(async <T extends object>(s: string, p?: unknown[]) => (await t.query<T>(s, p)).rows),
      ),
    close: () => db.close(),
  };
}
export function postgres(connectionString: string): DB {
  const pool = new Pool({ connectionString, max: 4, connectionTimeoutMillis: 5000 });
  return {
    async tx(fn) {
      const c = await pool.connect();
      try {
        await c.query("BEGIN");
        const result = await fn(async (s, p) => (await c.query(s, p)).rows);
        await c.query("COMMIT");
        return result;
      } catch (error) {
        await c.query("ROLLBACK");
        throw error;
      } finally {
        c.release();
      }
    },
    close: () => pool.end(),
  };
}
const shared = globalThis as typeof globalThis & { kurmaDb?: Promise<DB> };
export function database() {
  shared.kurmaDb ??= localMode()
    ? fixture(process.env.KURMA_TEST_DB === "1" ? undefined : ".local/db")
    : Promise.resolve(postgres(required("DATABASE_URL")));
  return shared.kurmaDb;
}
