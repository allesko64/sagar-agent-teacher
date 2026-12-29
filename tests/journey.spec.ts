import { expect, test } from "@playwright/test";
import { buildActions, designs, stages } from "../apps/web/features/game/journey";
import { tasks } from "../apps/web/lab/catalog";
import { answers } from "./answers";
import { solveExercise } from "./solve";

test.use({
  launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] },
  reducedMotion: "reduce",
});

test("both islands show the same chapter map and preview every reusable design", async ({ page }) => {
  const click = (name: string) => page.getByRole("button", { name, exact: true }).click();
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/play?chapter=2");
  await expect(
    page.locator(".top").getByRole("button", { name: /^(Map|Mute sound|Enable sound)$/ }),
  ).toHaveCount(0);
  await click("Settings");
  await click("Chapter map");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toHaveAccessibleName("Conditionals and Loops");
  await expect(page.locator(".stage-road li")).toHaveCount(3);
  await expect(page.locator(".stage-road [data-progress=done]")).toHaveCount(0);
  await click("Choose your design");
  for (const name of designs) {
    await click(name);
    await expect(page.locator(".design-names strong")).toHaveText(name);
    await expect(page.locator(".design-preview .structure")).toHaveCount(3);
    await expect(page.locator(".design-preview")).toBeInViewport();
  }
  await click("Close");
  await click("Visit Bittu");
  await expect(
    page.locator(".top").getByRole("button", { name: /^(Map|Mute sound|Enable sound)$/ }),
  ).toHaveCount(0);
  await click("Teach Bittu");
  await expect(dialog).toHaveAccessibleName("Conditionals and Loops");
  await expect(dialog).toContainText("0 of 3 stages");
  await expect(page.locator(".world canvas")).toHaveCount(1);
  await click("Close");
  await click("Settings");
  await expect(dialog).toContainText("Choose a building");
  await expect(dialog).not.toContainText(/raid|final exercise|journal/i);
});

test("three code and voice pairs construct one building and preserve it while starting another chapter", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const click = (name: string) => page.getByRole("button", { name, exact: true }).click();
  await page.goto("/play");
  await click("Buildings");
  await click("Lighthouse");
  await click("Choose Lighthouse");
  for (const [round, button] of buildActions.entries()) {
    if (round > 0) await page.locator(".launch").click();
    await expect(page.locator(".pace")).toContainText("Round " + (round + 1));
    await solveExercise(page, answers[tasks[round].id]);
    await click("Teach Bittu");
    if (round === 0) {
      await click("Back to ocean");
      await page.reload();
      await expect(page.locator(".launch")).toHaveAccessibleName(/Teach Bittu.*0\/3/);
      await expect(page.locator(".dock").getByRole("button", { name: "Teach Bittu" })).toHaveCount(0);
      await page.locator(".launch").click();
    }
    await expect(page.getByRole("button", { name: button })).toHaveCount(0);
    await click("Start recording");
    await expect(page.locator(".voice-time")).toHaveText(/00:0[1-9]/);
    await click("Stop recording");
    await expect(page.getByRole("button", { name: button })).toHaveCount(0);
    await click("Send recording");
    await click(button);
    await expect(page.locator(".launch")).toHaveAccessibleName(
      new RegExp("Lighthouse.*" + (round + 1) + "/3"),
    );
    await expect(page.locator(".toast")).toContainText(stages[round]);
    await click("Settings");
    await click("Chapter map");
    await expect(page.locator(".stage-road [data-progress=done]")).toHaveCount((round + 1) * 2);
    await click("Close");
  }
  await page.reload();
  await expect(page.locator(".launch")).toHaveAccessibleName(/Chapter complete.*3\/3/);
  await click("Buildings");
  await click("Fortress");
  await click("Use Fortress");
  await expect(page.locator(".launch")).toHaveAccessibleName(/Fortress.*3\/3/);
  await click("Settings");
  await click("Chapter map");
  await click("Review round 1");
  await click("Back to Sagar");
  await expect(page.locator(".hud")).toHaveText("30 XP15 coins");
  await page.getByRole("link", { name: "Chapters" }).click();
  await expect(page.getByRole("button", { name: "View building" })).toBeVisible();
  await click("Next chapter");
  await click("Start chapter");
  await click("Buildings");
  await click("Fortress");
  await click("Choose Fortress");
  await click("Back to Sagar");
  await expect(page.locator(".plot")).toHaveCount(2);
  await expect(page.locator(".launch")).toHaveAccessibleName(/Fortress.*0\/3/);
  await expect(page.locator(".plot.built")).toHaveAccessibleName(/Fortress.*3\/3/);
  await expect(page.locator(".world canvas")).toHaveCount(1);
  expect(errors).toEqual([]);
});
