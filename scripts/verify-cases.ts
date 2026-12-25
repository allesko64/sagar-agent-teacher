import { readFileSync } from "node:fs";
import { exercises } from "../apps/web/lab/catalog";
import { grade } from "../apps/web/runner/compare";
import { run } from "../apps/web/runner/exercise";
import { answers } from "../tests/answers";

async function verify() {
  const cases = JSON.parse(
    process.env.PRIVATE_CASES_JSON ?? readFileSync(".local/private-cases.json", "utf8"),
  );
  for (const { id, starter } of exercises) {
    const examples = cases[id];
    if (!Array.isArray(examples) || !examples.length) throw Error("Missing cases");
    const inputs = examples.map((e) => e.input);
    for (const source of [answers[id], starter]) {
      const result = grade(id, examples, await run({ id, inputs, source }));
      if ((result === "pass") !== (source === answers[id])) throw Error("Invalid cases");
    }
    console.log(id, "private cases verified");
  }
}
verify().catch(() => {
  console.error("Private fixture check failed. Check the server-only JSON.");
  process.exitCode = 1;
});
