import { toast } from "sonner";
import { taskSaveFailed } from "@/components/tasks/task-save-failed";
import { useTasks } from "@/hooks/useTasks";
import type { Task } from "@/lib/tasks";

/** Save a change to a task, offering another try when it fails. */
export function saveTask(id: number, updates: Partial<Task>): Promise<boolean> {
  return useTasks
    .getState()
    .updateTask(id, updates)
    .then(() => true)
    .catch((error) => {
      taskSaveFailed("the task", error, () => void saveTask(id, updates));
      return false;
    });
}

/** Tick a task off or put it back. Rows leave the list at once, so ticking offers Undo. */
export async function setTaskDone(task: Task, done: boolean): Promise<void> {
  const saved = await saveTask(task.id!, { completedAt: done ? new Date() : null });
  if (!saved || !done) return;
  toast("Task done", {
    id: "task-done",
    description: task.title,
    action: { label: "Undo", onClick: () => void saveTask(task.id!, { completedAt: null }) },
  });
}
