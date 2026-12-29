import type { Task } from "../lab/catalog";
import { grade } from "./compare";
import type { Outcome } from "./exercise";

export type Report = { task: string; source: string; run: Outcome[] };

export function passes(task: Task, source: string, report?: Report) {
  return (
    !!report &&
    report.task === task.id &&
    report.source === source &&
    !!source.trim() &&
    source !== task.starter &&
    task.examples.length > 0 &&
    grade(task.id, task.examples, report.run) === "pass"
  );
}

export async function checkCode(task: Task, source: string, signal: AbortSignal): Promise<Report> {
  return { task: task.id, source, run: await practice(task.id, source, signal) };
}

export function practice(id: string, source: string, signal: AbortSignal): Promise<Outcome[]> {
  return new Promise((resolve, reject) => {
    if (signal.aborted || new TextEncoder().encode(source).length > 32768)
      return reject(Error("Run cancelled or file too large."));
    const worker = new Worker("/runtime/worker.js");
    let done = false,
      started = false;
    const stop = () => finish("Run stopped.");
    const finish = (reason?: string, data?: Outcome[]) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      signal.removeEventListener("abort", stop);
      worker.onmessage = null;
      worker.onerror = null;
      worker.terminate();
      if (reason) reject(Error(reason));
      else resolve(data ?? []);
    };
    let timer = setTimeout(() => finish("Local runner unavailable."), 5000);
    let deadline = 0;
    signal.addEventListener("abort", stop);
    worker.onerror = () => finish("Local run unavailable. Your code is safe.");
    worker.onmessage = ({ data }) => {
      if (data === "ready" && !started) {
        started = true;
        clearTimeout(timer);
        deadline = performance.now() + 2000;
        timer = setTimeout(
          () => finish("Run stopped after 2 seconds. Look for a loop that never ends."),
          2000,
        );
        worker.postMessage({ id, source });
        return;
      }
      if (
        !started ||
        performance.now() > deadline ||
        !Array.isArray(data) ||
        JSON.stringify(data).length > 16384
      )
        return finish("Run exceeded limits.");
      finish(undefined, data);
    };
  });
}
