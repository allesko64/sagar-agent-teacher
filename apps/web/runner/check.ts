import { readFileSync } from "node:fs";
import { run } from "./exercise";

run(JSON.parse(readFileSync("job.json", "utf8"))).then((result) => {
  const out = JSON.stringify(result);
  process.stdout.write(Buffer.byteLength(out) <= 16384 ? out : "[]");
});
