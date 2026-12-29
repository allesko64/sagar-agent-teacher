import { expect, test } from "@playwright/test";

test.use({ hasTouch: true, viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });

test("the trip in both directions keeps the canvas stable and swaps behind the clouds", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/play");
  const portal = page.locator(".portal");
  await expect(portal).toHaveAccessibleName("Visit Bittu");
  const journey = await page.evaluateHandle(() => {
    const main = document.querySelector("main");
    const canvas = main?.querySelector("canvas");
    if (!main || !canvas) throw Error("The island has not rendered");
    const sizes = new Set<string>();
    const recordSize = () => sizes.add(`${canvas.width}x${canvas.height}`);
    recordSize();
    new MutationObserver(recordSize).observe(canvas, { attributeFilter: ["width", "height"] });
    const swaps: string[] = [];
    new MutationObserver(() => {
      const mist = main.querySelector(".mist");
      swaps.push(mist ? getComputedStyle(mist).opacity : "uncovered");
    }).observe(main, { attributeFilter: ["class"] });
    return { swaps, sizes };
  });
  for (const name of ["Return to Sagar", "Visit Bittu"]) {
    await portal.press("Enter");
    await expect(portal).toHaveAccessibleName(name);
    await expect(page.locator(".crossing")).toHaveCount(0);
    await expect(portal).toBeFocused();
    await expect(page.locator(".world canvas")).toHaveCount(1);
  }
  expect(await journey.evaluate(({ swaps }) => swaps)).toEqual(["1", "1"]);
  expect(await journey.evaluate(({ sizes }) => sizes.size)).toBe(1);
});

test("switching to reduced motion mid-trip immediately unlocks the destination", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/play");
  await page.getByRole("button", { name: "Visit Bittu" }).tap();
  await expect(page.locator(".crossing")).toBeVisible();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator(".crossing")).toHaveCount(0);
  await page.getByRole("button", { name: "Return to Sagar" }).tap();
  await expect(page.locator(".crossing")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Visit Bittu" })).toBeEnabled();
});

test("rewards sit above buildings and help explains the loop in both worlds", async ({ page }) => {
  await page.goto("/play");
  await expect(page.locator(".world")).toHaveAttribute("data-ready", "true");
  const help = page.getByRole("button", { name: "How to play" });
  const visit = page.getByRole("button", { name: "Visit Bittu" });
  const guide = page.getByRole("dialog");
  for (const viewport of [
    { width: 1280, height: 720 },
    { width: 760, height: 390 },
    { width: 320, height: 568 },
    { width: 360, height: 740 },
  ]) {
    await page.setViewportSize(viewport);
    await expect(visit).toBeInViewport({ ratio: 1 });
    const portal = await visit.boundingBox();
    const account = await page.locator(".top .account > button").boundingBox();
    const code = await page.locator(".dock .orb").last().boundingBox();
    if (!portal || !account || !code) throw Error("Missing map controls");
    expect(portal).toMatchObject({ y: code.y, width: code.width, height: code.height });
    expect(portal.y).toBeGreaterThan(viewport.height - 110);
    expect(portal.x).toBeGreaterThan(code.x + code.width);
    expect(portal.x + portal.width).toBeCloseTo(account.x + account.width);
    const hud = await page.locator(".hud").boundingBox();
    const journal = await page.getByRole("button", { name: "Buildings" }).boundingBox();
    if (!hud || !journal) throw Error("Missing rewards or journal");
    expect(hud.y + hud.height).toBeLessThan(journal.y);
    expect(Math.abs(hud.x - journal.x)).toBeLessThan(12);
    await help.tap();
    await expect(guide).toHaveAccessibleName("How to play");
    await expect(guide).toContainText("10 XP and 5 coins");
    await expect(guide.getByText("Teach Bittu", { exact: true })).toBeInViewport();
    await page.keyboard.press("Escape");
    await expect(guide).toHaveCount(0);
  }
  const position = await visit.boundingBox();
  await visit.tap();
  const back = page.getByRole("button", { name: "Return to Sagar" });
  await expect(back).toBeVisible();
  expect(await back.boundingBox()).toEqual(position);
  await help.tap();
  await expect(guide).toHaveAccessibleName("How to play");
  await expect(guide).toContainText("in any language");
  await guide.getByRole("button", { name: "Close" }).tap();
  await expect(page.getByRole("button", { name: "Teach Bittu" })).toBeVisible();
});

test("the grab cursor follows Sagar's silhouette as the map moves", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/play");
  await expect(page.locator(".world")).toHaveAttribute("data-ready", "true");
  const cursor = async (x: number, y: number, expected: string) => {
    await page.mouse.move(x, y);
    await expect
      .poll(() =>
        page.evaluate(
          ([x, y]) => {
            const hit = document.elementFromPoint(x, y);
            return hit && getComputedStyle(hit).cursor;
          },
          [x, y],
        ),
      )
      .toBe(expected);
  };
  await cursor(100, 250, "default");
  await cursor(650, 310, "grab");
  await page.mouse.down();
  await cursor(750, 310, "grabbing");
  await page.mouse.up();
  await cursor(260, 320, "default");
  await cursor(1000, 475, "grab");
  await page.locator(".launch").hover();
  await expect(page.locator(".launch")).toHaveCSS("cursor", "pointer");
  await page.getByRole("button", { name: "Reset view" }).click();
  await cursor(650, 310, "grab");
  await page.mouse.wheel(0, -250);
  await cursor(135, 320, "grab");
  await cursor(40, 610, "default");
});

test("sky taps draw and fade without stealing map gestures or changing progress", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/play");
  await expect(page.locator(".world")).toHaveAttribute("data-ready", "true");
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("button", { name: "Sound On" }).click();
  await page.getByRole("button", { name: "Close", exact: true }).click();
  const canvas = page.locator(".world canvas");
  // Sample the visible gold star and link against a stationary, reduced-motion sky.
  const pixel = (x: number, y: number) =>
    canvas.evaluate(
      (element, [x, y]) => {
        const ctx = (element as HTMLCanvasElement).getContext("2d");
        if (!ctx) throw Error("Expected a 2D world");
        return Array.from(ctx.getImageData(x, y, 1, 1).data);
      },
      [x, y],
    );
  const before = await pixel(59, 621),
    link = await pixel(101, 646);
  await page.touchscreen.tap(59, 621);
  await expect.poll(() => pixel(59, 621)).not.toEqual(before);
  await page.touchscreen.tap(143, 671);
  await expect.poll(() => pixel(101, 646)).not.toEqual(link);
  await expect.poll(() => pixel(59, 621), { timeout: 12000 }).toEqual(before);
  await expect.poll(() => pixel(101, 646)).toEqual(link);
  await page.mouse.move(45, 630);
  await page.mouse.down();
  await page.mouse.move(101, 646, { steps: 5 });
  await page.mouse.up();
  await expect.poll(() => pixel(101, 646)).toEqual(link);
  await page.getByRole("button", { name: "Reset view" }).click();
  await page.locator(".launch").tap();
  await page.getByRole("button", { name: "Choose Palace" }).tap();
  await page.getByRole("button", { name: "Back to Sagar" }).tap();
  await page.getByRole("button", { name: "Settings" }).tap();
  await page.getByRole("button", { name: "Move building" }).tap();
  await page.touchscreen.tap(59, 621);
  await expect(page.locator(".plot.moving")).toHaveCount(10);
  await expect.poll(() => pixel(59, 621)).toEqual(before);
  await expect(page.locator(".hud")).toHaveText("0 XP0 coins");
  await expect(canvas).toHaveCount(1);
  expect(errors).toEqual([]);
});
