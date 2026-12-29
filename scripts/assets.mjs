import { build } from "esbuild";
import { cpSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../apps/web/", import.meta.url)),
  out = root + "public/runtime/";
mkdirSync(out, { recursive: true });
cpSync(root + "node_modules/monaco-editor/min/vs", out + "vs", { recursive: true });
for (const web of [true, false])
  await build({
    entryPoints: [root + "runner/" + (web ? "worker" : "check") + ".ts"],
    platform: web ? "browser" : "node",
    outfile: out + (web ? "worker.js" : "check.cjs"),
    external: ["fs"],
    bundle: true,
    minify: true,
    target: "es2022",
  });
