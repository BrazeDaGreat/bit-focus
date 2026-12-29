import type { JSX } from "react";
import type { Task } from "@/lib/tasks";
import { cn } from "@/lib/utils";
import { TaskCompletionCheck } from "@/components/tasks/TaskCompletionCheck";
import { setTaskDone, useTaskCompleting } from "@/components/tasks/task-actions";

/** The tick on a task: a 28px box inside a 48px target. Its edge carries priority. */
export default function TaskTick({ task }: { task: Task }): JSX.Element {
  const completing = useTaskCompleting(task);
  const done = !!task.completedAt || completing;
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={done}
      aria-label={task.completedAt ? `Reopen ${task.title}` : `Complete ${task.title}`}
      aria-disabled={completing || !!task.deletedAt}
      onClick={() => void setTaskDone(task)}
      className="group grid size-12 shrink-0 touch-manipulation place-items-center rounded-xl focus-visible:outline-2 focus-visible:outline-primary"
    >
      <span
        className={cn(
          "grid size-7 place-items-center rounded-lg border-2 motion-safe:transition-colors motion-safe:duration-150",
          done
            ? "border-primary bg-primary text-primary-foreground"
            : task.priority === 3
            ? "border-destructive"
            : task.priority === 2
            ? "border-primary/60"
            : "border-muted-foreground/40"
        )}
      >
        <TaskCompletionCheck checked={done} className="size-5" />
      </span>
    </button>
  );
}
