import { test, expect, type Page } from "@playwright/test";

async function seedPausedTimer(page: Page) {
  await page.goto("/focus");
  await expect(page.getByRole("button", { name: "Begin setup", exact: true })).toBeVisible();
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("BitFocusDB");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const tx = db.transaction("configuration", "readwrite");
    tx.objectStore("configuration").put({ name: "Timer tester", dob: null, webhook: "", currency: "USD" });
    await new Promise<void>((resolve, reject) => { tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error); });
    db.close();
    const now = Date.now();
    localStorage.setItem("timerMode", "standard");
    localStorage.setItem("pomoTime", "120");
    localStorage.setItem("pomoRunning", "0");
    localStorage.setItem("pomoSegments", JSON.stringify([{ start: now - 120000, end: now }]));
    localStorage.setItem("rewardPoints", "40");
  });
  await page.reload();
  await expect(page.getByRole("button", { name: "End & save", exact: true })).toBeVisible();
}

async function savedFocus(page: Page) {
  return page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("BitFocusDB");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    try {
      const rows = await new Promise<{ startTime: Date; endTime: Date }[]>((resolve, reject) => {
        const request = db.transaction("focus").objectStore("focus").getAll();
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      const ledger = await new Promise<{ amount: number }[]>((resolve, reject) => {
        const request = db.transaction("reward_ledger").objectStore("reward_ledger").getAll();
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      return { count: rows.length, seconds: rows.reduce((sum, row) => sum + (row.endTime.getTime() - row.startTime.getTime()) / 1000, 0),
        gems: ledger.reduce((sum, row) => sum + row.amount, 0),
        pending: Object.keys(localStorage).filter(key => key.startsWith("bitfocus.sync.pendingFocus.")).length
          + JSON.parse(localStorage.getItem("pomoPendingCompletions") ?? "[]").length };
    } finally { db.close(); }
  });
}

test("switching a paused timer mode saves existing focus once and preserves the gem balance", async ({ page }) => {
  await seedPausedTimer(page);
  await page.getByRole("button", { name: "Pomodoro", exact: true }).click();
  // 40 legacy focus minutes become 67 hundredths of a gem; two more minutes earn 3.
  await expect.poll(() => savedFocus(page)).toEqual({ count: 1, seconds: 120, gems: 70, pending: 0 });
  expect(await page.evaluate(() => ({ mode: localStorage.getItem("timerMode"), time: localStorage.getItem("pomoTime"),
    running: localStorage.getItem("pomoRunning") }))).toEqual({ mode: "pomodoro", time: "0", running: "0" });
  await page.reload();
  await expect(page.getByRole("timer", { name: "Focus timer", exact: true })).toBeVisible();
  expect(await savedFocus(page)).toEqual({ count: 1, seconds: 120, gems: 70, pending: 0 });
});

for (const store of ["focus", "reward_ledger"]) {
  test(`failed ${store} writes survive reload and retry without duplicate sessions or rewards`, async ({ page }) => {
    await page.addInitScript((store) => {
      const state = window as typeof window & { failWrites: boolean };
      state.failWrites = true;
      const add = IDBObjectStore.prototype.add;
      IDBObjectStore.prototype.add = function (value, key) {
        if (this.name === store && state.failWrites && (store === "focus" || value.kind === "earn")) {
          throw new DOMException("Injected save failure", "QuotaExceededError");
        }
        return key === undefined ? add.call(this, value) : add.call(this, value, key);
      };
    }, store);
    await seedPausedTimer(page);
    await page.getByRole("button", { name: "End & save", exact: true }).click();
    await expect(page.getByRole("button", { name: "Retry", exact: true })).toBeVisible();
    await expect.poll(async () => {
      const saved = await savedFocus(page);
      return { count: saved.count, gems: saved.gems, pending: saved.pending };
    }).toEqual({ count: 0, gems: 67, pending: 1 });
    await page.reload();
    await expect(page.getByRole("button", { name: "Retry", exact: true })).toBeVisible();
    await page.evaluate(() => { (window as typeof window & { failWrites: boolean }).failWrites = false; });
    await page.getByRole("button", { name: "Retry", exact: true }).click();
    await expect.poll(() => savedFocus(page)).toEqual({ count: 1, seconds: 120, gems: 70, pending: 0 });
    expect(await page.evaluate(() => localStorage.getItem("pomoTime"))).toBe("0");
    await page.reload();
    await expect(page.getByRole("timer", { name: "Focus timer", exact: true })).toBeVisible();
    expect(await savedFocus(page)).toEqual({ count: 1, seconds: 120, gems: 70, pending: 0 });
  });
}
