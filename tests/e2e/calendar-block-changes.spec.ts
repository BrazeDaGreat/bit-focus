import { expect, test, type Page } from "@playwright/test";

async function seedDay(page: Page, recurring = false) {
  await page.clock.setFixedTime(new Date(2026, 9, 27, 9, 5));
  await page.goto("/calendar");
  await expect(page.getByRole("button", { name: "Begin setup", exact: true })).toBeVisible();
  await page.evaluate(async (repeatingWork) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("BitFocusDB");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const tx = db.transaction(["configuration", "timeblocks"], "readwrite");
    tx.objectStore("configuration").put({ name: "Calendar tester", dob: null, webhook: "", currency: "USD" });
    for (const [uid, title, hour] of [["early", "Morning reading", 8], ["work", "Write report", 9], ["review", "Team review", 10]] as const) {
      tx.objectStore("timeblocks").put({
        uid, title, tag: "Work",
        startTime: new Date(2026, 9, 27, hour), endTime: new Date(2026, 9, 27, hour + 1),
        ...(uid === "work" && repeatingWork ? { recurrence: { freq: "daily" } } : {}),
      });
    }
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  }, recurring);
  await page.goto("/calendar?date=2026-10-27&view=day");
  await expect(page.locator(".calendar-block")).toHaveCount(3);
}

test("running late previews changes and overlaps before applying, with Undo", async ({ page }) => {
  await seedDay(page);
  const work = page.locator('[data-occurrence-key="work"]');
  const shift = page.getByRole("complementary", { name: "Plan and review" }).getByRole("button", { name: "−15m", exact: true });
  const dialog = page.getByRole("dialog", { name: "Preview schedule shift" });

  await shift.click();
  await expect(dialog.getByRole("list", { name: "Affected blocks" })).toContainText("8:45 AM–9:45 AM");
  await expect(dialog.getByRole("region", { name: "Potential conflicts" })).toContainText("Morning reading overlaps Write report");
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(work.locator(".calendar-time")).toHaveText("9:00 AM");

  await shift.click();
  await dialog.getByRole("button", { name: "Apply shift" }).click();
  await expect(work.locator(".calendar-time")).toHaveText("8:45 AM");
  await expect(page.locator(".calendar-block-overlapping")).toHaveCount(2);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(work.locator(".calendar-time")).toHaveText("9:00 AM");
  await expect(page.locator(".calendar-block-overlapping")).toHaveCount(0);
});

test("moving a block shows the proposed times, duration, and overlap before dropping", async ({ page }) => {
  await seedDay(page);
  const work = page.locator('[data-occurrence-key="work"]');
  await work.scrollIntoViewIfNeeded();
  const box = (await work.boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  const morning = (await page.locator('[data-occurrence-key="early"]').boundingBox())!;
  const halfHour = (box.y - morning.y) / 2;

  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + halfHour + 1, { steps: 5 });
  const timing = page.getByRole("status", { name: "Proposed block timing" });
  await expect(timing).toContainText("9:30 AM–10:30 AM");
  await expect(timing).toContainText("1h");
  await expect(timing).toContainText("Overlaps 1 block");
  await page.mouse.up();

  await expect(timing).toBeHidden();
  await expect(work.locator(".calendar-time")).toHaveText("9:30 AM");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(work.locator(".calendar-time")).toHaveText("9:00 AM");
});

test("resizing one repeating occurrence previews the duration and Undo restores the series", async ({ page }) => {
  await seedDay(page, true);
  const work = page.locator('[data-occurrence-key="work:2026-10-27"]');
  await work.hover();
  const block = page.locator(".calendar-block").filter({ has: work });
  const bottomHandle = block.locator(".rbc-addons-dnd-resize-ns-anchor:last-child .rbc-addons-dnd-resize-ns-icon");
  await expect(bottomHandle).toBeVisible();
  const handle = (await bottomHandle.boundingBox())!;
  const workBox = (await work.boundingBox())!;
  const reviewBox = (await page.locator('[data-occurrence-key="review"]').boundingBox())!;
  const x = handle.x + handle.width / 2;

  await page.mouse.move(x, handle.y + handle.height / 2);
  await page.mouse.down();
  await page.mouse.move(x, reviewBox.y + (reviewBox.y - workBox.y) * 0.55, { steps: 5 });
  const timing = page.getByRole("status", { name: "Proposed block timing" });
  await expect(timing).toContainText("9:00 AM–10:30 AM");
  await expect(timing).toContainText("1h 30m");
  await expect(timing).toContainText("Overlaps 1 block");
  await page.mouse.up();

  const scope = page.getByRole("dialog", { name: "Resize repeating block" });
  await expect(timing).toBeHidden();
  await expect(work.locator(".calendar-end")).toHaveText("10:00 AM");
  await scope.getByRole("button", { name: "Only this one" }).click();
  await expect(page.locator(".calendar-block-overlapping")).toHaveCount(2);
  await expect(page.getByText("Block resized", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(work.locator(".calendar-end")).toHaveText("10:00 AM");
  await expect(page.locator(".calendar-block-overlapping")).toHaveCount(0);
});
