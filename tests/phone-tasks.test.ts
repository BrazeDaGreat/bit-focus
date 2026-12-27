import { test } from "node:test";
import assert from "node:assert/strict";
import { describeDue, groupPhoneTasks } from "../lib/phone-tasks";
import type { Task } from "../lib/tasks";

const now = new Date(2026, 9, 14, 12);
let id = 0;
const task = (title: string, fields: Partial<Task> = {}): Task => ({
  id: ++id, uid: title, title, description: "", tags: [], estimateMinutes: 0, priority: 0, order: id,
  createdAt: now, updatedAt: now, ...fields,
});
const due = (day: string) => ({ dueDate: new Date(`${day}T00:00:00`), dueDay: day });
const titles = (tasks: Task[]) => tasks.map((t) => t.title);

test("due comes first, then starred in star order, then the rest by date", () => {
  const groups = groupPhoneTasks([
    task("undated"),
    task("next week", due("2026-10-20")),
    task("second star", { starredAt: 2 }),
    task("first star", { starredAt: 1, ...due("2026-10-20") }),
    task("today and starred", { starredAt: 3, ...due("2026-10-14") }),
    task("overdue", due("2026-10-10")),
    task("finished", { completedAt: now }),
    task("trashed", { deletedAt: now }),
    task("archived project", { projectId: 9 }),
  ], new Set([9]), now);
  assert.deepEqual(titles(groups.due), ["overdue", "today and starred"]);
  assert.deepEqual(titles(groups.starred), ["first star", "second star"]);
  assert.deepEqual(titles(groups.later), ["next week", "undated"]);
  assert.deepEqual(titles(groups.done), ["finished"]);
});

test("a subtask shows on its own only when due, starred or left without an open parent", () => {
  const parent = task("parent");
  const closed = task("closed parent", { completedAt: now });
  const groups = groupPhoneTasks([
    parent,
    closed,
    task("waiting", { parentId: parent.id }),
    task("due today", { parentId: parent.id, ...due("2026-10-14") }),
    task("orphan", { parentId: closed.id }),
  ], new Set(), now);
  assert.deepEqual(titles(groups.due), ["due today"]);
  assert.deepEqual(titles(groups.later), ["parent", "orphan"]);
});

test("one project can be shown, archived or not", () => {
  const tasks = [task("a", { projectId: 1 }), task("b", { projectId: 2 }), task("c")];
  assert.deepEqual(titles(groupPhoneTasks(tasks, new Set([1]), now, 1).later), ["a"]);
});

test("due dates read the way people say them", () => {
  const say = (day: string, extra: Partial<Task> = {}) => describeDue(task("t", { ...due(day), ...extra }), now);
  assert.equal(say("2026-10-13"), "Yesterday");
  assert.equal(say("2026-10-14"), "Today");
  assert.equal(say("2026-10-15", { dueDate: new Date(2026, 9, 15, 17), dueTime: true }), "Tomorrow 5:00 PM");
  assert.equal(say("2026-10-23"), "Fri, Oct 23");
  assert.equal(say("2027-01-03"), "Jan 3, 2027");
  assert.equal(describeDue(task("none"), now), null);
});
