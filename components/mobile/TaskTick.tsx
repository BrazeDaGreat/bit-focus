import type { JSX } from "react";
import { Check } from "lucide-react";
import type { Task } from "@/lib/tasks";
import { cn } from "@/lib/utils";
import { setTaskDone } from "./task-actions";

/** The tick on a task: a 28px box inside a 48px target. Its edge carries priority. */
export default function TaskTick({ task }: { task: Task }): JSX.Element {
  const done = !!task.completedAt;
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={done}
      aria-label={done ? `Reopen ${task.title}` : `Complete ${task.title}`}
      onClick={() => void setTaskDone(task, !done)}
      className="group grid size-12 shrink-0 touch-manipulation place-items-center rounded-xl focus-visible:outline-2 focus-visible:outline-primary"
    >
      <span
        className={cn(
          "grid size-7 place-items-center rounded-lg border-2 transition-colors duration-150 group-active:bg-primary/12",
          done
            ? "border-primary bg-primary text-primary-foreground"
            : task.priority === 3
            ? "border-destructive"
            : task.priority === 2
            ? "border-primary/60"
            : "border-muted-foreground/40"
        )}
      >
        {done && <Check className="size-5" strokeWidth={3} aria-hidden="true" />}
      </span>
    </button>
  );
}
