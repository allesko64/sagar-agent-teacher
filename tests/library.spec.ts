import { expect, test } from "@playwright/test";

test("the shelf letters stay horizontal and fit both desktop and mobile", async ({ page }) => {
  await page.goto("/");
  const letters = page.locator('.library-letters[aria-hidden="true"]');
  await expect(letters).toBeVisible();
  await expect(letters).toHaveCSS("opacity", "0.4");
  await page.evaluate(() => document.fonts.ready);
  for (const [width, height] of [
    [320, 568],
    [1280, 720],
  ]) {
    await page.setViewportSize({ width, height });
    for (const [lang, text] of [
      ["hi", "कखग"],
      ["en", "xyz"],
    ]) {
      const group = letters.locator(`[lang="${lang}"]`);
      await expect(group.locator("span")).toHaveText([...text]);
      await expect(group).toBeInViewport({ ratio: 1 });
      await expect(group).toHaveCSS("transform", "none");
      await expect(group).toHaveCSS("font-style", "normal");
      const { positions, inkHeight } = await group.evaluate((row) => {
        const positions = Array.from(row.children, (letter) => letter.getBoundingClientRect().toJSON());
        const context = document.createElement("canvas").getContext("2d");
        if (!context) throw Error("Cannot measure the background lettering");
        const style = getComputedStyle(row);
        context.font = `${style.fontSize} ${style.fontFamily}`;
        const metrics = context.measureText(row.textContent ?? "");
        return {
          positions,
          inkHeight: metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent,
        };
      });
      const [first, middle, last] = positions;
      expect(first.y).toBe(middle.y);
      expect(middle.y).toBe(last.y);
      expect(first.right).toBeLessThan(middle.left);
      expect(middle.right).toBeLessThan(last.left);
      if (width > height) {
        expect(inkHeight / height).toBeGreaterThan(0.33);
        expect(inkHeight / height).toBeLessThanOrEqual(0.39);
      } else {
        expect(last.right - first.left).toBeGreaterThan(width * 0.58);
        expect(last.right - first.left).toBeLessThan(width * 0.72);
      }
    }
  }
});

test("sign in and sign out on the shelf without moving between books", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await button("Sign in").click();
  await button("Test profile one").focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator('.volume[aria-current="true"]')).toHaveAccessibleName(
    "Chapter 1, AI Agents",
  );
  await button("Test profile one").click();
  await button("Account").click();
  await expect(page).toHaveURL("/");
  await button("Sign out").click();
  await expect(button("Sign in")).toBeVisible();
  await expect(page).toHaveURL("/");
});

test("chapter selection, keys, wheel and drag keep the learner on the shelf", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Tales of Sagar" })).toBeVisible();
  const shelf = page.getByRole("region", { name: "Chapter shelf" });
  const active = shelf.locator('[aria-current="true"]');
  await expect(active).toHaveAccessibleName("Chapter 1, AI Agents");
  await page.keyboard.press("ArrowLeft");
  await expect(active).toHaveAccessibleName(/Chapter 10, Production Capstone/);
  await page.keyboard.press("ArrowRight");
  await shelf.getByRole("button", { name: /Chapter 3, Context & Memory/ }).click();
  await expect(active).toHaveAccessibleName("Chapter 3, Context & Memory");
  await expect(page.getByRole("button", { name: "Start chapter" })).toBeEnabled();
  await shelf.hover();
  await page.mouse.wheel(0, 105);
  await expect(active).toHaveAccessibleName(/Data Ingestion/);
  const rect = await active.boundingBox();
  if (!rect) throw Error("No book");
  await page.mouse.move(rect.x + 80, rect.y + 90);
  await page.mouse.down();
  await page.mouse.move(rect.x + 161, rect.y + 90, { steps: 6 });
  await page.mouse.up();
  await expect(active).toHaveAccessibleName(/Context & Memory/);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Chapters", exact: true }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /AI Agents/ })
    .click();
  await expect(active).toHaveAccessibleName("Chapter 1, AI Agents");
  await expect(page.locator("canvas")).toHaveCount(0);
});

test("the first chapter opens Sagar, returns from both worlds and remembers an existing building selection", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/");
  const transitions = await page.evaluateHandle(() => {
    const events: string[] = [];
    document.addEventListener("animationstart", (e) => {
      if (e.target instanceof Element && e.target.matches(".chapter-veil")) {
        events.push(e.animationName);
      }
    });
    return events;
  });
  const world = page.locator('.world[data-ready="true"]');
  const chapters = page.getByRole("link", { name: "Chapters" });
  await page.getByRole("button", { name: "How it works" }).click();
  await page.getByRole("button", { name: "Show chapter 1" }).click();
  await page.getByRole("button", { name: "Start chapter" }).click();
  await expect(world).toBeVisible();
  await page.locator(".launch").click();
  await page.getByRole("button", { name: "Choose Palace" }).click();
  await page.getByRole("button", { name: "Back to Sagar" }).click();
  await chapters.click();
  await expect(page.getByRole("button", { name: "Continue learning" })).toBeVisible();
  await expect(page.locator(".chapter-veil")).toHaveCount(0);
  const roundTrip = ["book-iris", "sky-fade", "sky-fade", "book-iris"];
  expect(await transitions.jsonValue()).toEqual(roundTrip);
  await page.getByRole("button", { name: /Chapter 1, AI Agents/ }).click();
  await expect(world).toBeVisible();
  await expect(world.locator("canvas")).toHaveCount(1);
  await page.getByRole("button", { name: "Visit Bittu" }).click();
  await expect(page.getByRole("button", { name: "Teach Bittu" })).toBeVisible();
  await chapters.click();
  await expect(page.getByRole("button", { name: "Continue learning" })).toBeVisible();
  await expect(page.locator(".world canvas")).toHaveCount(0);
  await expect(page.locator(".chapter-veil")).toHaveCount(0);
  expect(await transitions.jsonValue()).toEqual([...roundTrip, ...roundTrip]);
});

test("reduced motion skips chapter animations and keeps history usable", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByRole("button", { name: "Start chapter" }).click();
  const chapters = page.getByRole("link", { name: "Chapters" });
  await expect(chapters).toBeVisible();
  await expect(page.locator(".chapter-veil")).toHaveCount(0);
  await chapters.press("Enter");
  await expect(page.getByRole("heading", { name: "Tales of Sagar" })).toBeVisible();
  await expect(page.locator(".chapter-veil")).toHaveCount(0);
  await page.goBack();
  await expect(page.locator('.world[data-ready="true"] canvas')).toHaveCount(1);
  await page.goForward();
  await expect(page.getByRole("button", { name: "Start chapter" })).toBeVisible();
  await expect(page.locator("canvas, .chapter-veil")).toHaveCount(0);
});
