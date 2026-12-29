import { expect, type Page, test } from "@playwright/test";
import { answers } from "./answers";

test.use({ reducedMotion: "reduce" });
const click = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();
async function enter(p: Page) {
  await p.locator(".launch").click();
  await click(p, "Choose Palace");
  await expect(p.getByRole("button", { name: "Back to Sagar" })).toBeVisible();
}
test("Monaco files, keyboard undo, diff, reset and worker termination", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/play");
  await enter(page);
  const editor = page.locator(".monaco-editor .view-lines").first();
  await expect(editor).toContainText("solve");
  await editor.click();
  await page.keyboard.press("Control+a");
  await page.keyboard.insertText("function solve(){while(true){}}");
  await click(page, "▷ Run examples");
  await expect(
    page
      .locator("pre[role=status],.results")
      .filter({ hasText: /limit|stopped|time/i })
      .first(),
  ).toBeVisible();
  const old = await editor.textContent();
  await editor.click();
  await page.keyboard.press("Control+z");
  await expect.poll(() => editor.textContent()).not.toBe(old);
  await page.keyboard.press("Control+y");
  await expect(editor).toContainText("while");
  await click(page, "Diff");
  const diff = page.locator(".monaco-diff-editor .editor.modified");
  await expect(diff.locator(".line-delete:visible")).toBeVisible();
  await expect(diff.locator(".insert-sign:visible")).toBeVisible();
  await diff.locator(".view-lines:not(.line-delete) .view-line").getByText("while").click();
  await page.keyboard.press("Control+End");
  await page.keyboard.insertText("\n// live edit");
  await expect(diff.locator(".insert-sign:visible")).toHaveCount(2);
  await click(page, "Edit");
  await expect(editor).toContainText("live edit");
  await click(page, "Plain text");
  await expect(page.getByLabel("Plain code")).toHaveValue(/live edit/);
  await click(page, "Monaco");
  page.once("dialog", (dialog) => dialog.dismiss());
  await click(page, "Reset");
  await expect(editor).toContainText("while");
  page.once("dialog", (dialog) => dialog.accept());
  await click(page, "Reset");
  await expect(editor).not.toContainText("while");
  await expect(editor).toContainText("solve");
  await click(page, "▷ Run examples");
  await expect(page.locator(".results")).toContainText("Different value");
  expect(errors).toEqual([]);
});

