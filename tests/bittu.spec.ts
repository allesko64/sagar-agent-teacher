import { expect, test } from "@playwright/test";
import { begin, respond } from "../apps/web/server/bittu/engine";
import { topics } from "../apps/web/server/bittu/topics";

test.use({
  launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] },
  reducedMotion: "reduce",
});

test("only a passing loops lesson unlocks construction and the lab draft is preserved", async ({
  page,
}) => {
  const lesson = topics.loops.lessons[0];
  let attempt = begin(lesson, ["draft", "for", "update"]);
  const click = (name: string) => page.getByRole("button", { name, exact: true }).click();
  await page.route("**/api/bittu", async (route) => {
    const req = route.request();
    if (req.headers()["content-type"] === "application/json") {
      expect(req.postDataJSON()).toEqual({
        topic: "loops",
        round: 0,
        context: ["draft", "for", "update"],
        retry: null,
      });
    } else {
      expect(req.headers()["content-type"]).toMatch(/^audio\//);
      expect(req.headers()["x-revision"]).toBe(String(attempt.view.revision));
      attempt = await respond(
        lesson,
        attempt,
        { text: "Explain the loop", language: "en-IN" },
        async () => ({
          style: "while",
          edit: "repair",
          focus: "trace",
          relevant: true,
          opening: [true, true, true],
          marks: { diagnosis: true, reasoning: true, solution: true },
        }),
      );
    }
    await route.fulfill({ json: attempt.view });
  });
  await page.goto("/play?chapter=2");
  await click("Buildings");
  await click("Choose Palace");
  await click("Plain text");
  const draft = 'for(let i=0;i<5;i++) { console.log("private"); }';
  await page.getByLabel("Plain code").fill(draft);
  await click("Teach Bittu");
  await expect(page.getByText("Explain first")).toBeVisible();
  const build = page.getByRole("button", { name: "Lay foundation" });
  for (let i = 0; i < 3; i++) {
    await click("Start recording");
    await expect(page.locator(".voice-time")).toHaveText(/00:0[1-9]/);
    await click("Stop recording");
    await expect(build).toHaveCount(0);
    await click("Send recording");
    await expect(page.locator(".bittu-answer")).toHaveCount(i + 1);
    if (i === 0) await expect(page.locator(".assessed .monaco-editor")).toBeVisible();
    if (i === 1) await expect(page.getByRole("button", { name: "Previous fix" })).toBeVisible();
  }
  await expect(page.locator(".bittu-result")).toContainText("100/100");
  await click("Coding lab");
  await click("Plain text");
  await expect(page.getByLabel("Plain code")).toHaveValue(draft);
  await click("Teach Bittu");
  await page.setViewportSize({ width: 375, height: 667 });
  await expect(page.locator(".bittu-result")).toBeInViewport();
  await build.click();
  await expect(page.locator(".launch")).toHaveAccessibleName(/Palace.*1\/3/);
});

test("language selection keeps the same turn and only offers supported voices", async ({ page }) => {
  const { view } = begin(topics.loops.lessons[0], []);
  const pick = page.getByLabel("Lesson language");
  const click = (name: string) => page.getByRole("button", { name, exact: true }).click();
  let played = false;
  await page.route("**/api/bittu", async (route) => {
    const req = route.request();
    const preference = req.headers()["x-bittu-language"];
    if ("play" in req.postDataJSON()) {
      expect(preference).toBe("hi-IN");
      expect(req.postDataJSON()).toEqual({ play: view.id, index: 0 });
      played = true;
      return route.fulfill({ status: 503, json: { error: "Voice unavailable" } });
    }
    const language = preference === "auto" ? "en-IN" : preference;
    const text =
      language === "doi-IN"
        ? "इक लूप इक गैह्‌न गी कि’यां दोहरांदा ऐ?"
        : language === "hi-IN"
          ? "लूप कब रुकता है?"
          : view.messages[0].text;
    await route.fulfill({ json: { ...view, language, messages: [{ role: "bittu", language, text }] } });
  });
  await page.goto("/play?chapter=2");
  await click("Buildings");
  await click("Choose Palace");
  await click("Teach Bittu");
  await expect(pick).toHaveValue("auto");
  await expect(pick.locator("option")).toHaveCount(24);
  await pick.selectOption("doi-IN");
  await expect(page.getByText("Dogri · Text only")).toBeVisible();
  await expect(page.getByText(/इक लूप/)).toBeVisible();
  await expect(page.getByLabel("Read question aloud")).toHaveCount(0);
  await expect(page.getByText("Explain first")).toBeVisible();
  await click("Coding lab");
  await click("Teach Bittu");
  await expect(pick).toHaveValue("doi-IN");
  await pick.selectOption("hi-IN");
  await expect(page.getByText("लूप कब रुकता है?")).toBeVisible();
  await click("Read question aloud");
  await expect(page.getByRole("dialog", { name: "Teach Bittu" }).getByRole("alert")).toContainText(
    "Audio unavailable",
  );
  expect(played).toBe(true);
  await expect(page.getByLabel("Start recording")).toBeEnabled();
  await page.setViewportSize({ width: 375, height: 667 });
  await pick.selectOption("auto");
  await expect(page.getByText(view.messages[0].text)).toBeVisible();
  await expect(page.getByLabel("Start recording")).toBeInViewport();
  await expect(pick).toBeInViewport();
});
