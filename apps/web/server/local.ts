import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import type { Runner } from "./grader";
import { localMode } from "./settings";
export const localRunner: Runner = async (job) => {
  if (!localMode()) throw Error("Test runner disabled");
  const cwd = await mkdtemp(join(tmpdir(), "kurma-"));
  try {
    await writeFile(join(cwd, "job.json"), JSON.stringify(job));
    const { stdout } = await promisify(execFile)(
      process.execPath,
      [resolve("public/runtime/check.cjs")],
      { cwd, windowsHide: true, env: { NODE_ENV: "test" }, timeout: 4500, maxBuffer: 16384 },
    );
    return JSON.parse(stdout);
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
};
