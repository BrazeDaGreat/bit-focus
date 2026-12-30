"use client";

import { useRef, useState } from "react";
import { format } from "date-fns";
import { useTasks } from "@/hooks/useTasks";
import { isTaskOverdue, subtaskProgress, taskDeadline, type Task } from "@/lib/tasks";
import { cn } from "@/lib/utils";
import { taskSaveFailed } from "./task-save-failed";
import { TaskCompletionCheck } from "./TaskCompletionCheck";
import { setTaskDone, useTaskCompleting } from "./task-actions";

export function TaskSubtasks({ task, onOpen }: { task: Task; onOpen: (task: Task) => void }) {
  const tasks = useTasks((s) => s.tasks);
  const addTask = useTasks((s) => s.addTask);
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  if (task.parentId != null || task.id == null) return null;
  const children = tasks.filter((child) => child.parentId === task.id && !child.deletedAt).sort((a, b) => a.order - b.order);
  const progress = subtaskProgress(tasks, task.id);
  return (
    <section className="space-y-2" aria-label="Subtasks">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-medium text-muted-foreground">Subtasks</h3>
        <span className="font-mono text-xs tabular-nums text-muted-foreground">{progress.done}/{progress.total}</span>
      </div>
      <div className="rounded-xl bg-muted/40 p-1">
        {children.map((child) => <SubtaskRow key={child.id} task={child} disabled={!!task.deletedAt} onOpen={onOpen} />)}
        {!task.deletedAt && <form onSubmit={async (event) => {
          event.preventDefault();
          if (!title.trim() || busy) return;
          setBusy(true);
          try { await addTask(title, { parentId: task.id }); setTitle(""); }
          catch (error) { taskSaveFailed("the subtask", error, () => input.current?.form?.requestSubmit()); }
          finally { setBusy(false); input.current?.focus(); }
        }}>
          <input ref={input} value={title} onChange={(event) => setTitle(event.target.value)} aria-label="Add a subtask" placeholder="Add a subtask"
            readOnly={busy} className="h-9 w-full rounded-lg bg-transparent px-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
        </form>}
      </div>
    </section>
  );
}

function SubtaskRow({ task, disabled, onOpen }: { task: Task; disabled: boolean; onOpen: (task: Task) => void }) {
  const completing = useTaskCompleting(task);
  const done = completing || !!task.completedAt;
  const due = taskDeadline(task);
  return (
    <div className="flex items-center gap-2 rounded-lg px-2 py-2 hover:bg-muted/50">
      <button type="button" role="checkbox" aria-checked={done} aria-label={task.completedAt ? `Reopen ${task.title}` : `Complete ${task.title}`}
        disabled={disabled} aria-disabled={completing} onClick={() => void setTaskDone(task)}
        className={cn("grid size-4 shrink-0 place-items-center rounded-full ring-1 ring-inset focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-safe:transition-colors motion-safe:duration-150",
          done ? "bg-primary text-primary-foreground ring-primary" : "ring-muted-foreground/40 enabled:hover:ring-primary enabled:hover:bg-primary/20 enabled:focus-visible:bg-primary/20")}>
        <TaskCompletionCheck checked={done} className="size-3" />
      </button>
      <button type="button" onClick={() => onOpen(task)} className="min-w-0 flex-1 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <p className={cn("truncate text-sm", done && "text-muted-foreground line-through")}>{task.title}</p>
        {due && <p className={cn("font-mono text-xs tabular-nums", isTaskOverdue(task) ? "text-destructive" : "text-muted-foreground")}>{format(due, task.dueTime ? "MMM d · h:mm a" : "MMM d")}</p>}
      </button>
    </div>
  );
}
