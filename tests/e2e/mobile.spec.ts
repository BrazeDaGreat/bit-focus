import { test, expect, type Page } from "@playwright/test";

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

interface StoredSession { tag: string; taskUid?: string; startTime: Date; endTime: Date }
interface StoredTask { title: string; completedAt?: Date | null; dueDay?: string | null }

async function seed(page: Page, { features }: { features?: Record<string, boolean> } = {}) {
  await page.goto("/settings");
  await expect(page.getByRole("button", { name: "Begin setup", exact: true })).toBeVisible({ timeout: 30_000 });
  await page.evaluate(async (features) => {
    localStorage.setItem("tag-storage", JSON.stringify({ state: { tag: "Study", savedTags: [{ t: "Study", c: "#4684e8" }, { t: "Reading", c: "#d08a2e" }] }, version: 0 }));
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("BitFocusDB");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const dueDay = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
    const tx = db.transaction(["configuration", "projects", "task_items"], "readwrite");
    tx.objectStore("configuration").put({ name: "Phone tester", uid: "phone", dob: null, webhook: "", currency: "USD", ...(features ? { featureToggles: features } : {}) });
    tx.objectStore("projects").put({ id: 1, uid: "university", title: "University", status: "Active", notes: "", version: "", quickLinks: [], createdAt: now, updatedAt: now });
    const base = { description: "", tags: [], estimateMinutes: 0, priority: 0, createdAt: now, updatedAt: now };
    tx.objectStore("task_items").put({ ...base, id: 1, uid: "someday", title: "Clean photo folder", order: 0 });
    tx.objectStore("task_items").put({ ...base, id: 2, uid: "starred", title: "Draft case study", starredAt: 1, order: 1 });
    tx.objectStore("task_items").put({ ...base, id: 3, uid: "essay", title: "Write essay", projectId: 1, tags: ["Reading"], primaryTag: "Reading", dueDate: today, dueDay, description: "<p>Two pages at most</p>", order: 2 });
    await new Promise<void>((resolve, reject) => { tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error); });
    db.close();
  }, features);
}

async function rows<T>(page: Page, table: string): Promise<T[]> {
  return page.evaluate(async (table) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("BitFocusDB");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    try {
      return await new Promise<never[]>((resolve, reject) => {
        const request = db.transaction(table).objectStore(table).getAll();
        request.onsuccess = () => resolve(request.result as never[]);
        request.onerror = () => reject(request.error);
      });
    } finally { db.close(); }
  }, table) as Promise<T[]>;
}

const clock = (page: Page) => page.getByRole("timer", { name: "Focus timer", exact: true });
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true });

/** Move the page's clock on by this many minutes. */
async function letPass(page: Page, minutes: number) {
  await page.evaluate((ms) => {
    const real = Date.now;
    Date.now = () => real() + ms;
  }, minutes * 60_000);
}

