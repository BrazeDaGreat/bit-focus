import "fake-indexeddb/auto";
import { afterEach, test } from "node:test";
import assert from "node:assert/strict";
import Dexie from "dexie";
import { toast } from "sonner";
import { deleteTask, setTaskDone, useTaskUndoNotice } from "../components/tasks/task-actions";
import db from "../lib/db";
import SaveManager from "../lib/SaveManager";
import { migrateTasks } from "../lib/task-migration";
import { useTasks, ensureTaskMigration } from "../hooks/useTasks";
import { useProjects } from "../hooks/useProjects";
import {
  isTaskOverdue,
  matchesTask,
  taskDeadline,
  taskMinutes,
  subtaskProgress,
  descriptionText,
  dateInput,
  nextTaskDeadline,
  taskDeadlineFields,
  taskSuccessor,
  taskSuccessorUid,
  starredTasks,
  parseLoggedMinutes,
  validTaskRecurrence,
  type Task,
  type TaskRecurrence,
} from "../lib/tasks";
import {
  serializeTask,
  deserializeTask,
  deserializeTaskFilter,
  serializeTasks,
  deserializeTasks,
} from "../lib/task-backup";
import { COLLECTION_BY_KEY } from "../lib/sync/registry";
import { IdCache, toWire, fromWire } from "../lib/sync/codec";
import { applyRecords } from "../lib/sync/apply";
import { HLC_ZERO, hlcNow } from "../lib/sync/hlc";
import type { RemoteRecord } from "../lib/sync/transport";
import { installTracking } from "../lib/sync/tracker";

const storage = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", {
  value: {
    get length() {
      return storage.size;
    },
    key: (i: number) => [...storage.keys()][i] ?? null,
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key),
    clear: () => storage.clear(),
  },
  configurable: true,
});
const at = new Date("2026-09-29T10:00:00Z");
const task: Task = {
  uid: "task-a",
  title: "Write docs",
  description: "Notes",
  tags: ["Work"],
  priority: 2,
  order: 1,
  estimateMinutes: 60,
  createdAt: at,
  updatedAt: at,
};
const project = {
  uid: "project-a",
  title: "Website",
  status: "Active" as const,
  notes: "Keep notes",
  version: "1.2",
  quickLinks: [],
  createdAt: at,
  updatedAt: at,
};

afterEach(async () => {
  await new Promise((resolve) => setTimeout(resolve, 20));
  await db.delete();
  storage.clear();
  useTasks.setState({ tasks: [], filters: [], loading: true, error: null });
  useProjects.setState({ projects: [], milestones: [], issues: [], loadingProjects: true });
});

test("v12 upgrade preserves milestone metadata, converts closed and open issues, and resets the pull cursor", async () => {
  const old = new Dexie("BitFocusDB");
  old.version(12).stores({
    configuration: "name, &uid",
    focus: "++id, tag, startTime, endTime, &uid",
    tasks: "++id, task, duedate, tags, priority, completed",
    notes: "++id, title, type, parentId, createdAt, updatedAt, &uid",
    projects: "++id, title, status, createdAt, updatedAt, &uid",
    milestones:
      "++id, projectId, title, status, deadline, createdAt, updatedAt, &uid",
    issues:
      "++id, milestoneId, title, label, dueDate, status, createdAt, updatedAt, &uid",
    rewards: "++id, title, cost, category, createdAt, updatedAt, &uid",
    discounts: "++id, title, percentage, active, createdAt, updatedAt, &uid",
    excalidraw_v2: "id, title, createdAt, updatedAt, &uid",
    timeblocks: "++id, tag, startTime, endTime, &uid",
    ai_chats: "id, createdAt, updatedAt",
    ai_config: "key",
    sync_state: "[col+uid], col, dirty",
    sync_meta: "key",
    sync_backup: "++id, createdAt",
  });
  await old.open();
  await old.table("projects").add({ ...project, id: 9 });
  await old.table("milestones").add({
    id: 4,
    uid: "milestone-a",
    projectId: 9,
    title: "Launch",
    budget: 500,
    status: "Paid",
    deadline: at,
    createdAt: at,
    updatedAt: at,
  });
  await old.table("issues").bulkAdd([
    {
      id: 1,
      uid: "issue-a",
      milestoneId: 4,
      title: "Open issue",
      label: "Feature",
      description: "Details",
      dueDate: at,
      status: "Open",
      createdAt: at,
      updatedAt: at,
    },
    {
      id: 2,
      uid: "issue-b",
      milestoneId: 4,
      title: "Done issue",
      label: "Bug",
      description: "",
      status: "Close",
      createdAt: at,
      updatedAt: at,
    },
  ]);
  await old.table("tasks").add({
    task: "Old todo",
    tags: ["Work"],
    completed: false,
    subtasks: ["Step one"],
    completedSubtasks: [true],
  });
  await old.table("sync_meta").put({ key: "cursor", value: "2026-09-30" });
  old.close();
  await db.open();
  const rows = await db.tasks.toArray();
  assert.equal(rows.length, 3);
  assert.equal(rows.find((t) => t.uid === "issue-task:issue-a")?.projectId, 9);
  assert.equal(
    rows.find((t) => t.uid === "issue-task:issue-a")?.section,
    "Launch",
  );
  assert.equal(
    rows.find((t) => t.uid === "issue-task:issue-a")?.legacyLabel,
    "Feature",
  );
  assert.ok(
    rows.find((t) => t.uid === "issue-task:issue-b")?.completedAt instanceof
      Date,
  );
  assert.equal((await db.milestones.get(4))?.budget, 500);
  assert.equal((await db.milestones.get(4))?.status, "Paid");
  assert.equal(await db.syncMeta.get("cursor"), undefined);
  assert.equal(await db.syncBackup.count(), 1);
  await db.tasks.update(rows[0].id!, {
    title: "Edited after upgrade",
    tags: ["Work"],
    deletedAt: at,
  });
  await ensureTaskMigration();
  assert.equal(await db.tasks.count(), 3);
  assert.equal(
    (await db.tasks.get(rows[0].id!))?.title,
    "Edited after upgrade",
  );
});

test("date-only deadlines survive time zone changes; exact deadlines become overdue at their time", () => {
  const due: Task = {
    ...task,
    dueDay: "2026-09-30",
    dueDate: new Date("2026-09-29T19:00:00Z"),
    dueTime: false,
  };
  const original = process.env.TZ;
  try {
    for (const zone of [
      "Asia/Karachi",
      "America/Los_Angeles",
      "Pacific/Auckland",
    ]) {
      process.env.TZ = zone;
      const midday = new Date("2026-09-30T12:00:00");
      assert.equal(taskDeadline(due)?.getDate(), 30);
      assert.equal(isTaskOverdue(due, midday), false);
      assert.equal(
        matchesTask(
          due,
          { date: "today", tag: "Work", priority: 2, maxEstimate: 60 },
          midday,
        ),
        true,
      );
      assert.equal(isTaskOverdue(due, new Date("2026-10-01T00:00:00")), true);
      assert.equal(
        isTaskOverdue(
          { ...due, dueTime: true, dueDate: new Date("2026-09-30T09:00:00") },
          midday,
        ),
        true,
      );
    }
  } finally {
    if (original === undefined) delete process.env.TZ;
    else process.env.TZ = original;
  }
});

