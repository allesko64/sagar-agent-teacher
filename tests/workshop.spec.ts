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
  await expect(page.locator(".monaco-diff-editor").first()).toBeVisible();
  await click(page, "Edit");
  await expect(editor).toContainText("solve");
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
  await click(page, "Plain text");
  await expect(page.getByLabel("Plain code")).toHaveValue(answers.decision);
  await click(page, "Back to Sagar");
  await click(page, "Account");
  await click(page, "Sign out");
  await click(page, "Sign in");
  await click(page, "Test profile two");
  await expect(page.getByRole("button", { name: "Account" })).toBeVisible();
  await expect(page.locator(".plot.launch")).toHaveAccessibleName(/Choose a building/);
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
  await click(page, "Back to Sagar");
  await page.getByRole("link", { name: "Chapters" }).click();
  await expect(page.locator(".volume[aria-current]")).toHaveAccessibleName(
    /Chapter 2, Conditionals and Loops/,
  );
  await expect(page.getByRole("button", { name: "Continue learning" })).toBeVisible();
  await click(page, "Previous chapter");
  await expect(page.getByRole("button", { name: "Start chapter" })).toBeVisible();
  await page.goto("/play?chapter=9");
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
  await expect(page.locator(".plot.moving")).toHaveCount(9);
  await click(page, "Move to center plot");
  await page.reload();
  await expect(page.locator(".launch")).toHaveCSS("left", /px$/);
  await expect(page.locator(".launch")).toHaveAttribute("style", /48.69/);
  await expect(page.locator(".hud")).toHaveText("0 XP0 coins");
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
});
