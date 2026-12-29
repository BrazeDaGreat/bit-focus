import { expect, test, type Page } from "@playwright/test";

async function seed(page: Page, focus?: "history" | "short") {
  await page.goto("/calendar");
  await expect(page.getByRole("button", { name: "Begin setup" })).toBeVisible({ timeout: 30000 });
  await page.evaluate(async (focus) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("BitFocusDB");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const tx = db.transaction(["configuration", "timeblocks", "focus", "task_items"], "readwrite");
    tx.objectStore("configuration").put({ name: "Calendar tester", dob: null, currency: "USD", webhook: "" });
    tx.objectStore("timeblocks").put({
      uid: "series", title: "Daily review", tag: "Study", recurrence: { freq: "daily" },
      taskUid: "task", projectUid: "project",
      startTime: new Date(2026, 9, 1, 13, 15), endTime: new Date(2026, 9, 1, 14, 30),
    });
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    yesterday.setHours(10, 0, 0, 0);
    if (focus === "short") {
      for (const minute of [57, 24, 11, 0]) {
        const startTime = new Date(2026, 9, 26, 10, minute);
        tx.objectStore("focus").add({ tag: "Luminate", startTime, endTime: new Date(+startTime + 3 * 60000) });
      }
    }
    if (focus === "history") {
      const addFocus = (tag: string, minutes: number, daysAgo: number) => {
        const startTime = new Date(yesterday);
        startTime.setDate(startTime.getDate() - daysAgo + 1);
        tx.objectStore("focus").add({ tag, startTime, endTime: new Date(+startTime + minutes * 60000) });
      };
      tx.objectStore("task_items").put({
        id: 1, uid: "task", title: "Publish notes", tags: [], description: "", projectId: 1, order: 0,
        estimateMinutes: 45, priority: 1, createdAt: yesterday, updatedAt: yesterday, completedAt: yesterday,
      });
      addFocus("Study", 45, 1);
      addFocus("", 15, 1);
      for (const daysAgo of [7, 14, 21, 28, 56]) addFocus("Reading", 60, daysAgo);
    }
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  }, focus);
}

test("short focus sessions share a block but keep their own times and edits", async ({ page }) => {
  await seed(page, "short");
  for (const view of ["week", "day"]) {
    await page.goto(`/calendar?view=${view}&date=2026-10-26`);
    const block = page.locator(".calendar-session");
    await expect(block).toHaveCount(1);
    await expect(block.locator(".calendar-time")).toHaveText("10:00 AM");
    await expect(block.locator(".calendar-end")).toHaveText("11:00 AM");
    await expect(page.getByLabel("Focus review")).toContainText("12m");
  }
  await page.locator(".calendar-session").click();
  await page.getByRole("menuitem", { name: /10:11–10:14 AM/ }).click();
  await expect(page.locator("#edit-startMinute")).toHaveValue("11");
  await expect(page.locator("#edit-minutes")).toHaveValue("3");
});

test("narrow week blocks show both times on separate lines when tall enough", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await seed(page, "short");
  await page.goto("/calendar?view=week&date=2026-10-26");
  for (const [selector, from, to] of [
    ['[data-occurrence-key="series:2026-10-26"]', "1:15 PM", "2:30 PM"],
    [".calendar-session .calendar-entry", "10:00 AM", "11:00 AM"],
  ]) {
    const block = page.locator(selector);
    await expect(block.locator(".calendar-time")).toHaveText(from);
    await expect(block.locator(".calendar-end")).toHaveText(to);
    const bounds = (await block.boundingBox())!;
    const start = (await block.locator(".calendar-time").boundingBox())!;
    const end = (await block.locator(".calendar-end").boundingBox())!;
    expect(end.y).toBeGreaterThan(start.y);
    expect(end.x + end.width).toBeLessThanOrEqual(bounds.x + bounds.width + 1);
    expect(end.y + end.height).toBeLessThanOrEqual(bounds.y + bounds.height + 1);
    expect(await block.locator(".calendar-end").evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  }
});