test("multiple focus sessions count only the selected task and completion/trash filtering works", () => {
  const session = {
    tag: "Work",
    startTime: at,
    endTime: new Date(at.getTime() + 30 * 60000),
  };
  assert.equal(
    taskMinutes(task, [
      { ...session, taskUid: "task-a" },
      { ...session, taskUid: "task-a" },
      { ...session, taskUid: "task-b" },
      session,
    ]),
    60,
  );
  assert.equal(
    matchesTask({ ...task, completedAt: at }, { completion: "active" }),
    false,
  );
  assert.equal(
    matchesTask({ ...task, completedAt: at }, { completion: "completed" }),
    true,
  );
  assert.equal(
    matchesTask({ ...task, deletedAt: at }, { completion: "all" }),
    false,
  );
  assert.equal(matchesTask(task, { projectId: null, date: "undated" }), true);
});

test("batch tasks publish once and cannot partially save into a missing or archived project", async () => {
  await db.open();
  const { addTasks } = useTasks.getState();
  await db.projects.add({ ...project, id: 10, uid: "other" });
  const drafts = Array.from({ length: 40 }, (_, i) => ({
    title: ` Task ${i} `, description: `Details ${i}`, projectId: i < 20 ? 10 : 12, estimateMinutes: i * 5,
  }));
  await assert.rejects(addTasks(drafts));
  await db.projects.add({ ...project, id: 12, status: "Closed" });
  await assert.rejects(addTasks(drafts));
  await db.projects.update(12, { status: "Active" });
  await assert.rejects(addTasks([...drafts, { ...drafts[0], title: " " }]));
  // Force an IndexedDB unique-index error partway through bulkAdd.
  const duplicateUid = (_key: unknown, row: Task) => {
    if (row.title === "Task 5" || row.title === "Task 21") row.uid = "duplicate";
  };
  db.tasks.hook("creating", duplicateUid);
  try {
    await assert.rejects(addTasks(drafts), /ConstraintError/);
  } finally {
    db.tasks.hook("creating").unsubscribe(duplicateUid);
  }
  assert.equal(await db.tasks.count(), 0);
  assert.deepEqual(useTasks.getState().tasks, []);

  let updates = 0;
  const unsubscribe = useTasks.subscribe(() => updates++);
  try {
    await addTasks(drafts);
  } finally {
    unsubscribe();
  }
  const rows = useTasks.getState().tasks;
  assert.equal(updates, 1);
  assert.equal(rows.length, 40);
  assert.equal(new Set(rows.map((row) => row.uid)).size, 40);
  assert.ok(rows.every((row, i) => row.projectId === drafts[i].projectId && row.estimateMinutes === i * 5 &&
    row.title === `Task ${i}` && row.description === `Details ${i}`));
  assert.deepEqual(await db.tasks.toArray(), rows);
});

test("task CRUD rejects invalid edits, restores trash, and preserves stable identities", async () => {
  await db.open();
  const id = await useTasks
    .getState()
    .addTask("  New task  ", { tags: ["Work"] });
  const uid = (await db.tasks.get(id))!.uid;
  await assert.rejects(useTasks.getState().updateTask(id, { title: " " }));
  await assert.rejects(
    useTasks.getState().updateTask(id, { estimateMinutes: -1 }),
  );
  await useTasks.getState().updateTask(id, { uid: "wrong", deletedAt: at });
  assert.equal((await db.tasks.get(id))!.uid, uid);
  await useTasks
    .getState()
    .updateTask(id, { deletedAt: null, completedAt: at, estimateMinutes: 45 });
  assert.equal((await db.tasks.get(id))!.estimateMinutes, 45);
  assert.equal((await db.tasks.get(id))!.deletedAt, null);
});

test("backup round trip includes tasks, filters, focus attribution, blocks, and protected device metadata", async () => {
  await db.open();
  await db.projects.add({ ...project, id: 12 });
  await db.tasks.add({
    ...task,
    id: 5,
    projectId: 12,
    completedAt: at,
    dueDate: at,
  });
  await db.taskFilters.add({
    uid: "filter-a",
    name: "Short work",
    criteria: { projectId: 12, tag: "Work", maxEstimate: 60 },
    createdAt: at,
    updatedAt: at,
  });
  await db.focus.add({
    tag: "Work",
    taskUid: "task-a",
    projectUid: "project-a",
    startTime: at,
    endTime: new Date(at.getTime() + 60000),
  });
  await db.timeblocks.add({
    tag: "Work",
    taskUid: "task-a",
    projectUid: "project-a",
    startTime: at,
    endTime: new Date(at.getTime() + 60000),
  });
  localStorage.setItem("bitfocus.sync.clock", "device clock");
  const backup = await SaveManager.exportJSON();
  assert.equal(backup.localStorage["bitfocus.sync.clock"], undefined);
  await SaveManager.importJSON(JSON.parse(JSON.stringify(backup)));
  assert.ok((await db.tasks.get(5))!.completedAt instanceof Date);
  assert.equal((await db.taskFilters.toArray())[0].criteria.projectId, 12);
  assert.equal((await db.focus.toArray())[0].taskUid, "task-a");
  assert.equal((await db.timeblocks.toArray())[0].taskUid, "task-a");
  assert.equal(localStorage.getItem("bitfocus.sync.clock"), "device clock");
  const invalid = {
    ...backup,
    indexedDB: {
      ...backup.indexedDB,
      tasks: [{ ...serializeTask(task), dueDate: "invalid" }],
    },
  };
  await assert.rejects(SaveManager.importJSON(invalid));
  assert.equal(await db.tasks.count(), 1);
  assert.deepEqual(deserializeTask(serializeTask(task)), {
    ...task,
    dueDate: null,
    completedAt: null,
    deletedAt: null,
  });
});

test("old backups convert issues inside restore, even if their task was previously tombstoned", async () => {
  await db.open();
  await db.projects.add({ ...project, id: 1 });
  await db.milestones.add({
    id: 1,
    uid: "m",
    projectId: 1,
    title: "Phase",
    budget: 100,
    status: "Active",
    createdAt: at,
    updatedAt: at,
  });
  await db.issues.add({
    id: 1,
    uid: "i",
    milestoneId: 1,
    title: "Imported",
    label: "Bug",
    description: "",
    status: "Open",
    createdAt: at,
    updatedAt: at,
  });
  const backup = await SaveManager.exportJSON();
  delete backup.indexedDB.tasks;
  await db.syncState.put({
    col: "tasks",
    uid: "issue-task:i",
    hlc: hlcNow(),
    dirty: 0,
    deleted: 1,
  });
  await ensureTaskMigration();
  assert.equal(await db.tasks.count(), 0);
  await SaveManager.importJSON(backup);
  assert.equal(await db.tasks.count(), 1);
  assert.equal((await db.tasks.toArray())[0].title, "Imported");
});

