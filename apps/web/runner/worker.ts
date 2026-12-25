import { getTask } from "../lab/catalog";
import { boot, run } from "./exercise";

boot().then(() => postMessage("ready"));
self.onmessage = async ({ data: { id, source } }) => {
  const task = getTask(id);
  try {
    const result = await run({ id, source, inputs: task.examples.map((e) => e.input) });
    postMessage(JSON.stringify(result).length <= 16384 ? result : []);
  } catch {
    postMessage([]);
  }
};
