import { expect, test } from "@playwright/test";
import { seedProfile } from "../e2e/seed-profile";

test.use({ viewport: { width: 820, height: 1180 }, hasTouch: true });

test("a fresh install can open tablet Stats for the first time offline", async ({ page, context }) => {
  await seedProfile(page);
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
  await context.setOffline(true);
  const response = await page.goto("/stats");
  expect(response?.fromServiceWorker()).toBe(true);
  await expect(page.getByRole("heading", { name: "Stats", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Where the time went" })).toBeVisible();
  await page.setViewportSize({ width: 1180, height: 820 });
  await page.reload();
  await expect(page.getByRole("link", { name: "All sessions" })).toBeVisible();
});
