import { test, expect, type Page } from "@playwright/test";

async function seedWorkspace(page: Page, withAI = false) {
  await page.goto("/projects");
  await page.waitForFunction(async () =>
    (await indexedDB.databases()).some(
      (db) => db.name === "BitFocusDB" && (db.version || 0) >= 130,
    ),
  );
  await expect(
    page.getByRole("button", { name: "Begin setup", exact: true }),
  ).toBeVisible();
  await page.evaluate(async (withAI) => {
    localStorage.setItem(
      "tag-storage",
      JSON.stringify({
        state: {
          tag: "Work",
          savedTags: [
            { t: "Work", c: "#4684e8" },
            { t: "Personal", c: "#bc63cf" },
            { t: "Lumunate", c: "#35a875" },
          ],
        },
        version: 0,
      }),
    );
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("BitFocusDB");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const now = new Date();
    const due = new Date(now);
    due.setHours(0, 0, 0, 0);
    const stores = [
      "ai_config",
      "configuration",
      "projects",
      "milestones",
      "issues",
      "task_items",
      "focus",
      "timeblocks",
    ];
    const tx = db.transaction(stores, "readwrite");
    if (withAI) tx.objectStore("ai_config").put({
      key: "default", baseUrl: "https://example.com/v1", apiKey: "test",
      defaultModelId: "test-model", customPrompt: "", customContextEnabled: false,
    });
    if (withAI) ["University", "Lumunate"].forEach((title, index) => {
      tx.objectStore("projects").put({
        id: index + 2, uid: title, title, status: "Active", notes: "", version: "",
        quickLinks: [], createdAt: now, updatedAt: now,
      });
    });
    tx.objectStore("configuration").put({
      name: "Task tester",
      uid: "test-profile",
      dob: null,
      webhook: "",
      currency: "USD",
      sendWebhookUpdates: false,
    });
    tx.objectStore("projects").put({
      id: 1,
      uid: "test-project",
      title: "Website",
      status: "Active",
      notes: "A focused project",
      version: "1.0",
      quickLinks: [],
      createdAt: now,
      updatedAt: now,
    });
    tx.objectStore("milestones").put({
      id: 1,
      uid: "test-milestone",
      projectId: 1,
      title: "Launch",
      status: "Paid",
      budget: 250,
      createdAt: now,
      updatedAt: now,
    });
    tx.objectStore("issues").put({
      id: 1,
      uid: "test-issue",
      milestoneId: 1,
      title: "Existing issue",
      label: "Feature",
      description: "Preserve these notes",
      status: "Open",
      dueDate: due,
      createdAt: now,
      updatedAt: now,
    });
    const day = `${due.getFullYear()}-${String(due.getMonth() + 1).padStart(2, "0")}-${String(due.getDate()).padStart(2, "0")}`;
    tx.objectStore("task_items").put({
      id: 5,
      uid: "test-task",
      projectId: 1,
      title: "Review copy",
      tags: ["Work"],
      primaryTag: "Work",
      description: "",
      estimateMinutes: 45,
      priority: 2,
      order: 5,
      dueDate: due,
      dueDay: day,
      createdAt: now,
      updatedAt: now,
    });
    tx.objectStore("focus").put({
      id: 1,
      uid: "test-session",
      taskUid: "test-task",
      projectUid: "test-project",
      tag: "Work",
      startTime: new Date(now.getTime() - 30 * 60000),
      endTime: now,
    });
    tx.objectStore("timeblocks").put({
      id: 1,
      uid: "test-block",
      taskUid: "test-task",
      projectUid: "test-project",
      tag: "Work",
      title: "Review copy",
      startTime: new Date(now.getTime() + 60000),
      endTime: new Date(now.getTime() + 31 * 60000),
    });
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  }, withAI);
  await page.goto("/projects?project=all");
  await expect(
    page.getByRole("banner").getByRole("heading", { name: "Projects", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Review copy", { exact: true }).first(),
  ).toBeVisible();
}

test("brain dump jumps to invalid drafts and confirms existing titles before adding", async ({ page }) => {
  await page.route("**/api/models", route => route.fulfill({ json: { models: [] } }));
  await page.route("**/api/task-drafts", route => route.fulfill({ json: { tasks: [
    { title: "Check links" }, { title: "Review copy" },
  ] } }));
  await seedWorkspace(page, true);
  await page.goto("/projects?project=1");
  await page.getByRole("button", { name: "Brain dump" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Brain dump text").fill("check links and review copy");
  await dialog.getByRole("button", { name: "Draft tasks" }).click();
  const estimate = dialog.getByLabel("Task 2 estimate");
  await estimate.fill("oops");
  await expect(estimate).toHaveAttribute("aria-invalid", "true");
  await dialog.getByRole("button", { name: "Go to first issue" }).click();
  await expect(estimate).toBeFocused();
  await estimate.fill("45m");
  await expect(dialog.getByText(/1 draft matches an existing task title/)).toBeVisible();
  await dialog.getByRole("button", { name: "Add 2 tasks" }).click();
  await dialog.getByRole("button", { name: "Add anyway" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("button", { name: "Open Review copy", exact: true })).toHaveCount(2);
});

test("brain dump reviews, edits and saves only selected tasks in the current project", async ({ page }) => {
  await page.route("**/api/models", (route) => route.fulfill({ json: { models: [{ id: "test-model" }] } }));
  const requests: Record<string, unknown>[] = [];
  await page.route("**/api/task-drafts", (route) => {
    requests.push(route.request().postDataJSON());
    if (requests.length === 1)
      return route.fulfill({ status: 502, json: { error: "Try again." } });
    return route.fulfill({ json: { tasks: [
      { title: "Send quote", notes: "Include VAT", tags: ["Work", "Invented"], day: "2027-04-21", time: "14:30" },
      { title: "Skip this" },
      { title: "Call Noor", notes: "Ask for logo", tags: ["Work"] },
    ] } });
  });
  await seedWorkspace(page, true);
  await page.goto("/projects?project=1");
  const source = "send quote and call Noor";
  await page.getByLabel("New task title").fill(source);
  await page.getByRole("button", { name: "Brain dump" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel("Brain dump text")).toHaveValue(source);
  await expect(dialog.getByLabel("Task project")).toHaveText("Website");
  await dialog.getByRole("button", { name: "Draft tasks" }).click();
  await expect(dialog.getByRole("alert")).toHaveText("Try again.");
  await expect(dialog.getByLabel("Brain dump text")).toHaveValue(source);
  await dialog.getByLabel("Brain dump text").press("Control+Enter");
  await expect(dialog.getByLabel("Task 1 notes")).toHaveValue("Include VAT");
  expect(requests[1]).toEqual({ baseUrl: "https://example.com/v1", apiKey: "test", modelId: "test-model", text: source, today: expect.any(String), availableTags: ["Work", "Personal", "Lumunate"] });
  await dialog.getByLabel("Task 1 title").fill("Send revised quote");
  await dialog.getByLabel("Task 1 notes").fill("<header> & VAT");
  await dialog.getByRole("button", { name: "Task 1 tags: Work", exact: true }).click();
  const workTag = page.getByRole("menuitemcheckbox", { name: "Work", exact: true });
  await expect(workTag).toBeChecked();
  await page.getByRole("menuitemcheckbox", { name: "Personal", exact: true }).click();
  await workTag.click();
  await page.keyboard.press("Escape");
  await expect(dialog.getByRole("button", { name: "Task 1 tags: Personal", exact: true })).toBeVisible();
  await dialog.getByLabel("Include task 2").click();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await page.getByRole("button", { name: "Brain dump" }).click();
  await expect(dialog.getByLabel("Task 1 title")).toHaveValue("Send revised quote");
  await expect(dialog.getByRole("button", { name: "Task 1 time: 2:30 PM" })).toBeVisible();
  await dialog.getByRole("button", { name: "Task 1 time: 2:30 PM" }).click();
  await page.getByLabel("Hour", { exact: true }).fill("12");
  await page.getByLabel("Minute", { exact: true }).fill("00");
  await page.getByRole("button", { name: "AM", exact: true }).click();
  await page.getByRole("button", { name: "Set time" }).click();
  await dialog.getByRole("button", { name: "Task 1 time: 12:00 AM" }).click();
  await page.getByRole("button", { name: "PM", exact: true }).click();
  await page.getByRole("button", { name: "Set time" }).click();
  await dialog.getByRole("button", { name: "Task 1 time: 12:00 PM" }).click();
  await page.getByLabel("Hour", { exact: true }).fill("9");
  await page.getByLabel("Minute", { exact: true }).fill("15");
  await page.getByRole("button", { name: "AM", exact: true }).click();
  await page.getByRole("button", { name: "Set time" }).click();
  await expect(dialog.getByRole("button", { name: "Task 1 time: 9:15 AM" })).toBeVisible();
  await dialog.getByRole("button", { name: "Add deadline to task 3" }).click();
  await dialog.getByRole("button", { name: "Task 3 deadline: Add date" }).click();
  const today = await page.evaluate(() => new Date().toLocaleDateString());
  await page.locator(`[data-day="${today}"]`).click();
  const deadline = await dialog.getByRole("button", { name: /^Task 3 deadline:/ }).getAttribute("aria-label");
  await dialog.getByRole("button", { name: "Back" }).click();
  await dialog.getByRole("button", { name: "Review tasks" }).click();
  await expect(dialog.getByRole("button", { name: deadline! })).toBeVisible();
  expect(requests).toHaveLength(2);
  await page.screenshot({ path: "test-results/brain-dump.png", animations: "disabled" });
  await dialog.getByRole("button", { name: "Add 2 tasks" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByLabel("New task title")).toHaveValue("");
  await page.reload();
  await expect(page.getByRole("button", { name: "Open Call Noor", exact: true })).toContainText("Work");
  await expect(page.getByRole("button", { name: "Open Skip this" })).toHaveCount(0);
  await page.getByRole("button", { name: "Open Send revised quote", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Task notes", exact: true })).toHaveText("<header> & VAT");
  const tags = page.getByRole("group", { name: "Task tags" });
  await expect(tags.getByRole("button", { name: "Personal", pressed: true })).toBeVisible();
  await expect(tags.getByRole("button", { name: "Work", pressed: false })).toBeVisible();
});

test("brain dump applies a saved heading tag to every draft and respects review edits", async ({ page }, testInfo) => {
  await page.addInitScript(() => localStorage.setItem("theme", "pastel-green-dark"));
  await page.route("**/api/models", route => route.fulfill({ json: { models: [] } }));
  await page.route("**/api/task-drafts", route => route.fulfill({ json: { tasks: [
    { title: "Task A", project: "Lumunate", tags: [] },
    { title: "Task B", project: "Lumunate (All due today)" },
    { title: "Task C" },
  ] } }));
  await seedWorkspace(page, true);
  const title = page.getByLabel("New task title");
  const runway = page.getByRole("region", { name: "Deadline runway" });
  await expect(title).toBeVisible();
  expect((await title.boundingBox())!.y).toBeLessThan((await runway.boundingBox())!.y);
  await page.screenshot({ path: testInfo.outputPath("projects.png"), animations: "disabled" });
  await page.getByRole("button", { name: "Brain dump" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Brain dump text").fill("Lumunate (All due today):\n- Task A\n- Task B\n- Task C");
  await dialog.getByRole("button", { name: "Draft tasks" }).click();
  await expect(dialog.getByLabel("Task project")).toHaveText("Lumunate");
  await expect(dialog.getByRole("button", { name: /^Task \d tags: Lumunate$/ })).toHaveCount(3);
  await dialog.getByRole("button", { name: "Task 3 tags: Lumunate" }).click();
  await page.getByRole("menuitemcheckbox", { name: "Lumunate", exact: true }).click();
  await page.keyboard.press("Escape");
  await dialog.getByRole("button", { name: "Add 3 tasks" }).click();
  await expect(dialog).toBeHidden();
  await page.goto("/projects?project=3");
  const today = page.getByRole("region", { name: "Today", exact: true });
  for (const name of ["Open Task A", "Open Task B"]) {
    await expect(today.getByRole("button", { name, exact: true })).toContainText("Lumunate");
  }
  const edited = today.getByRole("button", { name: "Open Task C", exact: true });
  await expect(edited).toBeVisible();
  await expect(edited).not.toContainText("Lumunate");
});

test("brain dump saves project headings, shorthand deadlines and estimates in one batch", async ({ page }) => {
  await page.route("**/api/models", (route) => route.fulfill({ json: { models: [] } }));
  await page.route("**/api/task-drafts", (route) => route.fulfill({ json: { tasks: [
    { project: "University", title: "Do X", day: "tmr", estimateMinutes: 180 },
    { project: "university", title: "Do Y", day: "25th" },
    { project: "Lumunate", title: "Do Z", day: "tomorrow", estimateMinutes: 60 },
  ] } }));
  await seedWorkspace(page, true);
  await page.goto("/projects?project=2");
  await page.getByRole("button", { name: "Brain dump" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Brain dump text").fill("University:\n- DO X (tmr) will take around 3h\n- Do Y (25th)\n\nLumunate:\n- Do Z tmr around 1h");
  await dialog.getByRole("button", { name: "Draft tasks" }).click();
  await expect(dialog.getByLabel("Task project")).toHaveText(["University", "Lumunate"]);
  await expect(dialog.getByLabel("Task 1 estimate")).toHaveValue("3h");
  await expect(dialog.getByLabel("Task 3 estimate")).toHaveValue("1h");
  await expect(dialog.getByRole("button", { name: /^Task 2 deadline:.*25/ })).toBeVisible();
  await page.screenshot({ path: "test-results/brain-dump-projects.png", animations: "disabled" });
  await dialog.getByRole("button", { name: "Add 3 tasks" }).click();
  await expect(page.getByRole("heading", { name: "All tasks" })).toBeVisible();
  const saved = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve) => {
      const request = indexedDB.open("BitFocusDB");
      request.onsuccess = () => resolve(request.result);
    });
    const request = db.transaction("task_items").objectStore("task_items").getAll();
    const rows = await new Promise<Array<{ title: string; projectId: number; estimateMinutes: number; dueDay: string }>>((resolve) => {
      request.onsuccess = () => resolve(request.result);
    });
    db.close();
    return rows.filter((row) => row.title.startsWith("Do ")).map((row) => [row.title, row.projectId, row.estimateMinutes, row.dueDay]);
  });
  expect(saved).toEqual([
    ["Do X", 2, 180, expect.any(String)], ["Do Y", 2, 0, expect.stringMatching(/-25$/)], ["Do Z", 3, 60, saved[0][3]],
  ]);
});

test("brain dump requires a choice for unmatched headings and keeps unheaded tasks in the default project", async ({ page }) => {
  await page.route("**/api/models", (route) => route.fulfill({ json: { models: [] } }));
  await page.route("**/api/task-drafts", (route) => route.fulfill({ json: { tasks: [
    { title: "Check links" }, { project: "Uni", title: "Read paper" },
  ] } }));
  await seedWorkspace(page, true);
  await page.goto("/projects?project=1");
  await page.getByRole("button", { name: "Brain dump" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Brain dump text").fill("Check links\nUni:\nRead paper");
  await dialog.getByRole("button", { name: "Draft tasks" }).click();
  const save = dialog.getByRole("button", { name: "Add 2 tasks" });
  await expect(save).toBeDisabled();
  await expect(dialog.getByLabel("Task project")).toHaveText(["Website", "Choose project"]);
  await dialog.getByRole("region", { name: "Uni", exact: true }).getByLabel("Task project").click();
  await page.getByRole("menuitemradio", { name: "University" }).click();
  await dialog.getByLabel("Task 2 estimate").fill("1h 30m");
  await expect(dialog.getByLabel("Task project")).toHaveText(["Website", "University"]);
  await save.click();
  await expect(page.getByRole("heading", { name: "All tasks" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Open Read paper", exact: true })).toBeVisible();
});

test("phone brain dump keeps the action visible for dozens of tasks", async ({ page }) => {
  await page.route("**/api/models", (route) => route.fulfill({ json: { models: [] } }));
  await page.route("**/api/task-drafts", (route) => route.fulfill({ json: {
    tasks: Array.from({ length: 35 }, (_, i) => ({ title: `Write section ${i + 1}`, notes: "Use the latest figures from the report." })),
  } }));
  await seedWorkspace(page, true);
  await page.setViewportSize({ width: 375, height: 740 });
  await page.getByRole("button", { name: "Brain dump" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Brain dump text").fill("write all the sections");
  await dialog.getByRole("button", { name: "Draft tasks" }).click();
  const save = dialog.getByRole("button", { name: "Add 35 tasks" });
  await expect(save).toBeInViewport({ ratio: 1 });
  await dialog.getByRole("button", { name: "Task 1 tags: Add tags", exact: true }).click();
  await page.getByRole("menuitemcheckbox", { name: "Work", exact: true }).click();
  await page.keyboard.press("Escape");
  await expect(dialog.getByRole("button", { name: "Task 1 tags: Work", exact: true })).toBeVisible();
  await dialog.getByLabel("Task 35 title").scrollIntoViewIfNeeded();
  await expect(dialog.getByLabel("Task 35 title")).toBeInViewport();
  await expect(save).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: "test-results/brain-dump-mobile.png", animations: "disabled" });
  await save.click();
  await expect(page.getByRole("button", { name: "Open Write section 35", exact: true })).toBeVisible();
});

test("project checkboxes preview completion on hover and keep a tick until reopened", async ({ page }, testInfo) => {
  await page.addInitScript(() => localStorage.setItem("theme", "pastel-green-dark"));
  await seedWorkspace(page);
  const complete = page.getByRole("button", { name: "Complete Review copy", exact: true });
  const fill = () => complete.evaluate((button) => getComputedStyle(button).backgroundColor);
  const empty = await fill();
  await page.getByRole("button", { name: "Open Review copy", exact: true }).focus();
  await page.keyboard.press("Shift+Tab");
  await expect(complete).toBeFocused();
  await expect.poll(fill).not.toBe(empty);
  await page.keyboard.press("Tab");
  await expect.poll(fill).toBe(empty);
  await complete.hover();
  await expect.poll(fill).not.toBe(empty);
  await expect(complete.locator("svg")).toHaveCSS("opacity", "0");
  await complete.click();
  await page.getByRole("button", { name: /^Completed/ }).click();
  const reopen = page.getByRole("button", { name: "Reopen Review copy", exact: true });
  await expect(reopen).toHaveAttribute("aria-pressed", "true");
  await expect(reopen.locator("svg")).toHaveCSS("opacity", "1");
  await page.getByRole("button", { name: "Complete Existing issue", exact: true }).hover();
  await page.screenshot({ path: testInfo.outputPath("task-checkboxes.png"), animations: "disabled" });
  await reopen.click();
  await expect(complete).toHaveAttribute("aria-pressed", "false");
  await expect(complete.locator("svg")).toHaveCSS("opacity", "0");
});

test("desktop task flow, migration, focus, calendar, and weekly review", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await seedWorkspace(page);
  await expect(page.getByText("Existing issue", { exact: true })).toBeVisible();
  await page.getByLabel("New task title").fill("Ship new task flow");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.getByLabel("New task title")).toHaveValue("");
  await page
    .getByRole("button", { name: "Open Ship new task flow", exact: true })
    .click();
  await expect(page.getByLabel("Task title", { exact: true })).toHaveValue(
    "Ship new task flow",
  );
  await page.getByLabel("Task project", { exact: true }).click();
  await page.screenshot({
    path: "test-results/tasks-project-picker.png",
    animations: "disabled",
  });
  await page.getByRole("menuitemradio", { name: "Website" }).click();
  await expect(page.getByLabel("Task project", { exact: true })).toHaveText(
    "Website",
  );
  await page.getByRole("button", { name: "Task deadline", exact: true }).click();
  await page.screenshot({
    path: "test-results/tasks-deadline-picker.png",
    animations: "disabled",
  });
  await page.getByRole("button", { name: /^Today \(/ }).click();
  await expect(page.getByRole("button", { name: "Task deadline", exact: true })).toHaveText(
    "Today",
  );
  await page.getByRole("button", { name: "1h", exact: true }).click();
  const detail = page.getByRole("dialog");
  await detail.getByRole("button", { name: "High", exact: true }).click();
  await detail.getByRole("button", { name: "Work", exact: true }).click();
  await detail.getByRole("button", { name: "Personal", exact: true }).click();
  await page.getByRole("textbox", { name: "Task notes", exact: true }).fill("Keep important notes");
  await page.screenshot({
    path: "test-results/tasks-desktop.png",
    fullPage: true,
    animations: "disabled",
  });
  await page.getByRole("button", { name: "Close task details" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: /^Website/ }).click();
  await expect(page.getByRole("heading", { name: "Website" })).toBeVisible();
  await expect(
    page.getByText("Ship new task flow", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Start focus on Ship new task flow" })
    .click();
  await expect(
    page.getByRole("button", { name: "Pause timer", exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Website" })).toBeVisible();
  await expect(
    page.getByText("Ship new task flow", { exact: true }).first(),
  ).toBeVisible();
  const saved = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve) => {
      const r = indexedDB.open("BitFocusDB");
      r.onsuccess = () => resolve(r.result);
    });
    const rows = await new Promise<
      Array<{
        title: string;
        tags: string[];
        estimateMinutes: number;
        priority: number;
        description: string;
      }>
    >((resolve) => {
      const r = db.transaction("task_items").objectStore("task_items").getAll();
      r.onsuccess = () => resolve(r.result);
    });
    db.close();
    return rows.find((t) => t.title === "Ship new task flow");
  });
  expect(saved?.estimateMinutes).toBe(60);
  expect(saved?.priority).toBe(3);
  expect(saved?.tags).toEqual(["Work", "Personal"]);
  expect(saved?.description).toBe("<p>Keep important notes</p>");
  await page
    .getByRole("button", { name: "Complete Ship new task flow" })
    .click();
  await page.getByRole("button", { name: /^Completed/ }).click();
  await page
    .getByRole("button", { name: "Open Ship new task flow", exact: true })
    .click();
  await page.getByRole("button", { name: "Delete task", exact: true }).click();
  await page.getByRole("button", { name: /^Trash/ }).click();
  await page
    .getByRole("button", { name: "Open Ship new task flow", exact: true })
    .click();
  await page.getByRole("button", { name: "Restore", exact: true }).click();
  await page.getByRole("button", { name: "Close task details" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Project options" }).click();
  await page.getByRole("menuitem", { name: "Archive project" }).click();
  await expect(page.getByText("Archived project", { exact: true })).toBeVisible();
  await expect(page.getByLabel("New task title")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Archived/ })).toHaveAttribute("aria-expanded", "true");
  await page.getByRole("button", { name: "Project options" }).click();
  await page.getByRole("menuitem", { name: "Restore project" }).click();
  await expect(page.getByLabel("New task title")).toBeVisible();
  await page.getByRole("button", { name: "New project" }).click();
  await page.getByLabel("Project name").fill("Garden");
  await page.getByRole("button", { name: "Create project" }).click();
  await expect(page.getByRole("heading", { name: "Garden" })).toBeVisible();
  await page.getByLabel("New task title").fill("Plant tomatoes");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.getByText("Plant tomatoes", { exact: true })).toBeVisible();
  await page.goto("/calendar");
  await expect(
    page.locator(".calendar-deadline").getByText("Review copy", { exact: true }),
  ).toBeVisible();
  await page.locator(".calendar-deadline").getByText("Review copy", { exact: true }).click();
  await expect(page.getByLabel("Task title", { exact: true })).toHaveValue(
    "Review copy",
  );
  await page.goto("/");
  await expect(
    page.getByText("Tasks this week", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Task focus time", { exact: true }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});

test("mobile task list and detail sheet fit without horizontal overflow", async ({
  page,
}) => {
  await seedWorkspace(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByLabel("New task title").fill("Mobile task ~25m");
  await page.getByRole("button", { name: "Add task", exact: true }).click();
  await page
    .getByRole("button", { name: "Open Mobile task", exact: true })
    .click();
  await expect(page.getByLabel("Task title", { exact: true })).toHaveValue(
    "Mobile task",
  );
  await expect(page.getByRole("textbox", { name: "Task notes" })).toBeVisible();
  // Estimates are typed on phones but edited on larger screens.
  await expect(page.getByLabel("Estimated minutes")).toHaveCount(0);
  await page.screenshot({
    path: "test-results/tasks-mobile.png",
    fullPage: true,
    animations: "disabled",
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("button", { name: "Close task details" }).click();
  await expect(page.getByText("Mobile task", { exact: true })).toBeVisible();
});

test("timer saves multiple stretches against the task and its chosen primary tag", async ({
  page,
}) => {
  await seedWorkspace(page);
  await page
    .getByRole("button", { name: "Start focus on Review copy" })
    .click();
  await page.getByRole("button", { name: "Pause timer", exact: true }).click();
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem("pomoRunning")))
    .toBe("0");
  await page.evaluate(() => {
    const now = Date.now();
    localStorage.setItem("pomoTime", "240");
    localStorage.setItem(
      "pomoSegments",
      JSON.stringify([
        { start: now - 10 * 60000, end: now - 8 * 60000 },
        { start: now - 2 * 60000, end: now },
      ]),
    );
    localStorage.removeItem("pomoSegmentStart");
    const tags = JSON.parse(localStorage.getItem("tag-storage")!);
    tags.state.tag = "Personal";
    localStorage.setItem("tag-storage", JSON.stringify(tags));
  });
  await page.goto("/focus");
  await page.reload();
  await expect(page.getByText("Current task", { exact: true })).toBeVisible();
  await page
    .getByRole("button", { name: "End & save", exact: true })
    .click();
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const db = await new Promise<IDBDatabase>((resolve) => {
          const r = indexedDB.open("BitFocusDB");
          r.onsuccess = () => resolve(r.result);
        });
        const sessions = await new Promise<
          Array<{ taskUid?: string; projectUid?: string; tag: string }>
        >((resolve) => {
          const r = db.transaction("focus").objectStore("focus").getAll();
          r.onsuccess = () => resolve(r.result);
        });
        db.close();
        return sessions
          .filter((s) => s.taskUid === "test-task")
          .map((s) => ({ tag: s.tag, projectUid: s.projectUid }));
      }),
    )
    .toEqual([
      { tag: "Work", projectUid: "test-project" },
      { tag: "Work", projectUid: "test-project" },
      { tag: "Work", projectUid: "test-project" },
    ]);
  await expect(page.getByText("Current task", { exact: true })).toHaveCount(0);
});

test("calendar creates another block linked to the same task", async ({
  page,
}) => {
  // Vercel serves this optional script only on its hosting. Keep the local
  // production workflow check independent of that third-party dependency.
  await page.context().route("**/_vercel/insights/script.js", (route) =>
    route.fulfill({ contentType: "application/javascript", body: "" }),
  );
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("response", (response) => {
    if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`);
  });
  // Keep the new block and the seeded one inside the upcoming 14-day window.
  await page.clock.setFixedTime(new Date(2026, 11, 15, 8));
  await seedWorkspace(page);
  await page.goto("/calendar");
  await expect(
    page.locator(".calendar-deadline").getByText("Review copy", { exact: true }),
  ).toBeVisible();
  const dayIndex = await page.evaluate(() => (new Date().getDay() + 6) % 7);
  const slot = page
    .locator(".rbc-day-slot")
    .nth(dayIndex)
    .locator(".rbc-time-slot")
    .nth(40);
  await slot.scrollIntoViewIfNeeded();
  const box = (await slot.boundingBox())!;
  // Calendar's selection layer covers its visual time slots.
  await page.mouse.move(box.x + 10, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + 10, box.y + box.height * 2.5, { steps: 12 });
  await page.mouse.up();
  await page.getByRole("button", { name: "Link a task" }).click();
  await page.getByRole("button", { name: "Review copy", exact: true }).click();
  await page.getByRole("button", { name: "Create block", exact: true }).click();
  await page.screenshot({
    path: "test-results/tasks-calendar.png",
    fullPage: true,
    animations: "disabled",
  });
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const db = await new Promise<IDBDatabase>((resolve) => {
          const r = indexedDB.open("BitFocusDB");
          r.onsuccess = () => resolve(r.result);
        });
        const blocks = await new Promise<Array<{ taskUid?: string }>>(
          (resolve) => {
            const r = db
              .transaction("timeblocks")
              .objectStore("timeblocks")
              .getAll();
            r.onsuccess = () => resolve(r.result);
          },
        );
        db.close();
        return blocks.filter((b) => b.taskUid === "test-task").length;
      }),
    )
    .toBe(2);
  await page.locator(".calendar-deadline").getByText("Review copy", { exact: true }).click();
  await expect(
    page.getByText("Calendar blocks · 2 in the next 14 days", { exact: true }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});
