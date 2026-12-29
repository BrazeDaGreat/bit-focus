import { draftFields, localDay, projectKey, type DraftGroup, type ReviewTask } from "@/lib/task-drafts";
import { parseLoggedMinutes, type Task } from "@/lib/tasks";

function deadlineIssue(task: ReviewTask): "day" | "time" | null {
  if (!task.day) return task.time ? "day" : null;
  if (!localDay.safeParse(task.day).success) return "day";
  try {
    draftFields({ ...task, notes: "" });
    return null;
  } catch {
    return task.time ? "time" : "day";
  }
}

export function reviewBrainDump(groups: DraftGroup[], projectIds: ReadonlySet<number | undefined>, tasks: Task[]) {
  const byTitle = new Map<string, Task[]>();
  for (const task of tasks) {
    if (task.deletedAt) continue;
    const key = projectKey(task.title);
    const matches = byTitle.get(key) ?? [];
    matches.push(task);
    byTitle.set(key, matches);
  }

  return groups.map((group) => ({
    group,
    invalidDestination: group.tasks.some((task) => task.included) &&
      (group.projectId === undefined || (group.projectId !== null && !projectIds.has(group.projectId))),
    rows: group.tasks.map((task) => {
      const estimateMinutes = task.estimate.trim() ? parseLoggedMinutes(task.estimate) : 0;
      const titleInvalid = task.included && !task.title.trim();
      const matches = task.included && !titleInvalid ? byTitle.get(projectKey(task.title)) : undefined;
      const duplicate = matches?.find((match) => (match.projectId ?? null) === group.projectId) ?? matches?.[0];
      return {
        task,
        estimateMinutes,
        titleInvalid,
        estimateInvalid: task.included && estimateMinutes === null,
        deadlineInvalid: task.included ? deadlineIssue(task) : null,
        duplicate,
      };
    }),
  }));
}