test("task and saved-filter project references translate across different device-local ids", async () => {
  await db.open();
  await db.projects.add({ ...project, id: 12 });
  const tasks = COLLECTION_BY_KEY.get("tasks")!,
    filters = COLLECTION_BY_KEY.get("taskFilters")!;
  const wire = await toWire(
    tasks,
    { ...task, projectId: 12, id: 4 },
    new IdCache(),
  );
  const filterWire = await toWire(
    filters,
    {
      uid: "f",
      name: "Work",
      criteria: { projectId: 12, tag: "Work" },
      createdAt: at,
      updatedAt: at,
    },
    new IdCache(),
  );
  await db.projects.delete(12);
  await db.projects.add({ ...project, id: 99 });
  const decoded = await fromWire(tasks, wire, "task-a", new IdCache());
  const decodedFilter = await fromWire(filters, filterWire, "f", new IdCache());
  assert.equal(decoded.row.projectId, 99);
  assert.equal(
    (decodedFilter.row.criteria as { projectId: number }).projectId,
    99,
  );
  assert.equal(decoded.unresolved.length, 0);
});

test("remote task edits win over derived migration records and tombstones prevent recreation", async () => {
  await db.open();
  await db.projects.add({ ...project, id: 1 });
  await db.milestones.add({
    id: 1,
    uid: "m",
    projectId: 1,
    title: "Phase",
    budget: 100,
    status: "Active",
    createdAt: at,
    updatedAt: at,
  });
  await db.issues.add({
    id: 1,
    uid: "i",
    milestoneId: 1,
    title: "Before",
    label: "Bug",
    description: "",
    status: "Open",
    createdAt: at,
    updatedAt: at,
  });
  await ensureTaskMigration();
  assert.equal(
    (await db.syncState.get(["tasks", "issue-task:i"]))?.hlc,
    HLC_ZERO,
  );
  const record = {
    col: "tasks",
    uid: "issue-task:i",
    hlc: hlcNow(),
    deleted: false,
    data: {
      ...serializeTask(task),
      projectIdUid: "project-a",
      title: "Updated remotely",
      estimateMinutes: 90,
    },
  } as unknown as RemoteRecord;
  await applyRecords([record]);
  assert.equal((await db.tasks.toArray())[0].title, "Updated remotely");
  await applyRecords([{ ...record, hlc: hlcNow(), deleted: true, data: null }]);
  await db.transaction(
    "rw",
    [
      db.tasks,
      db.projects,
      db.milestones,
      db.issues,
      db.table("tasks"),
      db.syncState,
    ],
    migrateTasks,
  );
  assert.equal(await db.tasks.count(), 0);
});

test("invalid task effort and filter criteria reject the backup before clearing data", async () => {
  await db.open();
  await db.tasks.add(task);
  const backup = await SaveManager.exportJSON();
  backup.indexedDB.tasks![0].estimateMinutes = -1;
  await assert.rejects(SaveManager.importJSON(backup), /invalid task/);
  assert.equal(await db.tasks.count(), 1);
  assert.throws(
    () =>
      deserializeTaskFilter({
        name: "Broken",
        criteria: { priority: 9 },
        createdAt: at.toISOString(),
        updatedAt: at.toISOString(),
      }),
    /invalid task filter/,
  );
});

test("backup restores with sync hooks keep migrated tasks live and mark them as local changes", async () => {
  Object.defineProperty(globalThis, "window", {
    value: { localStorage },
    configurable: true,
  });
  installTracking();
  await db.open();
  await db.projects.add({ ...project, id: 1 });
  await db.milestones.add({
    id: 1,
    uid: "m",
    projectId: 1,
    title: "Phase",
    budget: 100,
    status: "Active",
    createdAt: at,
    updatedAt: at,
  });
  await db.issues.add({
    id: 1,
    uid: "i",
    milestoneId: 1,
    title: "Restored",
    label: "Bug",
    description: "",
    status: "Open",
    createdAt: at,
    updatedAt: at,
  });
  await ensureTaskMigration();
  await new Promise((resolve) => setTimeout(resolve, 30));
  assert.equal(
    (await db.syncState.get(["tasks", "issue-task:i"]))?.hlc,
    HLC_ZERO,
  );
  const backup = await SaveManager.exportJSON();
  await SaveManager.importJSON(backup);
  await new Promise((resolve) => setTimeout(resolve, 30));
  let stamp = await db.syncState.get(["tasks", "issue-task:i"]);
  assert.equal(stamp?.deleted, 0);
  assert.equal(stamp?.dirty, 1);
  assert.notEqual(stamp?.hlc, HLC_ZERO);
  delete backup.indexedDB.tasks;
  await SaveManager.importJSON(backup);
  await new Promise((resolve) => setTimeout(resolve, 30));
  stamp = await db.syncState.get(["tasks", "issue-task:i"]);
  assert.equal(await db.tasks.count(), 1);
  assert.equal(stamp?.deleted, 0);
  assert.equal(stamp?.dirty, 1);
  assert.notEqual(stamp?.hlc, HLC_ZERO);
  Reflect.deleteProperty(globalThis, "window");
});

test("v14 upgrade drops the Excalidraw table and its sync records", async () => {
  const old = new Dexie("BitFocusDB");
  old.version(12).stores({
    configuration: "name, &uid",
    focus: "++id, tag, startTime, endTime, &uid",
    tasks: "++id, task, duedate, tags, priority, completed",
    notes: "++id, title, type, parentId, createdAt, updatedAt, &uid",
    projects: "++id, title, status, createdAt, updatedAt, &uid",
    milestones:
      "++id, projectId, title, status, deadline, createdAt, updatedAt, &uid",
    issues:
      "++id, milestoneId, title, label, dueDate, status, createdAt, updatedAt, &uid",
    rewards: "++id, title, cost, category, createdAt, updatedAt, &uid",
    discounts: "++id, title, percentage, active, createdAt, updatedAt, &uid",
    excalidraw_v2: "id, title, createdAt, updatedAt, &uid",
    timeblocks: "++id, tag, startTime, endTime, &uid",
    ai_chats: "id, createdAt, updatedAt",
    ai_config: "key",
    sync_state: "[col+uid], col, dirty",
    sync_meta: "key",
    sync_backup: "++id, createdAt",
  });
  await old.open();
  await old.table("excalidraw_v2").add({
    id: "scene-a",
    uid: "scene-a",
    title: "Sketch",
    sceneData: "{}",
    createdAt: at,
    updatedAt: at,
  });
  await old.table("sync_state").add({ col: "excalidraw", uid: "scene-a", dirty: 1 });
  await old.table("sync_state").add({ col: "focus", uid: "focus-a", dirty: 1 });
  old.close();

  await db.open();
  assert.ok(!db.tables.some((t) => t.name === "excalidraw_v2"));
  assert.deepEqual((await db.syncState.toArray()).map((s) => s.col), ["focus"]);
});

