import { create } from "zustand";
import db from "@/lib/db";
import { migrateTasks } from "@/lib/task-migration";
import type { Task, TaskFilter, TaskCriteria } from "@/lib/tasks";
import { taskSuccessor, validTaskRecurrence } from "@/lib/tasks";
import { noteChange } from "@/lib/sync/tracker";
import { createStoreLoader, loadErrorMessage } from "@/lib/store-loader";

type BatchTask = Pick<Task, "title" | "description" | "dueDate" | "dueDay" | "dueTime" | "estimateMinutes"> & {
  projectId: number | null;
  tags?: Task["tags"];
};

type TaskAction = "complete" | "reopen" | "delete";

export interface TaskUndo {
  id: number;
  uid: Task["uid"];
  field: "completedAt" | "deletedAt";
  at: Date;
  next?: Task;
}

type StatusChange =
  | { action: TaskAction; uid: Task["uid"] }
  | { undo: TaskUndo };

interface TasksState {
  tasks: Task[];
  filters: TaskFilter[];
  /** True until the first load settles. A later refresh never sets it again. */
  loading: boolean;
  /** Why the last load failed. Tasks already held stay in place. */
  error: string | null;
  loadTasks: () => Promise<void>;
  /** Load when nothing is held yet, or the stored tasks changed. Use this on page visits. */
  ensureLoaded: () => Promise<void>;
  addTask: (title: string, defaults?: Partial<Task>) => Promise<number>;
  addTasks: (drafts: BatchTask[]) => Promise<void>;
  updateTask: (id: number, updates: Partial<Task>) => Promise<void>;
  updateMany: (ids: number[], updates: Partial<Task>) => Promise<void>;
  changeTaskStatus: (id: number, uid: Task["uid"], action: TaskAction) => Promise<TaskUndo | null>;
  undoTaskStatus: (undo: TaskUndo) => Promise<boolean>;
  toggleStar: (id: number) => Promise<void>;
  logTime: (id: number, minutes: number) => Promise<void>;
  removeForever: (id: number) => Promise<void>;
  saveFilter: (name: string, criteria: TaskCriteria) => Promise<void>;
  deleteFilter: (id: number) => Promise<void>;
}

function validateTaskFields(fields: Partial<Task>) {
  for (const field of ["estimateMinutes", "loggedMinutes"] as const) {
    const value = fields[field];
    if (value !== undefined && (!Number.isFinite(value) || value < 0))
      throw new Error(`${field === "loggedMinutes" ? "Logged time" : "Estimate"} must be zero or more minutes`);
  }
  if (fields.recurrence != null && !validTaskRecurrence(fields.recurrence))
    throw new Error("Choose a valid repeat rule");
}

function sameTaskSnapshot(task: Task, snapshot: Task) {
  const keys = new Set([...Object.keys(task), ...Object.keys(snapshot)]) as Set<keyof Task>;
  return [...keys].every((key) => JSON.stringify(task[key]) === JSON.stringify(snapshot[key]));
}

function newTask(title: string, defaults: Partial<Task>): Task {
  if (!title.trim()) throw new Error("Enter a task title");
  validateTaskFields(defaults);
  const now = new Date();
  return {
    description: "",
    tags: [],
    estimateMinutes: 0,
    priority: 0,
    order: now.getTime(),
    ...defaults,
    title: title.trim(),
    uid: crypto.randomUUID(),
    createdAt: now,
    updatedAt: now,
  };
}

export async function ensureTaskMigration() {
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
}

