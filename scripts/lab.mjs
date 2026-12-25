import { createRequire } from "node:module";
import { spawn } from "node:child_process";
const require = createRequire(new URL("../apps/web/package.json", import.meta.url));
const child = spawn(
  process.execPath,
  [require.resolve("next/dist/bin/next"), "dev", "--webpack", "-H", "127.0.0.1"],
  { cwd: "apps/web", env: { ...process.env, KURMA_LOCAL: "1" }, stdio: "inherit" },
);
child.on("exit", (code) => {
  process.exitCode = code ?? 1;
});
