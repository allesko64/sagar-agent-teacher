import { expect, test } from "@playwright/test";
import { buildActions } from "../apps/web/features/game/journey";
import { volumes } from "../apps/web/features/game/library";
import { aiRounds } from "../apps/web/lab/ai-tasks";
import { solutions } from "./ai-solutions";
import { solveExercise } from "./solve";

test.use({
  reducedMotion: "reduce",
  launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] },
});
for (const [i, rounds] of aiRounds.entries()) {
  const book = volumes[i + 2];
  test(book.title + " opens, checks code and teaches the same round", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    if (i === 7) {
      await page.goto("/");
      // The server-rendered shelf is inert until keyboard navigation is attached.
      await page.locator(".library:not([inert]) .volume[aria-current]").press("End");
      await expect(page.locator(".volume[aria-current]")).toHaveAccessibleName(
        /Chapter 10, Production Capstone/,
      );
      await button("Start chapter").click();
    } else await page.goto(book.path);
    await expect(page).toHaveURL(book.path);
    await page.locator(".launch").click();
    await button("Choose Palace").click();
    const reader = page.locator(".reader");
    await expect(reader.getByRole("heading", { name: book.title })).toBeVisible();
    await expect(reader.getByText("One run, step by step")).toBeVisible();
    await reader.getByText(/Step 1 · Show input/).click();
    await expect(reader.locator("details[open]")).toContainText(
      JSON.stringify(rounds[0].examples[0].expected),
    );
    await button("Your task").click();
    await expect(reader).toContainText(rounds[0].goal);
    await button("Hint · 0/3").click();
    await expect(reader.getByText(rounds[0].hints[0])).toBeVisible();
    await solveExercise(page, solutions[rounds[0].id]);
    await button("Teach Bittu").click();
    await expect(page.getByRole("log")).toContainText(rounds[0].question);
    expect(errors).toEqual([]);
  });
}
test("a phone can read the capstone and reach the active task", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/play?chapter=10");
  await page.locator(".launch").click();
  await page.getByRole("button", { name: "Choose Palace" }).click();
  const reader = page.locator(".lesson-scroll:visible");
  await expect(reader.getByText("Measurement", { exact: true })).toBeVisible();
  expect(await reader.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  await page.getByRole("button", { name: "View task →" }).click();
  await expect(reader).toContainText("Review the release");
});

test.describe("Capstone demonstration", () => {
  test("finishes all three code and teaching rounds and saves the final building", async ({ page }) => {
    const click = (name: string) => page.getByRole("button", { name, exact: true }).click();
    await page.goto("/play?chapter=10");
    await page.locator(".launch").click();
    await click("Choose Palace");
    for (const [i, task] of aiRounds[7].entries()) {
      if (i > 0) await page.locator(".launch").click();
      await click("Your task");
      await expect(page.locator(".reader h1:visible")).toContainText(task.title);
      await solveExercise(page, solutions[task.id]);
      await click("Teach Bittu");
      await expect(page.getByRole("log")).toContainText(task.question);
      await click("Start recording");
      await expect(page.locator(".voice-time")).toHaveText(/00:0[1-9]/);
      await click("Stop recording");
      await click("Send recording");
      await click(buildActions[i]);
      await expect(page.locator(".launch")).toHaveAccessibleName(
        new RegExp("Palace.*" + (i + 1) + "/3"),
      );
    }
    await page.reload();
    await expect(page.locator(".launch")).toHaveAccessibleName(/Chapter complete.*3\/3/);
    await page.getByRole("link", { name: "Chapters" }).click();
    await expect(page.locator(".volume[aria-current]")).toHaveAccessibleName(
      "Chapter 10, Production Capstone, completed",
    );
  });
});