test("opens on the timer, runs a picked task, and saves the session against it", async ({ page }) => {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("console", (message) => { if (message.type() === "error" && /hydrat/i.test(message.text())) problems.push(message.text()); });
  await seed(page);
  await page.goto("/");

  await expect(clock(page)).toHaveText("00:00");
  await expect(page.getByText(/^Good (morning|afternoon|evening)$/)).toHaveCount(0);
  await expect(page.getByRole("navigation", { name: "Primary" }).getByRole("link")).toHaveText(["Timer", "Tasks", "More"]);

  await page.getByRole("button", { name: /^Study/ }).click();
  const picker = page.getByRole("dialog", { name: "What are you focusing on?" });
  await expect(picker.getByRole("list", { name: "Tasks" }).getByRole("button")).toHaveText(["Write essayToday", "Draft case study", "Clean photo folder"]);
  await picker.getByRole("button", { name: /^Write essay/ }).click();
  await expect(picker).toBeHidden();
  await expect(clock(page)).toHaveText("00:00");

  await button(page, "Start").click();
  await expect(page.getByRole("group", { name: "Timer mode" })).toHaveCount(0);
  await expect(button(page, "End & save")).toHaveCount(0);
  await expect(button(page, "Discard session")).toHaveCount(0);
  await letPass(page, 3);
  await expect(clock(page)).toHaveText(/^03:0\d$/);
  await button(page, "Pause").click();
  await expect(page.getByText("Paused", { exact: true })).toBeVisible();
  await button(page, "End & save").click();

  const summary = page.locator("[data-sonner-toast]").filter({ hasText: "Focus session saved" });
  await expect(summary).toHaveCount(1);
  await expect(summary).toContainText("3m");
  await expect(summary).toContainText("Write essay");
  await expect(summary).toContainText("#Reading");
  await expect(summary).toContainText("+0.05 gems");

  await expect.poll(async () => (await rows<StoredSession>(page, "focus")).length).toBe(1);
  const [session] = await rows<StoredSession>(page, "focus");
  expect(session).toMatchObject({ tag: "Reading", taskUid: "essay" });
  expect(Math.round((session.endTime.getTime() - session.startTime.getTime()) / 60_000)).toBe(3);
  // The task stays lined up for another round.
  await expect(clock(page)).toHaveText("00:00");
  await expect(page.getByRole("button", { name: /^Write essay/ })).toBeVisible();
  expect(problems).toEqual([]);
});

test("choosing another task while running saves the first one once", async ({ page }) => {
  await seed(page);
  await page.goto("/projects");
  await button(page, "Start focus on Write essay").click();
  await expect(page).toHaveURL(/\/$/);
  await expect(button(page, "Pause")).toBeVisible();
  await letPass(page, 2);
  await page.getByRole("button", { name: /^Write essay/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: /^Draft case study/ }).click();
  await expect(page.getByRole("button", { name: /^Draft case study/ })).toBeVisible();
  await expect(button(page, "Pause")).toBeVisible();
  await expect.poll(async () => (await rows<StoredSession>(page, "focus")).map((s) => s.taskUid)).toEqual(["essay"]);
  await letPass(page, 2);
  await button(page, "Pause").click();
  await button(page, "End & save").click();
  await expect.poll(async () => (await rows<StoredSession>(page, "focus")).map((s) => s.taskUid)).toEqual(["essay", "starred"]);
});

test("discarding and completing sessions leave the phone controls in place", async ({ page }) => {
  await seed(page);
  await page.evaluate(() => {
    localStorage.setItem("pomodoroSettings", JSON.stringify({ focusDuration: 1, breakDuration: 5 }));
  });
  await page.goto("/");
  await page.clock.install();
  const fullScreen = button(page, "Full screen");
  await expect(fullScreen).toBeVisible();
  const bounds = await fullScreen.boundingBox();
  await button(page, "Start").click();
  await page.clock.fastForward(20_000);
  await button(page, "Pause").click();
  await expect(button(page, "Discard session")).toBeVisible();
  expect(await fullScreen.boundingBox()).toEqual(bounds);
  await button(page, "Discard session").click();
  await expect.poll(() => rows(page, "focus")).toHaveLength(0);
  expect(await fullScreen.boundingBox()).toEqual(bounds);

  await button(page, "Pomodoro").click();
  await button(page, "Start").click();
  await page.clock.fastForward(61_000);
  await expect(button(page, "Skip break")).toBeVisible();
  expect(await fullScreen.boundingBox()).toEqual(bounds);
  const toasts = page.locator("[data-sonner-toast]");
  await expect(toasts).toHaveCount(1);
  await expect(toasts.first()).toContainText("Pomodoro complete");
  await expect(toasts.first()).toContainText("+0.02 gems");
  await button(page, "Skip break").click();
  await expect(button(page, "Start")).toBeVisible();
  expect(await fullScreen.boundingBox()).toEqual(bounds);
});