test("plan an untagged overnight block with the custom calendar", async ({ page }) => {
  await seed(page);
  await page.goto("/calendar?view=day&date=2026-10-26");
  await page.locator(".rbc-day-slot .rbc-time-slot").nth(40).click({ button: "right" });
  await page.getByRole("menuitem", { name: "New block here" }).click();
  await expect(page.locator("#block-tag")).toHaveText("No tag");
  await page.locator("#block-start-date").click();
  await page.locator('[data-slot="calendar"] button[data-selected-single="true"]').click();
  await page.locator("#block-title").fill("Wind down");
  await page.locator("#block-start-time").fill("23:30");
  await page.locator("#block-end-time").fill("00:15");
  await page.getByRole("button", { name: "Daily", exact: true }).click();
  await page.locator("#block-until").click();
  await page.locator('[data-slot="calendar"] button').filter({ hasText: /^28$/ }).click();
  await expect(page.locator("#block-until")).toHaveText("Oct 28, 2026");
  await page.getByRole("button", { name: "Create block" }).click();
  await expect(page.getByText("Block planned", { exact: true })).toBeVisible();
  await page.reload();
  await page.locator("[data-occurrence-key]").filter({ hasText: "Wind down" }).click({ button: "right" });
  await page.getByRole("menuitem", { name: "Create manual focus session" }).click();
  await expect(page.locator("#manual-tag")).toHaveValue("");
  await expect(page.locator("#manual-minutes")).toHaveValue("45");
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.locator(".calendar-session")).toHaveCount(0);
});

test("log a repeating block from its selected date and keep the planned series", async ({ page }) => {
  await seed(page);
  await page.goto("/calendar?view=day&date=2026-10-26");
  const block = page.locator('[data-occurrence-key="series:2026-10-26"]');
  await block.click();
  await page.getByRole("button", { name: "Create manual focus session" }).click();
  await expect(page.locator("#manual-tag")).toHaveValue("Study");
  await expect(page.locator("#manual-startDate")).toHaveValue("2026-10-26");
  await expect(page.locator("#manual-startHour")).toHaveValue("1");
  await expect(page.locator("#manual-startMinute")).toHaveValue("15");
  await expect(page.locator("#manual-minutes")).toHaveValue("75");
  await page.getByRole("button", { name: "Choose start date from calendar" }).click();
  await page.locator('[data-slot="calendar"] button[data-selected-single="true"]').click();
  await page.getByRole("button", { name: "Add session", exact: true }).click();
  await expect(page.locator(".calendar-session")).toHaveCount(1);
  await expect(block).toBeVisible();
  const session = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve) => {
      const request = indexedDB.open("BitFocusDB");
      request.onsuccess = () => resolve(request.result);
    });
    const rows = await new Promise<Record<string, unknown>[]>((resolve) => {
      const request = db.transaction("focus").objectStore("focus").getAll();
      request.onsuccess = () => resolve(request.result);
    });
    db.close();
    const row = rows.find((entry) => entry.taskUid === "task");
    return row && { project: row.projectUid, hour: (row.startTime as Date).getHours() };
  });
  expect(session).toEqual({ project: "project", hour: 13 });
});

