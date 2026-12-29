import type { Task } from "@/lib/tasks";
import { useTaskUndoNotice } from "./task-actions";
import styles from "./task-completion.module.css";

/** A task sheet owns keyboard focus, so its latest Undo is available inside it. */
export function TaskUndoNotice({ task }: { task: Task }) {
  const notice = useTaskUndoNotice((notice) =>
    notice && (notice.taskId === task.id || notice.parentId === task.id) ? notice : null,
  );
  if (!notice) return null;
  return (
    <div className={`${styles.undoNotice} flex shrink-0 items-center gap-3 rounded-xl bg-muted/60 px-3 py-1.5 text-sm`}>
      <div role="status" className="min-w-0 flex-1">
        <p className="font-medium">{notice.title}</p>
        <p className="break-words text-xs text-muted-foreground phone:text-sm">{notice.description}</p>
      </div>
      <button type="button" onClick={notice.undo}
        className="min-h-9 shrink-0 rounded-lg bg-background px-3 text-sm font-medium hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary phone:min-h-12">
        Undo
      </button>
    </div>
  );
}
