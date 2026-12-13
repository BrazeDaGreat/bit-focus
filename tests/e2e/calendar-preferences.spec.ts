import { test, expect, type Page } from "@playwright/test";

async function seedCalendar(page: Page) {
  await page.goto("/calendar");
  await expect(page.getByRole("button", { name: "Begin setup", exact: true })).toBeVisible();
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("BitFocusDB");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const tx = db.transaction(["configuration", "timeblocks", "focus"], "readwrite");
    tx.objectStore("configuration").put({ name: "Calendar tester", dob: null, webhook: "", currency: "USD" });
    const start = new Date();
    start.setHours(12, 0, 0, 0);
    const hour = 60 * 60_000;
    tx.objectStore("timeblocks").put({
      uid: "review", title: "Review the assignment with the study group", tag: "Study",
      startTime: start, endTime: new Date(+start + hour),
    });
    for (const offset of [0, 2]) {
      tx.objectStore("focus").put({
        uid: `focus-${offset}`, tag: offset ? "Reading" : "Study",
        startTime: new Date(+start + offset * hour), endTime: new Date(+start + (offset + 1) * hour),
      });
    }
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  });
  await page.reload();
  await expect(page.getByRole("button", { name: "View options", exact: true })).toBeVisible();
}

async function openOptions(page: Page, submenu: string) {
  await page.getByRole("button", { name: "View options", exact: true }).click();
  const trigger = page.getByRole("menuitem", { name: submenu, exact: true });
  await trigger.focus();
  await trigger.press("ArrowRight");
}

test("week zoom enlarges labels and only overlapping sessions use the edge lane", async ({ page }) => {
  await seedCalendar(page);
  const block = page.locator(".calendar-block");
  const title = block.locator(".calendar-title");
  await expect(title).toHaveCSS("font-size", "14px");
  await openOptions(page, "Zoom");
  await page.getByRole("menuitemradio", { name: "Expanded" }).click();
  await expect(title).toHaveCSS("font-size", "16px");
  await block.scrollIntoViewIfNeeded();
  await expect(block.locator(".calendar-time")).toBeInViewport();
  expect(await title.evaluate((node) => node.clientHeight > parseFloat(getComputedStyle(node).lineHeight))).toBe(true);
  const reading = page.getByLabel("Focus session: Reading");
  const study = page.getByLabel("Focus session: Study");
  await expect(reading.locator(".calendar-title")).toHaveCSS("writing-mode", "horizontal-tb");
  await expect(study.locator(".calendar-title")).toHaveCSS("writing-mode", "vertical-rl");
  const plan = (await block.boundingBox())!;
  expect((await study.boundingBox())!.x).toBeGreaterThanOrEqual(plan.x + plan.width);
});

for (const zoom of ["Compact", "Expanded"]) {
  test(`${zoom} zoom and calendar preferences survive refresh and navigation`, async ({ page }) => {
    await seedCalendar(page);
    await page.getByRole("button", { name: "day", exact: true }).click();
    await openOptions(page, "Zoom");
    await page.getByRole("menuitemradio", { name: zoom, exact: true }).click();
    await openOptions(page, "Focus sessions");
    await page.getByRole("menuitemradio", { name: "Full blocks", exact: true }).click();
    await openOptions(page, "Planned blocks");
    await page.getByRole("menuitemradio", { name: "See-through", exact: true }).click();
    await openOptions(page, "Show");
    await page.getByRole("menuitemcheckbox", { name: "Task deadlines", exact: true }).click();
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");

    await page.reload();
    await expect(page.getByRole("button", { name: "day", exact: true })).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(".gcal")).toHaveCSS("--row-h", zoom === "Compact" ? "36px" : "112px");
    await openOptions(page, "Zoom");
    await expect(page.getByRole("menuitemradio", { name: zoom, exact: true })).toBeChecked();
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await openOptions(page, "Focus sessions");
    await expect(page.getByRole("menuitemradio", { name: "Full blocks", exact: true })).toBeChecked();
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await openOptions(page, "Planned blocks");
    await expect(page.getByRole("menuitemradio", { name: "See-through", exact: true })).toBeChecked();
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await openOptions(page, "Show");
    await expect(page.getByRole("menuitemcheckbox", { name: "Task deadlines", exact: true })).not.toBeChecked();

    await page.goto("/focus");
    await page.goto("/calendar");
    await expect(page.getByRole("button", { name: "day", exact: true })).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(".gcal")).toHaveCSS("--row-h", zoom === "Compact" ? "36px" : "112px");
  });
}

test("calendar links override the saved view and month view survives refresh", async ({ page }) => {
  await seedCalendar(page);
  await page.getByRole("button", { name: "month", exact: true }).click();
  await page.reload();
  await expect(page.getByRole("button", { name: "month", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.goto("/calendar?view=day&date=2026-10-26");
  await expect(page.getByRole("button", { name: "day", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("heading", { name: "Mon, Oct 26, 2026", exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "day", exact: true })).toHaveAttribute("aria-pressed", "true");
});

test("invalid saved preferences fall back to a usable calendar", async ({ page }) => {
  await seedCalendar(page);
  for (const stored of ["{invalid", JSON.stringify({ view: "agenda", zoom: "huge" })]) {
    await page.evaluate((value) => localStorage.setItem("bit-focus-calendar-preferences", value), stored);
    await page.reload();
    await expect(page.getByRole("button", { name: "week", exact: true })).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(".gcal")).toHaveCSS("--row-h", "64px");
  }
});