export const useTasks = create<TasksState>((set, get) => {
  const loader = createStoreLoader(
    ["task_items", "task_filters"],
    async () => {
      await ensureTaskMigration();
      const [tasks, filters] = await Promise.all([db.tasks.toArray(), db.taskFilters.toArray()]);
      const uids = tasks.flatMap((task) => (task.uid ? [task.uid] : []));
      const tracked = await db.syncState.bulkGet(uids.map((uid): [string, string] => ["tasks", uid]));
      uids.forEach((uid, i) => { if (!tracked[i]) noteChange("tasks", uid); });
      return { tasks, filters };
    },
    ({ tasks, filters }) => set({ tasks, filters, loading: false, error: null }),
    (error) => set({ loading: false, error: loadErrorMessage(error) }),
  );

  async function writeTasks(ids: number[], updates: Partial<Task>, status?: StatusChange) {
    const { id: _id, uid: _uid, createdAt: _createdAt, recurrenceNextUid: _nextUid, ...changes } = updates;
    void _id;
    void _uid;
    void _createdAt;
    void _nextUid;
    if (changes.title !== undefined) {
      changes.title = changes.title.trim();
      if (!changes.title) throw new Error("Enter a task title");
    }
    validateTaskFields(changes);
    changes.updatedAt = new Date();
    const changed = new Map<number, Task>();
    const added: Task[] = [];
    const undo = status && "undo" in status ? status.undo : undefined;
    const next = undo?.next;
    const tables = next
      ? [db.tasks, db.taskAttachments, db.focus, db.timeblocks, db.timeblockTemplates]
      : [db.tasks];
    let removed: number | undefined;
    const applied = await db.transaction("rw", tables, async () => {
      const rows = await db.tasks.toArray();
      if (status) {
        const task = rows.find((row) => row.id === ids[0]);
        if (!task || task.uid !== ("undo" in status ? status.undo.uid : status.uid)) return false;
        if ("undo" in status) {
          const { field, at } = status.undo;
          if (!task[field] || new Date(task[field]).getTime() !== at.getTime()) return false;
          if (field === "completedAt" && task.deletedAt) return false;
        } else if (task.deletedAt ||
            (status.action === "complete" && task.completedAt) ||
            (status.action === "reopen" && !task.completedAt)) {
          return false;
        }
      }
      // Only withdraw the occurrence this action created, and only if no work
      // has since been attached to it. Ordinary reopening keeps the series.
      if (next?.uid && next.id != null) {
        const successor = rows.find((row) => row.id === next.id && row.uid === next.uid);
        const original = rows.find((row) => row.id === undo?.id);
        if (successor && original?.recurrenceNextUid === next.uid &&
            sameTaskSnapshot(successor, next) &&
            !rows.some((row) => row.parentId === successor.id)) {
          const uid = next.uid;
          const [file, session, block, template] = await Promise.all([
            db.taskAttachments.where("taskUid").equals(uid).first(),
            db.focus.where("taskUid").equals(uid).first(),
            db.timeblocks.where("taskUid").equals(uid).first(),
            db.timeblockTemplates.filter((row) => row.blocks.some((entry) => entry.taskUid === uid)).first(),
          ]);
          if (!file && !session && !block && !template) {
            await db.tasks.delete(next.id);
            removed = next.id;
          }
        }
      }
      const retained = removed === undefined ? rows : rows.filter((row) => row.id !== removed);
      const staged = new Map(retained.map((task) => [task.id!, { ...task }]));
      const selected = new Set(ids);
      for (const id of selected) {
        const task = staged.get(id);
        if (task) Object.assign(task, changes);
      }
      if (removed !== undefined) delete staged.get(undo!.id)!.recurrenceNextUid;
      for (const before of retained.filter((task) => selected.has(task.id!))) {
        const current = staged.get(before.id!)!;
        if (changes.parentId != null) {
          const parent = staged.get(changes.parentId);
          if (!parent || parent.deletedAt) throw new Error("Parent task not found");
          if (changes.projectId === undefined) current.projectId = parent.projectId ?? null;
        }
        for (const child of staged.values()) {
          if (child.parentId !== before.id) continue;
          if (changes.projectId !== undefined) child.projectId = current.projectId ?? null;
          if (changes.deletedAt && !child.deletedAt && !child.completedAt)
            child.deletedAt = changes.deletedAt;
          if (changes.deletedAt === null && before.deletedAt && child.deletedAt &&
              new Date(child.deletedAt).getTime() === new Date(before.deletedAt).getTime())
            child.deletedAt = null;
        }
      }
      for (const task of staged.values()) {
        if (task.parentId == null) continue;
        const parent = staged.get(task.parentId);
        if (!parent || parent.id === task.id || parent.parentId != null)
          throw new Error("Subtasks can only be one level deep");
        if ((task.projectId ?? null) !== (parent.projectId ?? null))
          throw new Error("Subtasks must stay in their parent's project");
      }
      for (const before of retained) {
        if (!selected.has(before.id!) || before.completedAt || !changes.completedAt) continue;
        const current = staged.get(before.id!)!;
        const successor = taskSuccessor(current, new Date(changes.completedAt));
        if (!successor) continue;
        const existing = await db.tasks.where("uid").equals(successor.uid!).first();
        if (!existing) {
          const id = await db.tasks.add(successor);
          added.push({ ...successor, id });
        }
        current.recurrenceNextUid = successor.uid;
      }
      for (const before of retained) {
        const next = staged.get(before.id!)!;
        if (selected.has(before.id!) || next.projectId !== before.projectId || next.deletedAt !== before.deletedAt) {
          next.updatedAt = changes.updatedAt!;
          await db.tasks.put(next);
          changed.set(before.id!, next);
        }
      }
      return true;
    });
    if (applied) {
      set((state) => ({
        tasks: [...(removed === undefined ? state.tasks : state.tasks.filter((task) => task.id !== removed))
          .map((task) => changed.get(task.id!) ?? task), ...added],
      }));
    }
    return { applied, next: added[0] };
  }


  return {
  tasks: [],
  filters: [],
  loading: true,
  error: null,
  loadTasks: () => loader.load(),
  ensureLoaded: () => loader.ensure(),
  addTask: async (title, defaults = {}) => {
    const task = newTask(title, defaults);
    const id = await db.transaction("rw", db.tasks, async () => {
      if (task.parentId != null) {
        const parent = await db.tasks.get(task.parentId);
        if (!parent || parent.deletedAt) throw new Error("Parent task not found");
        if (parent.parentId != null) throw new Error("Subtasks can only be one level deep");
        task.projectId = parent.projectId ?? null;
      }
      return db.tasks.add(task);
    });
    set((state) => ({ tasks: [...state.tasks, { ...task, id }] }));
    return id;
  },
  addTasks: async (drafts) => {
    if (!drafts.length) return;
    const tasks = drafts.map(({ title, projectId, description, dueDate, dueDay, dueTime, estimateMinutes, tags = [] }) =>
      newTask(title, { projectId, description, dueDate, dueDay, dueTime, estimateMinutes, tags, primaryTag: tags[0] ?? null }),
    );
    // A project can be archived or deleted while the user reviews the drafts.
    const ids = await db.transaction("rw", db.projects, db.tasks, async () => {
      const destinations = new Set(drafts.map((draft) => draft.projectId));
      const projects = await db.projects.bulkGet([...destinations].filter((id) => id !== null));
      if (projects.some((project) => !project || project.status === "Closed"))
        throw new Error("Choose an available project");
      return db.tasks.bulkAdd(tasks, { allKeys: true });
    });
    const added = tasks.map((task, index) => ({ ...task, id: ids[index] }));
    set((state) => ({ tasks: [...state.tasks, ...added] }));
  },
  updateTask: async (id, updates) => get().updateMany([id], updates),
  updateMany: async (ids, updates) => {
    await writeTasks(ids, updates);
  },
  changeTaskStatus: async (id, uid, action) => {
    const at = new Date();
    const field = action === "delete" ? "deletedAt" : "completedAt";
    const { applied, next } = await writeTasks([id], { [field]: action === "reopen" ? null : at }, { action, uid });
    return applied ? { id, uid, field, at, next } : null;
  },
  undoTaskStatus: async (undo) => {
    const { applied } = await writeTasks([undo.id], { [undo.field]: null }, { undo });
    return applied;
  },
  toggleStar: async (id) => {
    const task = get().tasks.find((row) => row.id === id);
    if (!task) throw new Error("Task not found");
    await get().updateMany([id], { starredAt: task.starredAt != null ? null : Date.now() });
  },
  logTime: async (id, minutes) => {
    if (!Number.isFinite(minutes) || minutes < 0) throw new Error("Logged time must be zero or more minutes");
    const updated = await db.transaction("rw", db.tasks, async () => {
      const task = await db.tasks.get(id);
      if (!task || task.deletedAt) throw new Error("Task not found");
      const loggedMinutes = (task.loggedMinutes ?? 0) + minutes;
      validateTaskFields({ loggedMinutes });
      const next = { ...task, loggedMinutes, updatedAt: new Date() };
      await db.tasks.put(next);
      return next;
    });
    set((state) => ({ tasks: state.tasks.map((task) => task.id === id ? updated : task) }));
  },
  removeForever: async (id) => {
    const removed = new Set<number>();
    // Remove the source too: restoring an old issue must not recreate deleted tasks.
    await db.transaction(
      "rw",
      [db.tasks, db.taskAttachments, db.issues, db.table("tasks")],
      async () => {
        const parent = await db.tasks.get(id);
        const children = await db.tasks.where("parentId").equals(id).toArray();
        for (const task of [...(parent ? [parent] : []), ...children]) {
          if (task.legacyIssueUid)
            await db.issues.where("uid").equals(task.legacyIssueUid).delete();
          if (task.uid?.startsWith("old-task:"))
            await db.table("tasks").filter((row) => `old-task:${row.uid}` === task.uid).delete();
          if (task.uid) await db.taskAttachments.where("taskUid").equals(task.uid).delete();
          await db.tasks.delete(task.id!);
          removed.add(task.id!);
        }
      },
    );
    set((state) => ({ tasks: state.tasks.filter((t) => !removed.has(t.id!)) }));
  },
  saveFilter: async (name, criteria) => {
    const now = new Date();
    const filter: TaskFilter = {
      name: name.trim(),
      criteria,
      uid: crypto.randomUUID(),
      createdAt: now,
      updatedAt: now,
    };
    if (!filter.name) throw new Error("Enter a filter name");
    const id = await db.taskFilters.add(filter);
    set((state) => ({ filters: [...state.filters, { ...filter, id }] }));
  },
  deleteFilter: async (id) => {
    await db.taskFilters.delete(id);
    set((state) => ({ filters: state.filters.filter((f) => f.id !== id) }));
  },
  };
});
