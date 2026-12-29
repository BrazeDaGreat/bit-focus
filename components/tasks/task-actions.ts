import { create } from "zustand";
import type { CSSProperties } from "react";
import { format } from "date-fns";
import { toast } from "sonner";
import { useTasks, type TaskUndo } from "@/hooks/useTasks";
import { taskDeadline, type Task } from "@/lib/tasks";
import { taskSaveFailed } from "./task-save-failed";

const TASK_COMPLETION_ANIMATION_MS = 320;
const UNDO_NOTICE_MS = 6500;
export const taskCompletionStyle = { "--task-completion-duration": `${TASK_COMPLETION_ANIMATION_MS}ms` } as CSSProperties;

export const useCompletingTasks = create<ReadonlySet<number>>(() => new Set());
interface TaskUndoNotice {
  id: string | number;
  taskId: number;
  parentId: Task["parentId"];
  title: string;
  description: string;
  undo: () => Promise<void>;
}

export const useTaskUndoNotice = create<TaskUndoNotice | null>(() => null);

export function useTaskCompleting(task: Task) {
  return useCompletingTasks((ids) => task.id != null && ids.has(task.id));
}

function showUndo(task: Task, receipt: TaskUndo, title: string, description: string) {
  let undoing = false;
  const onUndo = async () => {
    if (undoing) return;
    undoing = true;
    try {
      if (!(await useTasks.getState().undoTaskStatus(receipt))) {
        toast.info("This task has already changed");
      }
      clearNotice(id);
      toast.dismiss(id);
    } catch (error) {
      taskSaveFailed("Undo", error, () => void onUndo());
    } finally {
      undoing = false;
    }
  };
  const id = toast(title, {
    description,
    duration: UNDO_NOTICE_MS,
    className: "task-undo-toast",
    action: { label: "Undo", onClick: (event) => { event.preventDefault(); void onUndo(); } },
    onDismiss: () => clearNotice(id),
    onAutoClose: () => clearNotice(id),
  });
  useTaskUndoNotice.setState({ id, taskId: receipt.id, parentId: task.parentId, title, description, undo: onUndo }, true);
}

function clearNotice(id: TaskUndoNotice["id"]) {
  useTaskUndoNotice.setState((notice) => notice?.id === id ? null : notice, true);
}

export async function setTaskDone(task: Task) {
  const id = task.id;
  if (id == null || task.deletedAt || useCompletingTasks.getState().has(id)) return;
  const done = !!task.completedAt;
  if (!done) useCompletingTasks.setState((ids) => new Set(ids).add(id), true);
  try {
    if (!done && typeof window !== "undefined" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      await new Promise<void>((resolve) => setTimeout(resolve, TASK_COMPLETION_ANIMATION_MS));
    }
    const undo = await useTasks.getState().changeTaskStatus(id, task.uid, done ? "reopen" : "complete");
    if (!undo || done) return;
    const next = undo.next && taskDeadline(undo.next);
    showUndo(task, undo, "Task done",
      next ? `${task.title} · Next occurrence added for ${format(next, "MMM d")}` : task.title);
  } catch (error) {
    taskSaveFailed("the task", error, () => void setTaskDone(task));
  } finally {
    if (!done) useCompletingTasks.setState((ids) => {
      const remaining = new Set(ids);
      remaining.delete(id);
      return remaining;
    }, true);
  }
}

export async function deleteTask(task: Task, onDeleted?: () => void) {
  if (task.id == null) return;
  try {
    const undo = await useTasks.getState().changeTaskStatus(task.id, task.uid, "delete");
    if (!undo) return;
    showUndo(task, undo, "Task deleted", task.title);
    onDeleted?.();
  } catch (error) {
    taskSaveFailed("the task", error, () => void deleteTask(task, onDeleted));
  }
}
