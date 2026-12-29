import { expect, test } from "@playwright/test";
import { solutions } from "./ai-solutions";
import { solveExercise } from "./solve";

test.use({
  reducedMotion: "reduce",
  launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] },
});

test("an enrolled learner can code in any round and practice without losing the completed island", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  let fullAccess = true;
  await page.route("**/api/lab", async (route) => {
    const { action } = route.request().postDataJSON();
    if (action !== "bootstrap") return route.continue();
    return route.fulfill({ json: { owner: "enrolled", fullAccess, drafts: [] } });
  });
  const click = (name: string) => page.getByRole("button", { name, exact: true }).click();
  await page.goto("/");
  await expect(page.locator('.volume[data-complete="true"]')).toHaveCount(10);
  await page.keyboard.press("End");
  await click("View building");
  await expect(page).toHaveURL("/play?chapter=10");
  await expect(page.locator(".world[data-ready=true]")).toBeVisible();
  await expect(page.locator(".plot.built")).toHaveCount(10);
  await expect(page.locator(".hud")).toHaveText("300 XP150 coins");
  for (const building of await page.locator(".plot.built").all()) {
    await building.click({ trial: true, timeout: 4000 });
  }
  await click("View chapter map");
  await expect(page.locator(".review-round")).toHaveCount(3);
  await click("Review round 3");
  await expect(page.locator(".filename")).toContainText("10-demo.js");
  await solveExercise(page, solutions.demo);
  await click("Teach Bittu");
  await expect(page.getByRole("log")).toContainText("Show a successful answer");
  await click("Start recording");
  await expect(page.locator(".voice-time")).toHaveText(/00:0[1-9]/);
  await click("Stop recording");
  await click("Send recording");
  await click("Finish practice");
  await expect(page.locator(".plot.built")).toHaveCount(10);
  await expect(page.locator(".hud")).toHaveText("300 XP150 coins");
  await click("View chapter map");
  await click("Review round 1");
  await expect(page.locator(".filename")).toContainText("10-audit.js");
  await expect(page.getByRole("button", { name: "Teach Bittu", exact: true })).toBeDisabled();
  await click("Back to Sagar");
  await page.reload();
  await expect(page.locator(".plot.built")).toHaveCount(10);
  await click("View chapter map");
  await click("Review round 3");
  await click("Plain text");
  await expect(page.getByLabel("Plain code")).toHaveValue(solutions.demo);
  fullAccess = false;
  await page.reload();
  await expect(page.locator(".launch")).toHaveAccessibleName(/Choose a building/);
  await expect(page.locator(".plot.built")).toHaveCount(0);
  expect(errors).toEqual([]);
});