test("type a precise start date when adding a manual focus session", async ({ page }) => {
  await seed(page);
  await page.goto("/focus");
  await page.getByRole("button", { name: "Add manual", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Add session manually" });
  const startDate = dialog.getByRole("textbox", { name: "Start date" });
  const addSession = dialog.getByRole("button", { name: "Add session", exact: true });

  await startDate.fill("2024-02-30");
  await addSession.click();
  await expect(startDate).toHaveAccessibleDescription("Enter a valid date in YYYY-MM-DD format");
  await expect(startDate).toBeFocused();

  await startDate.fill("2024-02-28");
  await dialog.getByRole("button", { name: "Choose start date from calendar" }).click();
  const calendar = page.locator('[data-slot="calendar"]');
  await expect(calendar.locator('button[data-selected-single="true"]')).toHaveText("28");
  await calendar.getByRole("button", { name: "Thursday, February 29th, 2024", exact: true }).click();
  await expect(startDate).toHaveValue("2024-02-29");

  await startDate.fill("2020-02-29");
  await addSession.click();
  await expect(dialog).toBeHidden();
  await page.goto("/calendar?view=day&date=2020-02-29");
  await expect(page.locator(".calendar-session")).toHaveCount(1);
});

test("remove a block tag and log untagged time on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await seed(page);
  await page.goto("/calendar?view=day&date=2026-10-26");
  await page.locator("[data-occurrence-key]").click();
  await page.locator("#block-tag").click();
  await page.getByRole("button", { name: "No tag", exact: true }).click();
  await page.getByRole("button", { name: "Save changes" }).click();
  await page.getByRole("button", { name: "Only this one" }).click();
  await expect(page.getByText("Block updated")).toBeVisible();
  await page.reload();
  await page.locator("[data-occurrence-key]").click();
  await expect(page.locator("#block-tag")).toHaveText("No tag");
  await page.getByRole("button", { name: "Create manual focus session" }).click();
  await expect(page.locator("#manual-tag")).toHaveValue("");
  await page.getByRole("button", { name: "Add with" }).click();
  const session = page.getByLabel("Focus session: Untagged");
  await expect(session).toBeVisible();
  await session.click();
  await expect(page.locator("#edit-tag")).toHaveValue("");
  await page.locator("#edit-startDate").click();
  await page.locator('[data-slot="calendar"] button[data-selected-single="true"]').click();
  await expect(page.locator("#edit-startDate")).toHaveText("Oct 26, 2026");
});

async function openTabletStats(page: Page) {
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Stats" }).click();
  await expect(page.getByRole("heading", { name: "Stats", exact: true })).toBeVisible();
}

test("review focus shares and manage saved tags on desktop and tablet", async ({ page }) => {
  await seed(page, "history");
  await page.goto("/");
  const panel = page.locator("section").filter({ has: page.getByRole("heading", { name: "Where the time went" }) });
  await expect(panel.getByText("1h", { exact: true })).toBeVisible();
  await expect(panel.getByRole("listitem").first()).toHaveText("Study45m75%");
  await expect(panel.getByRole("listitem").last()).toHaveText("Untagged15m25%");
  const range = panel.getByRole("combobox");
  for (const [label, total] of [
    ["Last 2 weeks", "2h"], ["Last 3 weeks", "3h"], ["Last 4 weeks", "4h"],
    ["Last 8 weeks", "5h"], ["Last 7 days", "1h"],
  ]) {
    await range.click();
    await page.getByRole("option", { name: label, exact: true }).click();
    await expect(range).toHaveText(label);
    await expect(panel.getByText(total, { exact: true }).first()).toBeVisible();
    if (label === "Last 8 weeks") await expect(panel.getByRole("listitem").first()).toHaveText("Reading4h80%");
  }
  await panel.getByRole("button", { name: "Manage tags" }).click();
  const dialog = page.getByRole("dialog", { name: "Manage tags" });
  await dialog.getByLabel("Tag name").fill("Study");
  await dialog.getByRole("button", { name: "Add tag" }).click();
  await dialog.getByLabel("Tag name").fill(" study ");
  await expect(dialog.getByRole("button", { name: "Add tag" })).toBeDisabled();
  await dialog.getByLabel("Tag name").clear();
  const goal = dialog.getByLabel("Weekly goal for Study");
  await goal.fill("90m");
  await goal.press("Enter");
  await expect(goal).toHaveValue("1h 30m");
  await dialog.getByRole("button", { name: "Close" }).click();
  await openTabletStats(page);
  await panel.getByRole("button", { name: "Manage tags" }).click();
  await expect(goal).toHaveValue("1h 30m");
  await dialog.getByLabel("Remove Study").click();
  await dialog.getByRole("button", { name: "Remove tag" }).click();
  await expect(goal).toHaveCount(0);
});

test("birth date allows a year jump, save and clearing without submitting", async ({ page }) => {
  await seed(page);
  await page.goto("/settings#profile");
  await expect(page.locator("#settings-name")).toHaveValue("Calendar tester");
  const dob = page.locator("#settings-dob");
  await dob.click();
  await page.getByRole("combobox", { name: "Choose the Year" }).click();
  await page.getByRole("option", { name: "1996", exact: true }).click();
  await page.getByRole("combobox", { name: "Choose the Month" }).click();
  await page.getByRole("option", { name: "Feb", exact: true }).click();
  await page.locator('[data-slot="calendar"] td:not(.rdp-outside) button').filter({ hasText: /^29$/ }).click();
  await expect(dob).toHaveText("Feb 29, 1996");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByText("Profile saved.")).toBeVisible();
  await page.reload();
  await expect(dob).toHaveText("Feb 29, 1996");
  await dob.click();
  await page.getByRole("button", { name: "Clear date" }).click();
  await expect(dob).toHaveText("Choose date");
  await expect(page.getByRole("button", { name: "Save profile" })).toBeEnabled();
});

