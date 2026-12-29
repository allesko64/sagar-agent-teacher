import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { tasks } from "../apps/web/lab/catalog";
import { remember, takeResume } from "../apps/web/lab/resume";
import { Notebook } from "../apps/web/lab/session";
import { judge } from "../apps/web/runner/compare";
import { run } from "../apps/web/runner/exercise";
import { answers } from "./answers";

const storage = () => {
  const items = new Map<string, string>();
  return {
    getItem: (k: string) => items.get(k) ?? null,
    setItem: (k: string, v: string) => void items.set(k, v),
    removeItem: (k: string) => void items.delete(k),
  };
};
const guest = "kurma:agent-loop@1:guest:decision";
let drafts: object[] = [];
beforeEach(() => {
  drafts = [];
  vi.stubGlobal("localStorage", storage());
  vi.stubGlobal("sessionStorage", storage());
  vi.stubGlobal("fetch", async () => Response.json({ owner: "ana", drafts }));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
async function open() {
  const book = new Notebook(() => {});
  await book.load();
  return book;
}
it("resumes a check once and forgets it after thirty minutes", () => {
  remember({ lab: true, task: "tool", check: "check" });
  expect(takeResume()).toEqual({ lab: true, task: "tool", check: "check" });
  expect(takeResume()).toBeUndefined();
  vi.useFakeTimers();
  remember({ lab: true, task: "tool" });
  vi.advanceTimersByTime(31 * 60_000);
  expect(takeResume()).toBeUndefined();
});
it("brings a guest draft into an untouched account, even if loaded twice", async () => {
  localStorage.setItem(guest, JSON.stringify({ source: "guest" }));
  await open();
  const book = await open();
  expect(book.files.decision).toMatchObject({ source: "guest", dirty: true, revision: 0 });
  expect(book.imports).toEqual([]);
  expect(localStorage.getItem(guest)).toBeNull();
});
it("asks before replacing saved work and ignores a damaged guest draft", async () => {
  drafts = [{ task: "decision", revision: 2, source: "saved" }];
  localStorage.setItem(guest, JSON.stringify({ source: "guest" }));
  const book = await open();
  expect(book.files.decision.source).toBe("saved");
  expect(book.imports).toEqual(["decision"]);
  localStorage.setItem(guest, "{");
  expect((await open()).imports).toEqual([]);
});
it("judges each example separately", async () => {
  const [first] = tasks;
  const tags = async (source: string) => {
    const results = await run({ id: first.id, source, inputs: first.examples.map((e) => e.input) });
    return first.examples.map((e, i) => judge(first.id, e, results[i]));
  };
  expect(await tags(answers.decision)).toEqual(first.examples.map(() => "pass"));
  expect(await tags(first.starter)).toEqual([
    "answer",
    "answer",
    "pass",
    "pass",
    "pass",
    "pass",
    "pass",
    "answer",
  ]);
  expect(judge(first.id, first.examples[0], undefined)).toBe("output");
});