test("AI practice runs examples in the worker, keeps guest drafts and isolates progress by account", async ({
  page,
}) => {
  await page.goto("/play");
  await enter(page);
  await click(page, "Your task");
  await click(page, "Plain text");
  await page.getByLabel("Plain code").fill(answers.decision);
  await click(page, "▷ Run examples");
  await expect(page.locator(".results")).toContainText("Matches");
  await click(page, "Back to Sagar");
  await click(page, "Sign in");
  await click(page, "Test profile one");
  await expect(page.getByRole("button", { name: "Account" })).toBeVisible();
  await page.locator(".launch").click();
  await expect(page.getByRole("dialog", { name: "Teach Bittu" })).toBeVisible();
  await click(page, "Plain text");
  await expect(page.getByLabel("Plain code")).toHaveValue(answers.decision);
  await expect(page.getByLabel("Plain code")).toHaveJSProperty("readOnly", true);
  await click(page, "Coding lab");
  await click(page, "Back to Sagar");
  await click(page, "Account");
  await click(page, "Sign out");
  await click(page, "Sign in");
  await click(page, "Test profile two");
  await expect(page.getByRole("button", { name: "Account" })).toBeVisible();
  await expect(page.locator(".plot.launch")).toHaveAccessibleName(/Choose a building/);
});
test("failing or editing code locks teaching from the lab and the ocean", async ({ page }) => {
  await page.goto("/play?chapter=2");
  await enter(page);
  const teach = page.getByRole("button", { name: "Teach Bittu", exact: true });
  await expect(teach).toBeDisabled();
  await click(page, "▷ Run examples");
  await expect(page.locator(".results")).toContainText("Different value");
  await expect(teach).toBeDisabled();
  await click(page, "Plain text");
  const editor = page.getByLabel("Plain code");
  await editor.fill(answers.shells);
  await click(page, "▷ Run examples");
  await expect(teach).toBeEnabled();
  await editor.fill("// no solution");
  await expect(teach).toBeDisabled();
  await expect(page.locator(".results")).toHaveAttribute("data-stale", "true");
  await click(page, "Back to Sagar");
  await click(page, "Visit Bittu");
  await click(page, "Teach Bittu");
  const map = page.getByRole("dialog", { name: "Conditionals and Loops" });
  await expect(map.locator('[data-progress="done"]')).toHaveCount(0);
  await expect(map.locator('[data-progress="next"]')).toContainText("Code");
  await click(page, "Open coding lab");
  await expect(teach).toBeDisabled();
});
test("chapter two starts in a separate editor, keeps drafts and returns to the same book", async ({
  page,
}) => {
  await page.goto("/");
  await click(page, "Next chapter");
  await click(page, "Start chapter");
  await expect(page).toHaveURL(/play\?chapter=2$/);
  await enter(page);
  await expect(page.getByRole("heading", { name: "Conditionals and Loops" })).toBeVisible();
  await click(page, "Plain text");
  await page.getByLabel("Plain code").fill("let i = 0");
  await click(page, "Hide lesson");
  await expect(page.locator(".reader")).toBeHidden();
  await click(page, "Show lesson");
  await click(page, "Large text");
  await expect(page.locator(".bench")).toHaveAttribute("data-large", "true");
  await click(page, "Back to Sagar");
  await page.reload();
  await page.locator(".plot.launch").click();
  await click(page, "Plain text");
  await expect(page.getByLabel("Plain code")).toHaveValue("let i = 0");
  await page.getByLabel("Plain code").fill("let i = 1");
  await click(page, "Diff");
  await expect(page.locator(".monaco-diff-editor .modified .line-delete:visible")).toContainText(
    "let i = 0",
  );
  await expect(page.locator(".monaco-diff-editor .insert-sign:visible")).toBeVisible();
  await click(page, "Back to Sagar");
  await page.getByRole("link", { name: "Chapters" }).click();
  await expect(page.locator(".volume[aria-current]")).toHaveAccessibleName(
    /Chapter 2, Conditionals and Loops/,
  );
  await expect(page.getByRole("button", { name: "Continue learning" })).toBeVisible();
  await click(page, "Previous chapter");
  await expect(page.getByRole("button", { name: "Start chapter" })).toBeVisible();
  await page.goto("/play?chapter=11");
  await expect(page).toHaveURL("/");
});
test("a design moves to any vacant plot, persists after reload and never awards a stage", async ({
  page,
}) => {
  await page.goto("/play");
  await enter(page);
  await click(page, "Back to Sagar");
  await click(page, "Settings");
  await click(page, "Move building");
  await expect(page.locator(".plot.moving")).toHaveCount(10);
  await click(page, "Move to center plot");
  await page.reload();
  await expect(page.locator(".launch")).toHaveCSS("left", /px$/);
  await expect(page.locator(".launch")).toHaveAttribute("style", /48.69/);
  await expect(page.locator(".hud")).toHaveText("0 XP0 coins");
});
test("readiness checks the local schema independently of live Sarvam access", async ({
  request,
  baseURL,
}) => {
  const ready = await request.get("/api/ready");
  expect(ready.status()).toBe(200);
  expect(ready.headers()["cache-control"]).toContain("no-store");
  expect(await ready.json()).toEqual({ ready: true, voiceConfigured: false });
  const lesson = await request.post("/api/bittu", {
    headers: { origin: String(baseURL), "x-bittu": "1" },
    data: { topic: "loops", round: 0, context: [], retry: null },
  });
  expect(lesson.status()).toBe(503);
});

test("private routes reject signed-out and cross-origin writes", async ({ page }) => {
  await page.goto("/play");
  const res = await page.evaluate(async () =>
    fetch("/api/lab", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "load", version: "agent-loop@1" }),
    }).then((r) => r.status),
  );
  expect(res).toBe(401);
  const bad = await page.request.post("/api/lab", {
    headers: { origin: "https://example.com" },
    data: { action: "load", version: "agent-loop@1" },
  });
  expect(bad.status()).toBe(403);
  const origin = new URL(page.url()).origin;
  const wrongProtocol = await page.request.post("/api/lab", {
    headers: { origin: origin.replace("http:", "https:") },
    data: { action: "load", version: "agent-loop@1" },
  });
  expect(wrongProtocol.status()).toBe(403);
  const oversized = await page.request.post("/api/lab", {
    headers: { origin },
    data: { text: "x".repeat(210000) },
  });
  expect(oversized.status()).toBe(413);
});

test("an old teaching save without a solution reopens only the unfinished exercise", async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      "sagar:construction:v1:guest",
      JSON.stringify({ books: [null, { design: 0, step: 3 }] }),
    );
  });
  await page.goto("/play?chapter=2");
  await expect(page.locator(".launch")).toHaveAccessibleName(/Open coding lab.*1\/3/);
  await click(page, "Settings");
  await click(page, "Chapter map");
  await expect(page.locator(".stage-road [data-progress=done]")).toHaveCount(2);
  await expect(page.locator(".stage-road [data-progress=next]")).toContainText("Code");
  await page.getByRole("dialog").getByRole("button", { name: "Open coding lab" }).click();
  await expect(page.getByRole("heading", { name: /Round 2 · Count down/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Teach Bittu" })).toBeDisabled();
});
