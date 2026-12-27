/**
 * Phone Tasks
 *
 * The one order tasks appear in on phones, shared by the Tasks screen and the
 * timer's picker: what is due, then what is starred, then the rest.
 *
 * @fileoverview Task grouping for the phone interface
 */

import { differenceInCalendarDays, format, isSameYear } from "date-fns";
import { dayBounds, taskDeadline, type Task } from "./tasks";

export interface PhoneTaskGroups {
  /** Due today or earlier. */
  due: Task[];
  /** Starred and not already listed as due. */
  starred: Task[];
  later: Task[];
  /** Completed, newest first. */
  done: Task[];
}

function byNext(a: Task, b: Task): number {
  const first = taskDeadline(a)?.getTime() ?? Infinity;
  const second = taskDeadline(b)?.getTime() ?? Infinity;
  return (first === second ? 0 : first - second) || a.order - b.order || (a.id ?? 0) - (b.id ?? 0);
}

/**
 * @param tasks - Every task.
 * @param closedProjects - Ids of archived projects, whose tasks stay out.
 * @param projectId - Only this project, archived or not.
 */
export function groupPhoneTasks(
  tasks: Task[],
  closedProjects: ReadonlySet<number>,
  now = new Date(),
  projectId?: number
): PhoneTaskGroups {
  const inScope = tasks.filter(
    (task) =>
      !task.deletedAt &&
      (projectId !== undefined ? task.projectId === projectId : !closedProjects.has(task.projectId ?? -1))
  );
  const open = inScope.filter((task) => !task.completedAt).sort(byNext);
  const openIds = new Set(open.map((task) => task.id));
  const { end } = dayBounds(now);

  const groups: PhoneTaskGroups = { due: [], starred: [], later: [], done: [] };
  for (const task of open) {
    const deadline = taskDeadline(task);
    if (deadline && deadline < end) groups.due.push(task);
    else if (task.starredAt != null) groups.starred.push(task);
    // A subtask waits inside its parent until it is due or starred itself.
    else if (task.parentId == null || !openIds.has(task.parentId)) groups.later.push(task);
  }
  groups.starred.sort((a, b) => a.starredAt! - b.starredAt! || a.order - b.order);
  groups.done = inScope
    .filter((task) => task.completedAt)
    .sort((a, b) => new Date(b.completedAt!).getTime() - new Date(a.completedAt!).getTime());
  return groups;
}

/** "Today", "Tomorrow 5:00 PM", "Fri, Oct 17"; the year only when it differs. */
export function describeDue(task: Task, now = new Date()): string | null {
  const deadline = taskDeadline(task);
  if (!deadline) return null;
  const days = differenceInCalendarDays(deadline, now);
  const day =
    days === 0
      ? "Today"
      : days === 1
      ? "Tomorrow"
      : days === -1
      ? "Yesterday"
      : format(deadline, isSameYear(deadline, now) ? "EEE, MMM d" : "MMM d, yyyy");
  return task.dueTime ? `${day} ${format(deadline, "h:mm a")}` : day;
}

/** What the timer needs to run on a task. */
export function toTimerTask(task: Task, projects: { id?: number; uid?: string }[]) {
  return {
    uid: task.uid!,
    projectUid: projects.find((project) => project.id === task.projectId)?.uid,
    title: task.title,
    tag: task.primaryTag || task.tags[0] || "Focus",
  };
}