test("a tag chosen over a task runs without that task", async ({ page }) => {
  await seed(page);
  await page.goto("/projects");
  await button(page, "Start focus on Write essay").click();
  await letPass(page, 2);
  await page.getByRole("button", { name: /^Write essay/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Study", exact: true }).click();
  await letPass(page, 2);
  await button(page, "Pause").click();
  await button(page, "End & save").click();
  await expect.poll(async () => (await rows<StoredSession>(page, "focus")).map((s) => [s.tag, s.taskUid])).toEqual([["Reading", "essay"], ["Study", undefined]]);
});

test("a reload offers to resume on the timer itself, without a toast over it", async ({ page }) => {
  await seed(page);
  await page.goto("/");
  await expect(clock(page)).toBeVisible();
  await page.evaluate(() => {
    const start = Date.now() - 12 * 60_000;
    window.addEventListener("pagehide", () => {
      for (const [key, value] of Object.entries({ timerMode: "standard", pomoTime: "120", pomoRunning: "1", pomoStartTime: start, pomoSegmentStart: start, pomoSegments: "[]" }))
        localStorage.setItem(key, String(value));
    });
  });
  await page.reload();
  await expect(page.getByText(/You were away for 10m; that time isn't counted/)).toBeVisible();
  await expect(clock(page)).toHaveText("02:00");
  await page.waitForTimeout(800);
  await expect(page.locator("[data-sonner-toast]")).toHaveCount(0);
  await button(page, "Resume").click();
  await expect(button(page, "Pause")).toBeVisible();
  await expect(clock(page)).toHaveText(/^02:0\d$/);
});

test("Full screen opens the landscape timer and starts the task on the row", async ({ page }) => {
  await seed(page);
  await page.goto("/");
  await page.getByRole("button", { name: /^Study/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: /^Write essay/ }).click();
  await button(page, "Full screen").click();
  const screen = page.getByRole("dialog", { name: "Landscape timer" });
  await expect(screen).toBeVisible();
  await screen.press("Enter");
  await screen.getByRole("button", { name: "Start", exact: true }).click();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("pomoTask") ?? "null")?.uid)).toBe("essay");
  await screen.getByRole("button", { name: "Exit", exact: true }).click();
  await expect(button(page, "Pause")).toBeVisible();
});

test("changes Pomodoro lengths in a drawer, without leaving the timer", async ({ page }) => {
  await seed(page);
  await page.goto("/");
  await button(page, "Pomodoro").click();
  await page.getByRole("button", { name: /Change lengths/ }).click();
  const drawer = page.getByRole("dialog", { name: "Pomodoro lengths" });
  await drawer.getByRole("button", { name: /^Long 50\/10/ }).click();
  await drawer.getByRole("button", { name: "Decrease focus by 5 minutes" }).click();
  await page.keyboard.press("Escape");
  await expect(drawer).toHaveCount(0);
  await expect(page).toHaveURL(/\/$/);
  await expect(clock(page)).toHaveText("45:00");
  await expect(page.getByRole("button", { name: "45 minutes of focus, 10 minutes of break. Change lengths" })).toBeVisible();
});

test("Settings keeps the open section's tab in view", async ({ page }) => {
  await seed(page);
  await page.goto("/");
  await page.goto("/settings#features");
  const tabs = page.getByRole("navigation", { name: "Settings sections" });
  await expect(tabs.getByRole("button", { name: "Features", exact: true })).toBeInViewport({ ratio: 1 });
  await expect(tabs.getByRole("button", { name: "Profile", exact: true })).not.toBeInViewport();
});

test("adds a task with shorthand, completes it and undoes that", async ({ page }) => {
  await seed(page);
  await page.goto("/projects");
  await expect(page.getByRole("heading", { level: 2 })).toHaveText(["Due", "Starred", "Everything else"]);
  await page.getByLabel("New task title").fill("Call the bank today");
  await expect(page.getByRole("list", { name: "Understood from what you typed" }).getByRole("listitem")).toHaveCount(1);
  await page.getByLabel("New task title").press("Enter");
  await expect(page.getByRole("region", { name: "Due" }).getByRole("button", { name: "Open Call the bank" })).toBeVisible();
  await expect(page.getByLabel("New task title")).toHaveValue("");

  await page.getByRole("checkbox", { name: "Complete Call the bank" }).click();
  await expect(page.getByRole("button", { name: "Open Call the bank" })).toHaveCount(0);
  const stored = async () => (await rows<StoredTask>(page, "task_items")).find((task) => task.title === "Call the bank");
  await expect.poll(async () => !!(await stored())?.completedAt).toBe(true);
  await button(page, "Undo").click();
  await expect(page.getByRole("button", { name: "Open Call the bank" })).toBeVisible();
  expect((await stored())?.completedAt).toBeNull();
});

test("a task opens over the list, and Back returns to it", async ({ page }) => {
  await seed(page);
  await page.goto("/projects");
  await page.getByRole("button", { name: "Open Write essay" }).click();
  const sheet = page.getByRole("dialog", { name: "Task details" });
  await expect(sheet.getByRole("textbox", { name: "Task title" })).toHaveValue("Write essay");
  await expect(sheet.getByRole("textbox", { name: "Task notes" })).toHaveText("Two pages at most");
  await sheet.getByRole("button", { name: "Tomorrow" }).click();
  await expect(sheet.getByRole("heading", { name: /^Due/ })).toHaveText("DueTomorrow");
  await page.goBack();
  await expect(sheet).toHaveCount(0);
  await expect(page).toHaveURL(/\/projects$/);
});

test("reaches Settings from More, and back", async ({ page }) => {
  await seed(page);
  await page.goto("/");
  await page.getByRole("link", { name: "More", exact: true }).click();
  await expect(page.getByRole("heading", { name: "More", exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Settings", exact: true }).click();
  await expect(page.getByRole("banner").getByRole("heading", { name: "Settings", exact: true })).toBeVisible();
  await expect(page).toHaveURL(/\/settings$/);
  await page.getByRole("link", { name: "Back to More" }).click();
  await expect(page).toHaveURL(/\/more$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/settings$/);
});

test("switched-off features leave the tabs, More and the picker", async ({ page }) => {
  await seed(page, { features: { calendar: true, aiChat: false, projects: false, notes: false, rewards: true } });
  await page.goto("/more");
  await expect(page.getByRole("link", { name: "Calendar", exact: true })).toBeVisible();
  for (const name of ["AI chat", "Notes", "Tasks"]) await expect(page.getByRole("link", { name, exact: true })).toHaveCount(0);
  await page.getByRole("link", { name: "Timer", exact: true }).click();
  await page.getByRole("button", { name: /^Study/ }).click();
  const picker = page.getByRole("dialog", { name: "What are you focusing on?" });
  await expect(picker.getByRole("button", { name: "Reading", exact: true })).toBeVisible();
  await expect(picker.getByRole("list", { name: "Tasks" })).toHaveCount(0);
});

test("the timer fits without scrolling, upright and sideways", async ({ page }) => {
  await seed(page);
  for (const [width, height] of [[360, 640], [390, 844], [844, 390]]) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await button(page, "Pomodoro").click();
    await expect(clock(page)).toHaveText("25:00");
    for (const name of ["Start", "Full screen"]) await expect(button(page, name)).toBeInViewport({ ratio: 1 });
    expect((await button(page, "Start").boundingBox())!.height).toBeGreaterThanOrEqual(64);
    // Nothing in the frame that scrolls has anything to scroll to.
    expect(await clock(page).evaluate((el) => {
      for (let node = el.parentElement; node; node = node.parentElement)
        if (/auto|scroll/.test(getComputedStyle(node).overflowY)) return node.scrollHeight - node.clientHeight;
      return 0;
    })).toBe(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await expect(page.getByRole("navigation", { name: "Primary" })).toBeInViewport({ ratio: 1 });
  }
});

test("being offline is said in words", async ({ page, context }) => {
  await seed(page);
  await page.goto("/");
  await expect(clock(page)).toBeVisible();
  await context.setOffline(true);
  await expect(page.getByRole("status").filter({ hasText: "Offline. Everything saves on this phone." })).toBeVisible();
  await context.setOffline(false);
});
