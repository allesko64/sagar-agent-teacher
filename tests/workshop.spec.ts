import { expect, type Page, test } from "@playwright/test";
import { framing, landmarks, plots } from "../apps/web/features/game/assets.config";
import { answers } from "./answers";

const click = (p: Page, name: string) => p.getByRole("button", { name, exact: true }).click();
async function enter(p: Page) {
  await p.locator(".launch").click();
  await p
    .getByRole("dialog")
    .getByRole("button", { name: /^(Start|Resume) Lab/ })
    .click();
  await expect(p.getByRole("button", { name: "Back to Sagar" })).toBeVisible();
}
async function login(p: Page, id = "one") {
  await click(p, "Sign in");
  await click(p, "Test profile " + id);
  await expect(p.getByRole("button", { name: "Account" })).toBeVisible();
}
test("guest practice, import, signed checks and account isolation", async ({ page, browser }) => {
  page.on("pageerror", (e) => console.log(e.message));
  await page.goto("/");
  await enter(page);
  await expect(page.locator(".monaco-editor").first()).toBeVisible();
  await click(page, "▷ Run examples");
  await expect(page.locator("pre[role=status]")).toContainText("return value");
  await click(page, "Plain text");
  await page.locator("textarea").fill(answers.decision);
  await click(page, "▷ Run examples");
  await expect(page.locator("pre[role=status]")).toContainText("Examples passed");
  let lost = false;
  await page.route("**/api/lab", async (route) => {
    if (!lost && route.request().postDataJSON().action === "check") {
      lost = true;
      await route.fetch();
      await route.abort();
    } else await route.continue();
  });
  // Signing in from a check returns to the lab with the draft and runs that check.
  await click(page, "Check task →");
  await expect(page.locator(".popover")).toContainText("Your code comes with you");
  await click(page, "Test profile one");
  await expect(page.getByRole("button", { name: "Back to Sagar" })).toBeVisible();
  await click(page, "Recover result");
  await expect(page.locator("pre[role=status]")).toContainText("Passed");
  await click(page, "Plain text");
  await click(page, "Your tasks");
  for (const [title, id] of [
    ["Call the sensor", "tool"],
    ["Stop the loop", "loop"],
  ]) {
    await page.getByText(title, { exact: false }).first().click();
    await page.locator("textarea").fill(answers[id]);
  }
  await click(page, "Check all tasks");
  await expect(page.locator(".toast")).toContainText("Workshop powered");
  await enter(page);
  const other = await browser.newPage();
  await other.goto("/");
  await login(other);
  await enter(other);
  await click(other, "Plain text");
  await expect(other.locator("textarea")).toHaveValue(answers.loop);
  await page.context().setOffline(true);
  await page.locator("textarea").fill(answers.loop + "// offline");
  await expect(page.getByText("Pending", { exact: true })).toBeVisible();
  await page.context().setOffline(false);
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await other.locator("textarea").fill("other draft");
  await expect(other.getByText("Keep cloud")).toBeVisible();
  await click(other, "Keep cloud");
  await expect(other.locator("textarea")).toHaveValue(answers.loop + "// offline");
  await other.close();
  await click(page, "Account");
  await click(page, "Sign out");
  await login(page, "two");
  await enter(page);
  await click(page, "Plain text");
  await expect(page.locator("textarea")).not.toHaveValue(answers.decision);
});
test("Monaco files, keyboard undo, diff, reset and worker termination", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await enter(page);
  const editor = page.locator(".monaco-editor .view-lines").first();
  await expect(editor).toContainText("solve");
  await editor.click();
  await page.keyboard.press("Control+a");
  await page.keyboard.insertText("function solve(){while(true){}}");
  await click(page, "▷ Run examples");
  await expect(page.locator("pre[role=status]")).toContainText(/limit|stopped/i);
  await click(page, "Your tasks");
  await page.getByRole("button", { name: /Call the sensor/ }).click();
  await expect(editor).toContainText("sensor");
  await page.getByRole("button", { name: /Read the reply/ }).click();
  await expect(editor).toContainText("while");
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
  await expect(page.locator("pre[role=status]")).toContainText("return value");
  expect(errors).toEqual([]);
});
test("world power-up, raid, replay and rehydration with one scene", async ({ page, context }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const status = page.locator("pre[role=status]");
  const hud = page.locator(".hud");
  await page.goto("/");
  await expect(page.locator(".world canvas")).toHaveCount(1);
  await click(page, "Raid · locked");
  await expect(page.getByRole("dialog")).toContainText("power the Workshop");
  await click(page, "Close");
  await login(page, "two");
  await click(page, "Account");
  page.once("dialog", (dialog) => dialog.accept());
  await click(page, "Reset to new");
  await expect(hud).toHaveText("0 XP0 coins");
  await enter(page);
  await click(page, "Plain text");
  await click(page, "Your tasks");
  for (const [title, id] of [
    ["Read the reply", "decision"],
    ["Call the sensor", "tool"],
    ["Stop the loop", "loop"],
  ]) {
    await page.getByRole("button", { name: new RegExp(title) }).click();
    await page.locator("textarea").fill(answers[id]);
  }
  await click(page, "Check all tasks");
  await expect(page.locator(".toast")).toContainText("Workshop powered!");
  await expect(page.locator(".coin.flying").first()).toBeAttached();
  await expect(page.locator(".coin.flying")).toHaveCount(0);
  await expect(hud).toHaveText("30 XP15 coins");
  for (const label of ["Memory Tree", "Heart Core", "Shield Dome"])
    await expect(page.getByRole("button", { name: label + " · built" })).toBeVisible();
  // Keep the floating target still here. The ocean test covers animated crossings.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await click(page, "Visit Bittu");
  await click(page, "Teach Bittu");
  await expect(page.getByRole("dialog")).toContainText("When should I stop?");
  await expect(page.getByRole("button", { name: "Start recording" })).toBeVisible();
  await click(page, "Back to ocean");
  await click(page, "Return to Sagar");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(hud).toHaveText("30 XP15 coins");
  await click(page, "Raid · ready");
  await click(page, "Enter raid");
  await expect(page.locator(".tools strong")).toHaveText("raid.js");
  await click(page, "Check task →");
  await expect(status).toContainText("order of calls");
  await expect(hud).toHaveText("30 XP15 coins");
  await page.locator("textarea").fill(answers.raid);
  await click(page, "Check task →");
  await expect(page.locator(".toast")).toContainText("Raid cleared!");
  await expect(hud).toHaveText("50 XP25 coins");
  await expect(page.locator(".toast")).toContainText("Sagar is awake and swimming");
  const card = page.getByRole("dialog", { name: "Sagar is awake" });
  await expect(card).toContainText("50 XP · 25 coins");
  await expect(card.getByAltText("Your island with Sagar awake")).toBeVisible();
  const download = page.waitForEvent("download");
  await card.getByRole("link", { name: "Save image" }).click();
  expect((await download).suggestedFilename()).toBe("sagar-win.png");
  // Voice practice does not award a starfish until answers can be assessed.
  await expect(card.getByRole("button", { name: "Meet Bittu next" })).toBeVisible();
  await card.getByRole("button", { name: "Close" }).click();
  await expect(card).toHaveCount(0);
  await click(page, "Raid · cleared");
  await click(page, "View win card");
  await expect(card).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(card).toHaveCount(0);
  await click(page, "Raid · cleared");
  await click(page, "Enter raid");
  await click(page, "Check task →");
  await expect(status).toContainText("Still passing. Workshop powered.");
  await expect(hud).toHaveText("50 XP25 coins");
  for (let i = 0; i < 10; i++) {
    await click(page, "Back to Sagar");
    await click(page, "Workshop · powered");
    await page.getByRole("dialog").getByRole("button", { name: "Resume Lab" }).click();
    await click(page, "Your tasks");
    await page.getByRole("button", { name: /Raid · repair/ }).click();
  }
  await expect(page.locator(".world canvas")).toHaveCount(1);
  const other = await context.newPage();
  await other.goto("/");
  await expect(other.locator(".hud")).toHaveText("50 XP25 coins");
  await expect(other.getByRole("button", { name: "Raid · cleared" })).toBeVisible();
  await other.emulateMedia({ reducedMotion: "reduce" });
  await click(other, "Visit Bittu");
  await click(other, "Teach Bittu");
  await expect(other.getByRole("dialog")).toContainText("When should I stop?");
  await click(other, "Back to ocean");
  await expect(other.locator(".world canvas")).toHaveCount(1);
  await other.close();
  expect(errors).toEqual([]);
});
test("Bittu's ocean is open to guests, with one canvas and voice practice", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await click(page, "Visit Bittu");
  await expect(page.locator(".crossing")).toHaveCSS("animation-duration", "3.6s");
  await expect(page.locator(".bolt-wave")).toHaveCount(4);
  await expect(page.locator(".thunderbolt")).toHaveCount(7);
  await click(page, "Pet Bittu");
  await page.mouse.move(215, 230);
  await page.mouse.click(180, 240);
  for (const i of [1, 2, 3]) await click(page, "Tickle starfish " + i);
  await click(page, "Teach Bittu");
  await expect(page.getByRole("dialog")).toContainText("What’s a loop?");
  await expect(page.getByRole("dialog").getByRole("textbox")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await click(page, "Return to Sagar");
  await expect(page.locator(".crossing")).toHaveCSS("animation-duration", "2.4s");
  await expect(page.locator(".thunderbolt")).toHaveCount(7);
  await expect(page.locator(".crossing")).toHaveCount(0);
  await expect(page.locator(".plot")).toHaveCount(1);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await click(page, "Mute sound");
  await click(page, "Visit Bittu");
  await expect(page.locator(".crossing")).toHaveCount(0);
  await click(page, "Teach Bittu");
  await click(page, "Open Workshop");
  await expect(page.getByRole("button", { name: "Back to Sagar" })).toBeVisible();
  await click(page, "Back to Sagar");
  await expect(page.locator(".launch")).toBeVisible();
  await expect(page.locator(".world canvas")).toHaveCount(1);
  expect(errors).toEqual([]);
});
test("private routes reject signed-out and cross-origin writes", async ({ page }) => {
  await page.goto("/");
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
test("painted map opens a lesson, preserves edits and responds to keyboard and touch sizes", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".world")).toHaveAttribute("data-ready", "true");
  await expect(page.locator(".bench")).toHaveCount(0);
  const sky = page.locator(".sky");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(sky).toHaveCSS("animation-name", "sky-drift");
  await expect(sky).toHaveCSS("animation-iteration-count", "infinite");
  const start = await sky.evaluate((el) => el.getBoundingClientRect().left);
  await expect.poll(() => sky.evaluate((el) => el.getBoundingClientRect().left)).toBeLessThan(start);
  const size = page.viewportSize();
  if (!size) throw Error("Viewport unavailable");
  const { x, y, span } = framing(size.width, size.height);
  await page.mouse.click(x + ((plots[0].x - 768) * span) / 1536, y + ((plots[0].y - 512) * span) / 1536);
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Read the reply");
  await dialog.getByRole("button", { name: "Start Lab" }).click();
  await expect(sky).toHaveCSS("animation-play-state", "paused");
  await click(page, "Plain text");
  await page.locator("textarea").fill("// unsaved work");
  await page.keyboard.press("Escape");
  await expect(page.locator(".launch")).toBeFocused();
  await expect(sky).toHaveCSS("animation-play-state", "running");
  await page.keyboard.press("Enter");
  await click(page, "Start Lab");
  await expect(page.locator("textarea")).toHaveValue("// unsaved work");
  await click(page, "Back to Sagar");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(sky).toHaveCSS("animation-name", "none");
  await click(page, "Memory Tree · locked");
  await expect(dialog).toContainText("Read the reply");
  await page.keyboard.press("Escape");
  await click(page, "Mute sound");
  await page.reload();
  await expect(page.getByRole("button", { name: "Enable sound" })).toBeVisible();
  await expect(page.locator(".world canvas")).toHaveCount(1);
  await enter(page);
  await click(page, "Plain text");
  await expect(page.locator("textarea")).toHaveValue("// unsaved work");
});