test("daily focus and weekly review keep independent time windows", async ({ page }) => {
  await seed(page, "history");
  await page.goto("/");
  const card = (name: string) => page.locator("section").filter({ has: page.getByRole("heading", { name, exact: true }) });
  const daily = card("Daily focus");
  const tags = card("Where the time went");
  const weekly = card("Week in review");
  await expect(daily.getByRole("combobox")).toHaveText("Last 4 weeks");
  await expect(daily.getByText("9m", { exact: true })).toBeVisible();  await expect(daily.getByText("Days focused").locator("..")).toContainText("4 / 28");
  await expect(daily.locator(".recharts-surface").first()).toBeVisible();
  await daily.getByRole("combobox").click();
  await page.getByRole("option", { name: "Last 2 weeks" }).click();
  await expect(daily.getByText("Days focused").locator("..")).toContainText("2 / 14");
  await expect(tags.getByRole("combobox")).toHaveText("Last 7 days");
  await expect(weekly.getByText("30m", { exact: true })).toBeVisible();
  await weekly.getByRole("button", { name: "Completed tasks" }).click();
  await expect(weekly.getByText("Publish notes")).toBeVisible();
  await openTabletStats(page);
  for (const panel of [daily, tags, weekly]) {
    expect(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBeTruthy();
  }
});

test("Consistency selects a day, navigates years and opens the local Calendar date", async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 12, 12));
  await seed(page, "history");
  await page.goto("/");
  const panel = page.locator("section").filter({ has: page.getByRole("heading", { name: "Consistency", exact: true }) });
  const day = (date: string) => panel.locator(`[data-day="${date}"]`);
  await expect(day("2026-12-12")).toHaveAttribute("aria-current", "date");
  await expect(panel.getByText("Active days").locator("..")).toContainText("6 / 346");
  await expect(panel.locator("[data-day]")).toHaveCount(365);
  await day("2026-12-11").click();
  await expect(panel.getByText("2 sessions")).toBeVisible();
  await expect(panel.locator('[aria-live="polite"]').filter({ hasText: "2 sessions" })).toContainText("1h");
  const bounds = await panel.boundingBox();
  const lastDay = await day("2026-12-31").boundingBox();
  expect(lastDay!.x + lastDay!.width).toBeGreaterThan(bounds!.x + bounds!.width - 40);
  await day("2026-12-11").press("ArrowLeft");
  await expect(day("2026-12-04")).toBeFocused();
  await expect(panel.getByText("0 sessions")).toBeVisible();
  await panel.getByLabel("Previous year").click();
  await expect(panel.getByText("Longest streak")).toBeVisible();
  await expect(panel.getByText(/No focus recorded in 2025/)).toBeVisible();
  await openTabletStats(page);
  await panel.getByLabel("Previous year").click();
  await panel.getByLabel("Next year").click();
  await expect(panel.getByLabel("Next year")).toBeDisabled();
  await expect(day("2026-12-12")).toBeInViewport();
  await day("2026-12-11").click();
  await expect(panel.getByText("2 sessions")).toBeVisible();
  expect(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBeTruthy();
  await expect(day("2026-12-11")).toHaveAttribute("aria-pressed", "true");
  await panel.getByRole("link", { name: "Open in Calendar" }).click();
  await expect(page).toHaveURL(/calendar\?view=day&date=2026-12-11/);
  await expect(page.getByRole("heading", { name: "Fri, Dec 11, 2026" })).toBeVisible();
});
