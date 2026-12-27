import { test, expect, type Page } from "@playwright/test";

/** A returning user with one project, and optionally a timer that was running when the page closed. */
async function seedProfile(page: Page, preferences?: Record<string, boolean>) {
  await page.goto("/projects");
  await expect(page.getByRole("button", { name: "Begin setup", exact: true })).toBeVisible();
  await page.evaluate(async (prefs) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("BitFocusDB");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const tx = db.transaction(["configuration", "projects"], "readwrite");
    tx.objectStore("configuration").put({ name: "Steady tester", dob: null, webhook: "", currency: "USD" });
    tx.objectStore("projects").put({ uid: "steady-project", title: "Steady project", status: "Active", notes: "",
      version: "", quickLinks: [], createdAt: new Date(), updatedAt: new Date() });
    await new Promise<void>((resolve, reject) => { tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error); });
    db.close();
    if (prefs) localStorage.setItem("app-preferences", JSON.stringify({ state: prefs, version: 0 }));
  }, preferences);
}

/** Put a standard timer on the clock that stopped ticking when the page closed ten minutes ago. */
async function closeWhileRunning(page: Page) {
  await page.evaluate(() => {
    const start = Date.now() - 12 * 60_000;
    // The open page saves its own timer on the way out, so write last.
    window.addEventListener("pagehide", () => {
      localStorage.setItem("timerMode", "standard");
      localStorage.setItem("pomoTime", "120");
      localStorage.setItem("pomoRunning", "1");
      localStorage.setItem("pomoStartTime", String(start));
      localStorage.setItem("pomoSegmentStart", String(start));
      localStorage.setItem("pomoSegments", "[]");
    });
  });
}

test("an unreadable database shows recovery, never the first-time setup", async ({ page }) => {
  await seedProfile(page);
  await page.addInitScript(() => {
    const open = IDBFactory.prototype.open;
    IDBFactory.prototype.open = function (...args: Parameters<IDBFactory["open"]>) {
      if (!(window as typeof window & { databaseWorks?: boolean }).databaseWorks)
        throw new DOMException("Internal error opening backing store", "UnknownError");
      return open.apply(this, args);
    };
  });
  await page.reload();
  await expect(page.getByRole("heading", { name: "Couldn't open your data" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Begin setup", exact: true })).toHaveCount(0);

  await page.evaluate(() => { (window as typeof window & { databaseWorks?: boolean }).databaseWorks = true; });
  await page.getByRole("button", { name: "Try again", exact: true }).click();
  await expect(page.getByRole("button", { name: /Steady project/ }).first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Couldn't open your data" })).toHaveCount(0);
});

test("opening the command palette never swaps the Projects page for its skeleton", async ({ page }) => {
  await seedProfile(page);
  await page.reload();
  await expect(page.getByRole("button", { name: /Steady project/ }).first()).toBeVisible();
  await page.evaluate(() => {
    const main = document.querySelector("main main") ?? document.querySelector("main")!;
    Object.assign(window, { workspace: main });
  });
  await page.keyboard.press("Control+k");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  // The same DOM node: the workspace was never swapped for its skeleton.
  expect(await page.evaluate(() => (window as typeof window & { workspace: Element }).workspace.isConnected)).toBe(true);
});

test("Pause and ask offers to resume without counting the time away", async ({ page }) => {
  await seedProfile(page);
  await page.goto("/focus");
  await closeWhileRunning(page);
  await page.reload();
  const notice = page.getByText("Timer paused when the page closed");
  await expect(notice).toBeVisible();
  await expect(page.getByText("You were away for 10m. That time isn't counted.")).toBeVisible();
  await expect(page.getByRole("timer", { name: "Focus timer", exact: true })).toContainText("02:00");
  await page.getByRole("button", { name: "Resume", exact: true }).last().click();
  await expect(notice).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => localStorage.getItem("pomoRunning"))).toBe("1");
  expect(await page.evaluate(() => Date.now() - Number(localStorage.getItem("pomoStartTime")))).toBeLessThan(150_000);
});

test("Keep running counts the time away, and Pause stays quiet", async ({ page }) => {
  await seedProfile(page, { resumeTimerOnReload: true, offerTimerResume: true });
  await page.goto("/focus");
  await closeWhileRunning(page);
  await page.reload();
  await expect(page.getByRole("timer", { name: "Focus timer", exact: true })).toContainText("12:0");

  await page.goto("/settings#timer");
  const choices = page.getByRole("radiogroup", { name: "When the page reloads" });
  await expect(choices.getByRole("radio", { name: "Keep running" })).toBeChecked();
  await choices.getByRole("radio", { name: "Pause", exact: true }).click();
  await closeWhileRunning(page);
  await page.goto("/focus");
  await expect(page.getByRole("timer", { name: "Focus timer", exact: true })).toContainText("02:00");
  await page.waitForTimeout(800);
  await expect(page.getByText("Timer paused when the page closed")).toHaveCount(0);
});

test.describe("without the offline cache", () => {
  test.use({ serviceWorkers: "block" });
  test("a part that can't be downloaded offers a reload, and the app around it stays", async ({ page }) => {
    await seedProfile(page);
    await page.goto("/focus");
    await expect(page.getByRole("timer", { name: "Focus timer", exact: true })).toBeVisible();
    await page.route("**/_next/static/chunks/**", (route) => route.abort());
    await page.getByRole("button", { name: "Show music", exact: true }).click();
    await expect(page.getByRole("heading", { name: "BIT Focus was updated" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Export backup", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Start timer", exact: true })).toBeVisible();
  });
});