test("full-screen reading, focused coding and compact progress", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 800 });
  await page.goto("/");
  await enter(page);
  await expect(page.locator(".hud")).toBeHidden();
  await expect(page.locator(".bench")).toHaveCSS("width", "1440px");
  await expect(page.locator(".bench")).toHaveCSS("height", "800px");
  const reader = page.locator(".reader");
  await expect(reader).toHaveCSS("width", "576px");
  await expect(page.locator(".console")).toBeHidden();
  await click(page, "Progress");
  await expect(page.locator(".lab-progress")).toContainText("0 XP · 0 coins");
  await page.keyboard.press("Escape");
  await expect(page.locator(".lab-progress")).toBeHidden();
  await click(page, "Large text");
  await expect(reader.locator("p").first()).toHaveCSS("font-size", "21px");
  await click(page, "Hide chapter");
  await expect(reader).toBeHidden();
  await expect(page.locator(".workspace")).toHaveCSS("width", "1440px");
  await click(page, "Show chapter");
  await click(page, "Open 02-tool.js");
  await expect(page.locator(".tools strong")).toHaveText("02-tool.js");
  await page.setViewportSize({ width: 390, height: 844 });
  await click(page, "Read");
  await expect(reader).toBeVisible();
  await expect(page.locator(".workspace")).toBeHidden();
  await click(page, "Your tasks");
  await page.getByRole("button", { name: /Read the reply/ }).click();
  await expect(page.locator(".tools strong")).toHaveText("01-decision.js");
  await expect(page.locator(".workspace")).toBeVisible();
});
test("an empty meadow becomes a movable camp and keeps its layout", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".world")).toHaveAttribute("data-ready", "true");
  const beacon = page.locator(".launch");
  await expect(beacon).toHaveAccessibleName("Build Workshop · 0/3");
  await expect(page.locator(".plot")).toHaveCount(1);
  await expect(page.locator(".plot.locked")).toHaveCount(0);
  await beacon.hover();
  await expect(beacon.locator(".plot-tip")).toBeVisible();
  await beacon.click();
  await click(page, "Move building");
  await expect(page.locator(".plot.moving")).toHaveCount(8);
  await expect(page.locator(".vacant")).toHaveCount(4);
  await click(page, "Move to Memory Tree");
  await expect(page.locator(".plot.locked")).toHaveCount(3);
  await expect(beacon).toHaveAccessibleName("Workshop · 0/3");
  await page.reload();
  await expect(page.locator(".world")).toHaveAttribute("data-ready", "true");
  await expect(beacon).toHaveAccessibleName("Workshop · 0/3");
  const tentCenter = plots[1].y - landmarks[0].size * 0.23;
  expect(await beacon.evaluate((el) => parseFloat(el.style.top))).toBeCloseTo(tentCenter / 10.24);
  await beacon.click();
  await click(page, "Move building");
  await click(page, "Move to center plot");
  await expect(page.locator(".plot.moving")).toHaveCount(0);
  await page.reload();
  await expect(page.locator(".world")).toHaveAttribute("data-ready", "true");
  expect(await beacon.evaluate((el) => parseFloat(el.style.left))).toBeCloseTo(plots[4].x / 15.36);
  const width = () => page.locator(".markers").evaluate((el) => el.getBoundingClientRect().width);
  const base = await width();
  await page.mouse.move(420, 380);
  await page.mouse.wheel(0, -220);
  await expect.poll(width).toBeGreaterThan(base * 1.2);
  await page.mouse.move(220, 420);
  await page.mouse.down();
  await page.mouse.move(400, 380, { steps: 8 });
  await page.mouse.up();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.mouse.dblclick(200, 380);
  await expect.poll(width).toBeLessThan(base + 1);
  await click(page, "Pet Sagar");
  await enter(page);
  await expect(page.locator(".world canvas")).toHaveCount(1);
});
test("results explain each example, passes celebrate in the lab and conflicts still ask", async ({
  page,
}) => {
  const status = page.locator("pre[role=status]");
  const cards = page.locator(".result");
  const strip = page.locator(".celebration");
  await page.goto("/");
  await login(page, "two");
  await click(page, "Account");
  page.once("dialog", (dialog) => dialog.accept());
  await click(page, "Reset to new");
  await expect(page.locator(".hud")).toHaveText("0 XP0 coins");
  await click(page, "Account");
  await click(page, "Sign out");
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
  await enter(page);
  await click(page, "▷ Run examples");
  await expect(status).toContainText("1 of 3 examples pass");
  await expect(cards).toHaveCount(3);
  await expect(cards.first()).toHaveAttribute("data-pass", "false");
  await expect(cards.first().locator(".wanted")).toHaveText('{"kind":"final","text":"24 degrees"}');
  await expect(cards.first().locator(".yours")).toHaveText('{"kind":"invalid"}');
  await click(page, "Plain text");
  await page.locator("textarea").fill(answers.decision);
  await expect(page.locator(".results")).toHaveAttribute("data-stale", "true");
  await click(page, "Check task →");
  await click(page, "Test profile two");
  await expect(status).toContainText("Passed. Memory Tree built");
  await expect(strip).toContainText("+10 XP · +5 coins");
  await click(page, "See it");
  await expect(page.getByRole("button", { name: "Memory Tree · built" })).toBeVisible();
  await enter(page);
  await click(page, "Open 02-tool.js");
  await click(page, "Plain text");
  await page.locator("textarea").fill(answers.tool);
  await click(page, "Check task →");
  await expect(strip).toContainText("Heart Core built");
  await click(page, "Next task");
  await expect(page.locator(".tools strong")).toHaveText("03-loop.js");
  await expect(strip).toHaveCount(0);
  // A guest edit never replaces saved account work without a choice.
  await click(page, "Account");
  await click(page, "Sign out");
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
  await enter(page);
  await click(page, "Open 01-decision.js");
  await click(page, "Plain text");
  await page.locator("textarea").fill("// guest version");
  await click(page, "Check task →");
  await click(page, "Test profile two");
  await expect(status).toContainText("You have two versions");
  await click(page, "Plain text");
  await expect(page.locator("textarea")).toHaveValue(answers.decision);
  page.once("dialog", (dialog) => dialog.accept());
  await click(page, "Import");
  await expect(page.locator("textarea")).toHaveValue("// guest version");
});
