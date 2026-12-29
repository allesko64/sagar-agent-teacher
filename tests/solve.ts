import { expect, type Page } from "@playwright/test";

export async function solveExercise(page: Page, source: string) {
  const teach = page.getByRole("button", { name: "Teach Bittu", exact: true });
  await expect(teach).toBeDisabled();
  await page.getByRole("button", { name: "Plain text", exact: true }).click();
  await page.getByLabel("Plain code").fill(source);
  await expect(teach).toBeDisabled();
  await page.getByRole("button", { name: "▷ Run examples" }).click();
  await expect(page.locator(".results")).toContainText("Matches");
  await expect(teach).toBeEnabled();
}
