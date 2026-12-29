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
