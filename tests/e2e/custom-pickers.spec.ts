import { expect, test } from "@playwright/test";

test("onboarding date and custom color pickers work without browser dialogs", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Begin setup" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Name", { exact: true }).fill("Alex");
  await page.locator("#ob-dob").click();
  await page.getByRole("combobox", { name: "Choose the Year" }).click();
  await page.getByRole("option", { name: "2000", exact: true }).click();
  await page.getByRole("combobox", { name: "Choose the Month" }).click();
  await page.getByRole("option", { name: "Jan", exact: true }).click();
  await page.locator('[data-slot="calendar"] button').filter({ hasText: /^15$/ }).click();
  await expect(page.locator("#ob-dob")).toContainText("Jan 15, 2000");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.locator("#ob-tag").locator("..").getByRole("button").first().click();
  await page.getByLabel("Custom color").fill("#123456");
  await expect(page.getByLabel("Red", { exact: true })).toHaveValue("18");
  await expect(page.getByLabel("Green", { exact: true })).toHaveValue("52");
  await expect(page.getByLabel("Blue", { exact: true })).toHaveValue("86");
});