test("v15 provides indexed parents and local blob attachments", async () => {
  await db.open();
  assert.equal(db.verno, 19);
  assert.ok(db.tasks.schema.indexes.some((index) => index.name === "parentId"));
  assert.deepEqual(db.taskAttachments.schema.indexes.map((index) => index.name), ["uid", "taskUid", "createdAt"]);
  assert.equal(COLLECTION_BY_KEY.has("taskAttachments"), false);
  const uid = "local-file";
  const id = await db.taskAttachments.add({ uid, taskUid: "task-a", name: "notes.txt", type: "text/plain", size: 3, blob: new Blob(["abc"]), createdAt: at });
  assert.equal(await (await db.taskAttachments.get(id))!.blob.text(), "abc");
  await new Promise((resolve) => setTimeout(resolve, 30));
  assert.equal((await db.syncState.toArray()).some((row) => row.uid === uid), false);
});

test("subtasks inherit project, stay one level deep, and move with their parent atomically", async () => {
  await db.open();
  const store = useTasks.getState();
  const parent = await store.addTask("Parent", { projectId: 12 });
  const child = await store.addTask("Child", { parentId: parent, projectId: 99 });
  assert.equal((await db.tasks.get(child))!.projectId, 12);
  await assert.rejects(store.addTask("Grandchild", { parentId: child }), /one level/);
  await assert.rejects(store.addTask("Missing", { parentId: 12345 }), /not found/);
  await assert.rejects(store.updateTask(parent, { parentId: child }), /one level/);
  await assert.rejects(store.updateTask(child, { parentId: child }), /one level/);
  await assert.rejects(store.updateTask(child, { projectId: 99 }), /parent's project/);
  const other = await store.addTask("Other parent", { projectId: 99 });
  await store.updateTask(child, { parentId: other });
  assert.equal((await db.tasks.get(child))!.projectId, 99);
  await assert.rejects(store.updateTask(child, { parentId: parent, projectId: 99 }), /parent's project/);
  assert.equal((await db.tasks.get(child))!.parentId, other);
  await store.updateTask(child, { parentId: parent });
  await store.updateMany([parent], { projectId: null });
  assert.equal((await db.tasks.get(parent))!.projectId, null);
  assert.equal((await db.tasks.get(child))!.projectId, null);
  assert.equal(useTasks.getState().tasks.find((task) => task.id === child)!.projectId, null);
  await store.updateTask(parent, { completedAt: at });
  assert.ok(!(await db.tasks.get(child))!.completedAt);
  assert.deepEqual(subtaskProgress(await db.tasks.toArray(), parent), { done: 0, total: 1 });
  await store.updateTask(child, { completedAt: at });
  assert.deepEqual(subtaskProgress(await db.tasks.toArray(), parent), { done: 1, total: 1 });
  await store.updateTask(child, { parentId: null, projectId: 99 });
  assert.equal((await db.tasks.get(child))!.projectId, 99);
});

test("parent trash restores only co-trashed open children; permanent delete removes every child and file", async () => {
  await db.open();
  const store = useTasks.getState();
  const parent = await store.addTask("Parent");
  const open = await store.addTask("Open", { parentId: parent });
  const done = await store.addTask("Done", { parentId: parent, completedAt: at });
  const oldTrash = new Date(at.getTime() - 1000);
  const trashed = await store.addTask("Already trashed", { parentId: parent, deletedAt: oldTrash });
  for (const id of [parent, open, done, trashed]) {
    const row = (await db.tasks.get(id))!;
    await db.taskAttachments.add({ uid: `file-${id}`, taskUid: row.uid!, name: "notes.txt", type: "text/plain", size: 3, blob: new Blob(["abc"]), createdAt: at });
  }
  const unrelated = await store.addTask("Unrelated");
  await store.updateTask(parent, { deletedAt: at });
  assert.deepEqual((await db.tasks.get(open))!.deletedAt, at);
  assert.ok(!(await db.tasks.get(done))!.deletedAt);
  assert.deepEqual((await db.tasks.get(trashed))!.deletedAt, oldTrash);
  await assert.rejects(store.addTask("Child of trash", { parentId: parent }), /not found/);
  await store.updateTask(parent, { deletedAt: null });
  assert.equal((await db.tasks.get(open))!.deletedAt, null);
  assert.deepEqual((await db.tasks.get(trashed))!.deletedAt, oldTrash);
  await store.removeForever(parent);
  assert.deepEqual((await db.tasks.toArray()).map((task) => task.id), [unrelated]);
  assert.equal(await db.taskAttachments.count(), 0);
  assert.deepEqual(useTasks.getState().tasks.map((task) => task.id), [unrelated]);
});

test("sync resolves child-before-parent self references in one batch", async () => {
  await db.open();
  const col = COLLECTION_BY_KEY.get("tasks")!;
  const parent = await db.tasks.add({ ...task, uid: "parent", id: 50 });
  const wire = await toWire(col, { ...task, parentId: parent }, new IdCache());
  assert.equal(wire.parentIdUid, "parent");
  assert.equal(wire.parentId, undefined);
  await db.tasks.clear();
  const childRecord = { col: "tasks", uid: "child", hlc: hlcNow(), deleted: false, data: wire } as unknown as RemoteRecord;
  const parentRecord = { ...childRecord, uid: "parent", hlc: hlcNow(), data: await toWire(col, task as unknown as Record<string, unknown>, new IdCache()) };
  const result = await applyRecords([childRecord, parentRecord]);
  assert.equal(result.deferred, 0);
  const rows = await db.tasks.toArray();
  assert.equal(rows.find((task) => task.uid === "child")!.parentId, rows.find((task) => task.uid === "parent")!.id);
  assert.notEqual(rows.find((task) => task.uid === "parent")!.id, 50);
  assert.equal((await applyRecords([childRecord, parentRecord])).applied, 0);
  // A parent that never arrives must not stall sync: the child lands unlinked.
  await db.tasks.clear();
  await db.syncState.clear();
  const orphan = await applyRecords([{ ...childRecord, hlc: hlcNow() }]);
  assert.equal(orphan.applied, 1);
  assert.equal((await db.tasks.toArray())[0].parentId ?? null, null);
  const projectWire = await toWire(COLLECTION_BY_KEY.get("projects")!, { ...project, icon: "GraduationCap" }, new IdCache());
  assert.equal(projectWire.icon, "GraduationCap");
});

test("parent backup references use UIDs, even when imported row IDs change", async () => {
  const saved = serializeTasks([{ ...task, id: 12, uid: "parent" }, { ...task, id: 13, uid: "child", parentId: 12 }]);
  assert.equal(saved[1].parentUid, "parent");
  assert.equal(saved[1].parentId, undefined);
  saved[0].id = 99;
  saved[1].id = 100;
  assert.equal(deserializeTasks(saved)[1].parentId, 99);
  assert.throws(() => deserializeTasks([{ ...saved[1], parentUid: "missing" }]), /invalid task parent/);
  await db.open();
  await db.projects.add({ ...project, id: 1, icon: "GraduationCap" });
  await db.tasks.bulkAdd(deserializeTasks(saved).map((task) => ({ ...task, projectId: 1 })));
  const backup = await SaveManager.exportJSON();
  await SaveManager.importJSON(JSON.parse(JSON.stringify(backup)));
  assert.equal((await db.tasks.get(100))!.parentId, 99);
  assert.equal((await db.projects.get(1))!.icon, "GraduationCap");
});

test("manual backups round-trip blobs; automatic snapshots omit files and preserve matching local files", async () => {
  await db.open();
  await db.tasks.add(task);
  const blob = new Blob([new Uint8Array([0, 255, 128, 42])], { type: "image/png" });
  await db.taskAttachments.add({ uid: "image-a", taskUid: task.uid!, name: "image.png", type: blob.type, size: blob.size, blob, createdAt: at });
  const automatic = await SaveManager.exportJSON();
  assert.equal(automatic.indexedDB.taskAttachments, undefined);
  const manual = await SaveManager.exportJSON({ includeAttachments: true });
  assert.equal(manual.indexedDB.taskAttachments![0].base64, "AP+AKg==");
  await db.taskAttachments.clear();
  await SaveManager.importJSON(JSON.parse(JSON.stringify(manual)));
  const restored = (await db.taskAttachments.toArray())[0];
  assert.deepEqual(new Uint8Array(await restored.blob.arrayBuffer()), new Uint8Array([0, 255, 128, 42]));
  assert.ok(restored.createdAt instanceof Date);
  await SaveManager.importJSON(automatic);
  assert.equal(await db.taskAttachments.count(), 1);
  manual.indexedDB.taskAttachments![0].size = 5;
  await assert.rejects(SaveManager.importJSON(manual), /attachment size/);
  assert.equal(await db.taskAttachments.count(), 1);
});

test("rich descriptions become readable plain text without exposing image URLs or markup", () => {
  assert.equal(descriptionText("Legacy notes\nSecond line"), "Legacy notes\nSecond line");
  assert.equal(descriptionText('<p>Read <strong>chapter &amp; notes</strong></p><ul><li>First&nbsp;step</li><li>Finish &#x1f4da;</li></ul><img data-attachment="local" /><script>hidden()</script>'), "Read chapter & notes\nFirst step\nFinish 📚");
});

test("project deletion removes tasks, files, and migration sources without touching other projects or focus history", async () => {
  await db.open();
  const projectId = await db.projects.add({ ...project, status: "Closed" });
  const otherProject = await db.projects.add({ ...project, uid: "project-b" });
  const milestoneId = await db.milestones.add({
    uid: "milestone-a", projectId, title: "Launch", status: "Active",
    budget: 250, createdAt: at, updatedAt: at,
  });
  await db.issues.add({
    uid: "issue-a", milestoneId, title: "Migrated task", label: "Feature",
    description: "", status: "Open", createdAt: at, updatedAt: at,
  });
  await db.table("tasks").add({ uid: "todo-a", task: "Legacy todo" });
  const parentId = await db.tasks.add({ ...task, id: undefined, projectId, legacyIssueUid: "issue-a" });
  await db.tasks.bulkAdd([
    { ...task, id: undefined, uid: "child", projectId, parentId, completedAt: at },
    { ...task, id: undefined, uid: "old-task:todo-a", projectId, deletedAt: at },
    { ...task, id: undefined, uid: "unrelated", projectId: otherProject },
  ]);
  for (const taskUid of ["task-a", "child", "old-task:todo-a", "unrelated"]) {
    await db.taskAttachments.add({
      uid: `file-${taskUid}`, taskUid, name: "notes.txt", type: "text/plain",
      size: 3, blob: new Blob(["abc"]), createdAt: at,
    });
  }
  await db.focus.add({ uid: "focus-a", projectUid: project.uid, taskUid: task.uid, tag: "Work", startTime: at, endTime: at });
  await useProjects.getState().loadProjects();
  await useTasks.getState().loadTasks();
  // Deletion must query persisted milestones even when the store has not loaded them.
  useProjects.setState({ milestones: [], issues: [] });
  await useProjects.getState().deleteProject(projectId);
  assert.deepEqual((await db.projects.toArray()).map((row) => row.id), [otherProject]);
  assert.deepEqual((await db.tasks.toArray()).map((row) => row.uid), ["unrelated"]);
  assert.deepEqual((await db.taskAttachments.toArray()).map((row) => row.taskUid), ["unrelated"]);
  assert.equal(await db.milestones.count(), 0);
  assert.equal(await db.issues.count(), 0);
  assert.equal(await db.table("tasks").count(), 0);
  assert.equal(await db.focus.count(), 1);
  assert.deepEqual(useProjects.getState().projects.map((row) => row.id), [otherProject]);
  assert.deepEqual(useTasks.getState().tasks.map((row) => row.uid), ["unrelated"]);
  await useTasks.getState().loadTasks();
  assert.deepEqual((await db.tasks.toArray()).map((row) => row.uid), ["unrelated"]);
  // Empty active projects can also be deleted.
  await useProjects.getState().deleteProject(otherProject);
  assert.equal(await db.projects.count(), 0);
  assert.equal(await db.tasks.count(), 0);
});

test("failed project deletion rolls back persisted data and leaves both stores unchanged", async () => {
  await db.open();
  const projectId = await db.projects.add(project);
  await db.tasks.add({ ...task, projectId });
  await db.taskAttachments.add({
    uid: "file-a", taskUid: task.uid!, name: "notes.txt", type: "text/plain",
    size: 3, blob: new Blob(["abc"]), createdAt: at,
  });
  await useProjects.getState().loadProjects();
  await useTasks.getState().loadTasks();
  const beforeProjects = useProjects.getState().projects;
  const beforeTasks = useTasks.getState().tasks;
  const failDelete = () => { throw new Error("Delete failed"); };
  db.projects.hook("deleting", failDelete);
  try {
    await assert.rejects(useProjects.getState().deleteProject(projectId), /Delete failed/);
    assert.equal(await db.projects.count(), 1);
    assert.equal(await db.tasks.count(), 1);
    assert.equal(await db.taskAttachments.count(), 1);
    assert.equal(useProjects.getState().projects, beforeProjects);
    assert.equal(useTasks.getState().tasks, beforeTasks);
  } finally {
    db.projects.hook("deleting").unsubscribe(failDelete);
  }
});

test("recurrence advances local deadlines for daily, weekdays, chosen weekdays and custom intervals", () => {
  const due: Task = { ...task, dueDate: new Date(2026, 9, 9, 17, 30), dueTime: true };
  const cases: [TaskRecurrence, string][] = [
    [{ freq: "daily" }, "2026-10-10"],
    [{ freq: "daily", interval: 3 }, "2026-10-12"],
    [{ freq: "weekdays" }, "2026-10-12"],
    [{ freq: "weekly" }, "2026-10-16"],
    [{ freq: "weekly", interval: 2 }, "2026-10-23"],
    [{ freq: "weekly", days: [1, 3] }, "2026-10-12"],
    [{ freq: "weekly", interval: 2, days: [1, 3] }, "2026-10-19"],
  ];
  for (const [recurrence, expected] of cases) {
    const next = nextTaskDeadline({ ...due, recurrence });
    assert.equal(dateInput(next), expected);
    assert.equal(next!.getHours(), 17);
    assert.equal(next!.getMinutes(), 30);
  }
  const monday = { ...due, dueDate: new Date(2026, 9, 12), recurrence: { freq: "weekly" as const, interval: 2, days: [1, 3] } };
  const wednesday = nextTaskDeadline(monday)!;
  assert.equal(dateInput(wednesday), "2026-10-14");
  assert.equal(dateInput(nextTaskDeadline({ ...monday, dueDate: wednesday })), "2026-10-26");
  assert.equal(dateInput(nextTaskDeadline({ ...task, recurrence: { freq: "daily" } }, new Date(2026, 11, 31, 21))), "2027-01-01");
});

test("monthly recurrence clamps short months without losing the original day and respects inclusive end dates", () => {
  let current: Task = { ...task, dueDate: new Date(2028, 0, 31), dueDay: "2028-01-31", recurrence: { freq: "monthly" } };
  current = taskSuccessor(current, at)!;
  assert.equal(current.dueDay, "2028-02-29");
  current = taskSuccessor(current, at)!;
  assert.equal(current.dueDay, "2028-03-31");
  assert.equal(current.recurrence!.dayOfMonth, 31);
  const daily: Task = { ...task, dueDate: new Date(2026, 9, 9), dueDay: "2026-10-09", recurrence: { freq: "daily", until: "2026-10-10" } };
  assert.equal(dateInput(nextTaskDeadline(daily)), "2026-10-10");
  assert.equal(nextTaskDeadline({ ...daily, dueDate: new Date(2026, 9, 10), dueDay: "2026-10-10" }), null);
  assert.equal(nextTaskDeadline({ ...daily, recurrence: { freq: "daily", interval: 0 } }), null);
  assert.equal(nextTaskDeadline(task), null);
});

test("date-only recurrence and snoozing keep dueDay across zones; timed deadlines retain their clock across DST", () => {
  const original = process.env.TZ;
  try {
    for (const zone of ["Asia/Karachi", "America/Los_Angeles", "Pacific/Auckland"]) {
      process.env.TZ = zone;
      const due: Task = { ...task, dueDay: "2026-10-09", dueDate: new Date("2026-10-08T19:00:00Z"), recurrence: { freq: "daily" } };
      const next = nextTaskDeadline(due)!;
      assert.equal(dateInput(next), "2026-10-10");
      assert.equal(next.getHours(), 0);
      const snoozed = taskDeadlineFields(due, "2026-10-12");
      assert.equal(snoozed.dueDay, "2026-10-12");
      assert.equal(snoozed.dueTime, false);
      assert.equal(taskDeadline({ ...due, ...snoozed })!.getDate(), 12);
    }
    process.env.TZ = "America/New_York";
    const timed: Task = { ...task, dueDate: new Date(2026, 2, 7, 9, 30), dueTime: true, recurrence: { freq: "daily" } };
    assert.equal(nextTaskDeadline(timed)!.getHours(), 9);
    assert.equal(nextTaskDeadline(timed)!.getMinutes(), 30);
    const moved = taskDeadlineFields(timed, "2026-03-09");
    assert.equal(moved.dueDate!.getHours(), 9);
    assert.equal(moved.dueDate!.getMinutes(), 30);
    assert.equal(moved.dueTime, true);
    assert.deepEqual(taskDeadlineFields(timed, null), { dueDate: null, dueDay: null, dueTime: false });
  } finally {
    if (original === undefined) delete process.env.TZ;
    else process.env.TZ = original;
  }
});

test("completion creates one successor, preserves history and metadata, resets manual time and leaves subtasks on the original", async () => {
  await db.open();
  const store = useTasks.getState();
  const id = await store.addTask(task.title, { ...task, uid: undefined, projectId: 12, primaryTag: "Work", dueDate: new Date(2026, 9, 9), dueDay: "2026-10-09", recurrence: { freq: "daily" }, loggedMinutes: 120, legacyIssueUid: "legacy" });
  const child = await store.addTask("Subtask", { parentId: id, completedAt: at });
  await Promise.all([store.updateTask(id, { completedAt: at }), store.updateTask(id, { completedAt: at })]);
  const before = (await db.tasks.get(id))!;
  const successor = (await db.tasks.where("uid").equals(before.recurrenceNextUid!).first())!;
  assert.equal(await db.tasks.count(), 3);
  assert.equal(successor.uid, taskSuccessorUid(before.uid!));
  assert.notEqual(successor.uid, before.uid);
  assert.deepEqual(before.completedAt, at);
  for (const field of ["title", "description", "tags", "primaryTag", "projectId", "estimateMinutes", "priority", "recurrence"] as const) assert.deepEqual(successor[field], before[field], field);
  assert.equal(successor.loggedMinutes, 0);
  assert.equal(successor.completedAt, null);
  assert.equal(successor.legacyIssueUid, undefined);
  assert.equal(successor.dueDay, "2026-10-10");
  assert.equal((await db.tasks.get(child))!.parentId, id);
  assert.deepEqual((await db.tasks.get(child))!.completedAt, at);
  assert.equal(useTasks.getState().tasks.length, 3);
  await store.updateTask(id, { completedAt: null, recurrenceNextUid: "" });
  assert.equal((await db.tasks.get(id))!.recurrenceNextUid, successor.uid);
  await store.removeForever(successor.id!);
  await store.updateTask(id, { completedAt: at });
  assert.equal(await db.tasks.count(), 2);
});

test("bulk completion, undated tasks, ended repeats and trash each follow their recurrence rules", async () => {
  await db.open();
  const store = useTasks.getState();
  const a = await store.addTask("Undated", { recurrence: { freq: "daily" } });
  const b = await store.addTask("Every two weeks", { dueDate: new Date(2026, 8, 29), dueDay: "2026-09-29", recurrence: { freq: "weekly", interval: 2 } });
  const ended = await store.addTask("Ended", { recurrence: { freq: "daily", until: "2020-01-01" } });
  const trash = await store.addTask("Trash", { recurrence: { freq: "daily" }, deletedAt: at });
  await store.updateMany([a, b, ended, trash], { completedAt: new Date(2026, 9, 10, 14) });
  const rows = await db.tasks.toArray();
  assert.equal(rows.length, 6);
  const next = (id: number) => rows.find(row => row.uid === rows.find(row => row.id === id)!.recurrenceNextUid);
  assert.equal(next(a)!.dueDay, "2026-10-11");
  assert.equal(next(b)!.dueDay, "2026-10-13");
  assert.equal(next(ended), undefined);
  assert.equal(next(trash), undefined);
});

test("completion Undo reopens a task and lets a withdrawn next occurrence be created again", async () => {
  await db.open();
  const store = useTasks.getState();
  const id = await store.addTask("Daily review", { recurrence: { freq: "daily" } });
  const uid = (await db.tasks.get(id))!.uid;
  const [first, second] = await Promise.all([
    store.changeTaskStatus(id, uid, "complete"),
    store.changeTaskStatus(id, uid, "complete"),
  ]);
  const undo = first ?? second;
  assert.ok(undo?.next);
  assert.ok(!first || !second);
  assert.equal(await db.tasks.count(), 2);

  assert.equal(await store.undoTaskStatus(undo), true);
  assert.equal(await store.undoTaskStatus(undo), false);
  assert.equal((await db.tasks.get(id))!.completedAt, null);
  assert.equal((await db.tasks.get(id))!.recurrenceNextUid, undefined);
  assert.equal(await db.tasks.get(undo.next.id!), undefined);
  assert.deepEqual(useTasks.getState().tasks.map((row) => row.id), [id]);

  const again = await store.changeTaskStatus(id, uid, "complete");
  assert.equal(again?.next?.uid, undo.next.uid);
  assert.equal(await db.tasks.count(), 2);
});

test("completion Undo preserves a next occurrence with edits, focus history, or an existing synced identity", async () => {
  await db.open();
  const store = useTasks.getState();
  const ids: number[] = [];
  for (const kind of ["edited", "tracked", "synced"] as const) {
    const id = await store.addTask(kind, { recurrence: { freq: "daily" } });
    const task = (await db.tasks.get(id))!;
    if (kind === "synced") await db.tasks.add(taskSuccessor(task)!);
    const undo = await store.changeTaskStatus(id, task.uid, "complete");
    assert.ok(undo);
    if (kind === "edited") {
      await store.updateTask(undo.next!.id!, { title: "Edited occurrence" });
    } else if (kind === "tracked") {
      await db.focus.add({ taskUid: undo.next!.uid, tag: "Work", startTime: at, endTime: new Date(at.getTime() + 60_000) });
    } else {
      assert.equal(undo.next, undefined);
    }
    const nextUid = (await db.tasks.get(id))!.recurrenceNextUid!;
    assert.equal(await store.undoTaskStatus(undo), true);
    const reopened = (await db.tasks.get(id))!;
    assert.equal(reopened.completedAt, null);
    assert.equal(reopened.recurrenceNextUid, nextUid);
    const next = await db.tasks.where("uid").equals(nextUid).first();
    assert.ok(next);
    assert.equal(next.title, kind === "edited" ? "Edited occurrence" : kind);
    ids.push(id);
  }
  assert.equal(await db.tasks.count(), ids.length * 2);
});

test("delete Undo restores a repeating task and its co-trashed child without reverting completion", async () => {
  await db.open();
  const store = useTasks.getState();
  const id = await store.addTask("Repeating parent", { recurrence: { freq: "daily" } });
  const uid = (await db.tasks.get(id))!.uid;
  const child = await store.addTask("Child", { parentId: id });
  const completed = await store.changeTaskStatus(id, uid, "complete");
  assert.ok(completed?.next);
  const deleted = await store.changeTaskStatus(id, uid, "delete");
  assert.ok(deleted);
  assert.deepEqual((await db.tasks.get(child))!.deletedAt, deleted.at);
  assert.equal(await store.undoTaskStatus(completed), false);
  assert.equal(await store.undoTaskStatus(deleted), true);
  assert.equal(await store.undoTaskStatus(deleted), false);
  assert.equal((await db.tasks.get(child))!.deletedAt, null);
  assert.deepEqual((await db.tasks.get(id))!.completedAt, completed.at);
  assert.ok(await db.tasks.get(completed.next.id!));
});

test("shared task actions publish an actionable completion and deletion notice", async (t) => {
  await db.open();
  const dismiss = t.mock.method(toast, "dismiss", (id?: string | number) => id ?? 0);
  const store = useTasks.getState();
  const id = await store.addTask("Daily review", { recurrence: { freq: "daily" } });
  const task = (await db.tasks.get(id))!;
  await setTaskDone(task);
  const completed = useTaskUndoNotice.getState();
  assert.ok(completed);
  assert.equal(completed.title, "Task done");
  assert.match(completed.description, /Daily review · Next occurrence added for/);
  await completed.undo();
  assert.equal(useTaskUndoNotice.getState(), null);
  assert.equal(await db.tasks.count(), 1);

  let closed = false;
  await deleteTask(task, () => { closed = true; });
  const deleted = useTaskUndoNotice.getState();
  assert.ok(deleted);
  assert.equal(deleted.title, "Task deleted");
  assert.equal(deleted.description, "Daily review");
  assert.ok(closed);
  await deleted.undo();
  assert.equal(useTaskUndoNotice.getState(), null);
  assert.equal((await db.tasks.get(id))!.deletedAt, null);
  assert.deepEqual(dismiss.mock.calls.map(({ arguments: args }) => args[0]), [completed.id, deleted.id]);
});

test("a synced successor is reused, and failed successor writes roll back completion and store state", async () => {
  await db.open();
  const store = useTasks.getState();
  const id = await store.addTask("Daily", { recurrence: { freq: "daily" } });
  const before = (await db.tasks.get(id))!;
  const synced = taskSuccessor(before, at)!;
  await db.tasks.add(synced);
  await store.loadTasks();
  await store.updateTask(id, { completedAt: at });
  assert.equal(await db.tasks.count(), 2);
  assert.equal((await db.tasks.get(id))!.recurrenceNextUid, synced.uid);
  const other = await store.addTask("Other daily", { recurrence: { freq: "daily" } });
  const state = useTasks.getState().tasks;
  const fail = () => { throw new Error("Insert failed"); };
  db.tasks.hook("creating", fail);
  try {
    await assert.rejects(store.updateTask(other, { completedAt: at }), /Insert failed/);
    assert.equal((await db.tasks.get(other))!.completedAt, undefined);
    assert.equal((await db.tasks.get(other))!.recurrenceNextUid, undefined);
    assert.equal(await db.tasks.count(), 3);
    assert.equal(useTasks.getState().tasks, state);
  } finally { db.tasks.hook("creating").unsubscribe(fail); }
});

test("manual durations parse strictly and contribute alongside only linked focus sessions", () => {
  for (const [input, expected] of [["2h", 120], ["90m", 90], ["1h30", 90], ["1h30m", 90], ["1h 30m", 90], ["1.5h", 90], ["45", 45], [" 2H ", 120], ["0", 0]] as const) assert.equal(parseLoggedMinutes(input), expected, input);
  for (const input of ["", "-5", "-1h", "1h-30", "2 hours", "2h junk", "Infinity", "NaN", "99999999999999999h"]) assert.equal(parseLoggedMinutes(input), null, input);
  const session = { taskUid: task.uid, tag: "Work", startTime: at, endTime: new Date(at.getTime() + 30 * 60000) };
  assert.equal(taskMinutes({ ...task, loggedMinutes: 120 }, [session, { ...session, taskUid: "other" }, { ...session, taskUid: undefined }]), 150);
  assert.equal(taskMinutes({ ...task, uid: undefined, loggedMinutes: 120 }, [session, { ...session, taskUid: undefined }]), 120);
  assert.equal(taskMinutes({ ...task, loggedMinutes: -5 }, []), 0);
});

test("manual logging is additive under concurrent clicks, editable and clearable without sessions or rewards", async () => {
  await db.open();
  const store = useTasks.getState();
  const id = await store.addTask("Offline work", { estimateMinutes: 60 });
  const beforeRewards = await db.rewards.toArray();
  await Promise.all([store.logTime(id, 15), store.logTime(id, 30), store.logTime(id, 60)]);
  assert.equal((await db.tasks.get(id))!.loggedMinutes, 105);
  assert.equal(taskMinutes(useTasks.getState().tasks.find(row => row.id === id)!, []), 105);
  await store.updateTask(id, { loggedMinutes: 120 });
  assert.equal((await db.tasks.get(id))!.loggedMinutes, 120);
  await store.updateTask(id, { loggedMinutes: 0 });
  assert.equal((await db.tasks.get(id))!.loggedMinutes, 0);
  assert.equal(await db.focus.count(), 0);
  assert.deepEqual(await db.rewards.toArray(), beforeRewards);
  for (const loggedMinutes of [-1, NaN, Infinity]) {
    await assert.rejects(store.logTime(id, loggedMinutes), /Logged time/);
    await assert.rejects(store.updateTask(id, { loggedMinutes }), /Logged time/);
    await assert.rejects(store.addTask("Invalid", { loggedMinutes }), /Logged time/);
  }
  await assert.rejects(store.updateTask(id, { recurrence: { freq: "daily", interval: 0 } }), /repeat rule/);
});

test("recurrence, spawn guards and manual totals survive backups and sync untouched; malformed values are rejected", async () => {
  await db.open();
  const repeated: Task = { ...task, recurrence: { freq: "weekly", interval: 2, days: [1, 3], until: "2027-01-01" }, recurrenceNextUid: "next-task", loggedMinutes: 120 };
  const restored = deserializeTask(JSON.parse(JSON.stringify(serializeTask(repeated))));
  assert.deepEqual(restored.recurrence, repeated.recurrence);
  assert.equal(restored.recurrenceNextUid, repeated.recurrenceNextUid);
  assert.equal(restored.loggedMinutes, 120);
  const col = COLLECTION_BY_KEY.get("tasks")!;
  const wire = await toWire(col, repeated as unknown as Record<string, unknown>, new IdCache());
  const decoded = await fromWire(col, JSON.parse(JSON.stringify(wire)), repeated.uid!, new IdCache());
  assert.deepEqual(decoded.row.recurrence, repeated.recurrence);
  assert.equal(decoded.row.loggedMinutes, 120);
  assert.equal(decoded.row.recurrenceNextUid, "next-task");
  await db.tasks.add(repeated);
  const backup = await SaveManager.exportJSON();
  await SaveManager.importJSON(JSON.parse(JSON.stringify(backup)));
  assert.deepEqual((await db.tasks.toArray())[0].recurrence, repeated.recurrence);
  assert.equal((await db.tasks.toArray())[0].loggedMinutes, 120);
  for (const invalid of [null, { freq: "yearly" }, { freq: "daily", interval: 0 }, { freq: "weekly", days: [7] }, { freq: "monthly", until: "2026-02-30" }]) assert.equal(validTaskRecurrence(invalid), false);
  assert.throws(() => deserializeTask({ ...serializeTask(task), loggedMinutes: -1 }), /invalid task/);
  assert.throws(() => deserializeTask({ ...serializeTask(task), recurrence: { freq: "daily", interval: 0 } }), /invalid task/);
});

test("stars toggle, list only active tasks oldest first, carry to repeat successors and survive backups and sync", async () => {
  await db.open();
  const store = useTasks.getState();
  const first = await store.addTask("First", { recurrence: { freq: "daily" } });
  const second = await store.addTask("Second");
  const done = await store.addTask("Done");
  await store.toggleStar(done);
  assert.equal(typeof useTasks.getState().tasks.find((t) => t.id === done)!.starredAt, "number");
  await store.updateTask(second, { starredAt: 1000 });
  await store.updateTask(first, { starredAt: 2000 });
  await store.updateTask(done, { completedAt: at });
  let tasks = useTasks.getState().tasks;
  assert.deepEqual(starredTasks(tasks).map((t) => t.title), ["Second", "First"]);
  assert.notEqual(tasks.find((t) => t.id === done)!.starredAt, null);
  await store.updateTask(second, { deletedAt: at });
  await store.updateTask(first, { completedAt: at });
  tasks = useTasks.getState().tasks;
  const original = tasks.find((t) => t.id === first)!;
  const successor = tasks.find((t) => t.uid === original.recurrenceNextUid)!;
  assert.equal(successor.starredAt, original.starredAt);
  assert.deepEqual(starredTasks(tasks).map((t) => t.uid), [successor.uid]);
  await store.toggleStar(successor.id!);
  assert.equal((await db.tasks.get(successor.id!))!.starredAt, null);
  const starred: Task = { ...task, starredAt: 1_700_000_000_000 };
  assert.equal(deserializeTask(JSON.parse(JSON.stringify(serializeTask(starred)))).starredAt, starred.starredAt);
  const col = COLLECTION_BY_KEY.get("tasks")!;
  const wire = await toWire(col, starred as unknown as Record<string, unknown>, new IdCache());
  const decoded = await fromWire(col, JSON.parse(JSON.stringify(wire)), starred.uid!, new IdCache());
  assert.equal(decoded.row.starredAt, starred.starredAt);
});
