/**
 * Mobile Task Sheet
 *
 * One task, full screen: its name, when it is due, its subtasks and its notes.
 * Estimates, tags, repeats, priority and attachments are edited on larger
 * screens; notes keep everything they hold.
 *
 * @fileoverview Task detail for phones
 */

"use client";

import { useEffect, useState, type JSX } from "react";
import dynamic from "next/dynamic";
import { addDays, nextMonday } from "date-fns";
import { ChevronLeft, ChevronRight, Play, Star, Trash2 } from "lucide-react";
import { deleteTask, useCompletingTasks, useTaskCompleting } from "@/components/tasks/task-actions";
import { TaskUndoNotice } from "@/components/tasks/TaskUndoNotice";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { useTaskAttachments } from "@/hooks/useAttachments";
import { useProjects } from "@/hooks/useProjects";
import { useTasks } from "@/hooks/useTasks";
import { describeDue } from "@/lib/phone-tasks";
import { dateInput, describeTaskRecurrence, isTaskOverdue, taskDeadline, taskDeadlineFields, type Task } from "@/lib/tasks";
import { cn } from "@/lib/utils";
import { saveTask } from "./task-actions";
import TaskTick from "./TaskTick";

const TaskNotesEditor = dynamic(() => import("@/components/tasks/TaskNotesEditor").then((m) => m.TaskNotesEditor), {
  ssr: false,
  loading: () => <Skeleton aria-label="Loading notes" className="h-48 rounded-2xl animate-none motion-safe:animate-pulse" />,
});
const Calendar = dynamic(() => import("@/components/ui/calendar").then((m) => m.Calendar), {
  ssr: false,
  loading: () => <Skeleton aria-label="Loading calendar" className="h-80 rounded-2xl animate-none motion-safe:animate-pulse" />,
});

const ICON_BUTTON =
  "grid size-12 shrink-0 touch-manipulation place-items-center rounded-xl text-muted-foreground active:bg-muted focus-visible:outline-2 focus-visible:outline-primary";

/** The notes editor is shared with larger screens; here its buttons and text grow to phone sizes. */
const NOTES_SIZE =
  "[&_h3]:text-base [&_h3]:font-semibold [&_h3]:text-foreground [&_[role=status]]:text-sm [&_button]:min-h-12 [&_button]:min-w-12 [&_button_svg]:size-5 [&_input]:text-base [&_[role=textbox]]:min-h-40 [&_[role=textbox]]:text-base";

export default function MobileTaskSheet({
  task,
  onClose,
  onOpenTask,
  onFocus,
}: {
  task: Task;
  onClose: () => void;
  onOpenTask: (task: Task) => void;
  onFocus: (task: Task) => void;
}): JSX.Element {
  const tasks = useTasks((s) => s.tasks);
  const completingTasks = useCompletingTasks();
  const project = useProjects((s) => s.projects).find((p) => p.id === task.projectId);
  const attachments = useTaskAttachments(task.uid);
  const parent = task.parentId != null ? tasks.find((row) => row.id === task.parentId) : undefined;
  const subtasks = tasks.filter((row) => row.parentId === task.id && !row.deletedAt).sort((a, b) => a.order - b.order);
  const starred = task.starredAt != null;

  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        // The first field would open the keyboard over the task.
        onOpenAutoFocus={(event) => event.preventDefault()}
        className="w-full gap-0 border-l-0 p-0 shadow-none outline-none sm:max-w-none data-[state=open]:animate-none motion-safe:data-[state=open]:animate-in motion-safe:data-[state=open]:duration-300 [&>button]:hidden"
      >
        <SheetTitle className="sr-only">Task details</SheetTitle>
        <SheetDescription className="sr-only">Name, due date, subtasks and notes.</SheetDescription>

        <div className="shrink-0 pt-[env(safe-area-inset-top)]">
          <div className="mx-auto flex h-14 max-w-2xl items-center gap-1 px-1">
            <button type="button" onClick={onClose} aria-label="Close task details" className={ICON_BUTTON}>
              <ChevronLeft className="size-6" aria-hidden="true" />
            </button>
            <span className="min-w-0 flex-1 truncate text-base text-muted-foreground">
              {parent ? (
                <button
                  type="button"
                  onClick={() => onOpenTask(parent)}
                  className="flex h-12 max-w-full touch-manipulation items-center rounded-xl px-1 focus-visible:outline-2 focus-visible:outline-primary"
                >
                  <span className="truncate">Part of {parent.title}</span>
                </button>
              ) : (
                project?.title
              )}
            </span>
            <button
              type="button"
              aria-pressed={starred}
              aria-label={starred ? "Unstar task" : "Star task"}
              onClick={() => void saveTask(task.id!, { starredAt: starred ? null : Date.now() })}
              className={cn(ICON_BUTTON, starred && "text-primary")}
            >
              <Star className={cn("size-6", starred && "fill-current")} aria-hidden="true" />
            </button>
          </div>
          <div className="mx-auto mb-2 max-w-2xl px-4 empty:hidden"><TaskUndoNotice task={task} /></div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <div className="mx-auto flex max-w-2xl flex-col gap-6 px-4 pt-1 pb-[max(2rem,env(safe-area-inset-bottom))]">
            <div className="-ml-2 flex items-start">
              <TaskTick task={task} />
              <TitleField key={task.id} task={task} />
            </div>

            {!task.completedAt && (
              <button
                type="button"
                onClick={() => onFocus(task)}
                className="flex h-16 touch-manipulation items-center justify-center gap-3 rounded-2xl bg-primary text-lg font-semibold text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <Play className="size-5 fill-current" aria-hidden="true" />
                Start focus
              </button>
            )}

            <DueField task={task} />

            {subtasks.length > 0 && (
              <section aria-label="Subtasks">
                <h3 className="mb-1 text-base font-semibold">Subtasks</h3>
                <ul className="rounded-2xl bg-muted/40 p-1">
                  {subtasks.map((child) => (
                    <li key={child.id} className="flex items-center">
                      <TaskTick task={child} />
                      <button
                        type="button"
                        onClick={() => onOpenTask(child)}
                        aria-label={`Open ${child.title}`}
                        className="flex min-h-14 min-w-0 flex-1 touch-manipulation items-center gap-2 rounded-xl py-2 pr-3 pl-1 text-left focus-visible:outline-2 focus-visible:outline-primary"
                      >
                        <span className={cn("min-w-0 flex-1 text-base break-words",
                          (child.completedAt || (child.id != null && completingTasks.has(child.id))) && "text-muted-foreground line-through")}>
                          {child.title}
                        </span>
                        <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <div className={NOTES_SIZE}>
              <TaskNotesEditor
                key={task.uid ?? task.id}
                task={task}
                files={attachments}
                onSave={(description) => useTasks.getState().updateTask(task.id!, { description })}
              />
            </div>

            <button
              type="button"
              onClick={() => void deleteTask(task, onClose)}
              className="flex h-12 touch-manipulation items-center gap-3 self-start rounded-xl px-2 text-base font-medium text-destructive active:bg-destructive/12 focus-visible:outline-2 focus-visible:outline-destructive"
            >
              <Trash2 className="size-5" aria-hidden="true" />
              Delete task
            </button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

/** Wraps instead of scrolling sideways, and saves on leaving the field. */
function TitleField({ task }: { task: Task }): JSX.Element {
  const completing = useTaskCompleting(task);
  const [title, setTitle] = useState(task.title);
  useEffect(() => setTitle(task.title), [task.title]);

  const save = () => {
    if (!title.trim()) setTitle(task.title);
    else if (title.trim() !== task.title) void saveTask(task.id!, { title });
  };
  return (
    <div className="grid min-w-0 flex-1">
      {/* Sizes the field to its text; not every browser can do that itself. */}
      <span aria-hidden="true" className="invisible col-start-1 row-start-1 px-1 py-2 text-2xl leading-8 font-semibold break-words whitespace-pre-wrap">
        {title}{" "}
      </span>
      <textarea
        aria-label="Task title"
        rows={1}
        value={title}
        enterKeyHint="done"
        onChange={(event) => setTitle(event.target.value.replace(/\n/g, " "))}
        onKeyDown={(event) => {
          if (event.key !== "Enter") return;
          event.preventDefault();
          event.currentTarget.blur();
        }}
        onBlur={save}
        className={cn("col-start-1 row-start-1 resize-none overflow-hidden rounded-xl bg-transparent px-1 py-2 text-2xl leading-8 font-semibold tracking-normal outline-none focus-visible:ring-2 focus-visible:ring-ring",
          (completing || task.completedAt) && "line-through")}
      />
    </div>
  );
}

function DueField({ task }: { task: Task }): JSX.Element {
  const [picking, setPicking] = useState(false);
  const deadline = taskDeadline(task);
  const today = new Date();
  const chosen = deadline ? dateInput(deadline) : null;
  const quick = [
    { label: "Today", day: dateInput(today) },
    { label: "Tomorrow", day: dateInput(addDays(today, 1)) },
    { label: "Next week", day: dateInput(nextMonday(today)) },
  ];
  const choose = (day: string | null) => {
    setPicking(false);
    void saveTask(task.id!, taskDeadlineFields(task, day));
  };
  const chip = (label: string, pressed: boolean, onClick: () => void) => (
    <button
      key={label}
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        "h-12 touch-manipulation rounded-xl px-4 text-base font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-primary",
        pressed ? "bg-primary/12 text-primary" : "bg-muted/60 active:bg-muted"
      )}
    >
      {label}
    </button>
  );

  return (
    <section aria-label="Due date">
      <h3 className="mb-2 flex flex-wrap items-baseline gap-x-2 text-base font-semibold">
        Due
        <span className={cn("font-normal text-muted-foreground", isTaskOverdue(task) && "text-destructive")}>
          {describeDue(task) ?? "any time"}
          {task.recurrence && `, repeats ${describeTaskRecurrence(task.recurrence).toLowerCase()}`}
        </span>
      </h3>
      <div className="flex flex-wrap gap-2">
        {quick.map(({ label, day }) => chip(label, chosen === day, () => choose(day)))}
        {chip("Pick a date", picking, () => setPicking((shown) => !shown))}
        {deadline && chip("Any time", false, () => choose(null))}
      </div>
      {picking && (
        <Calendar
          mode="single"
          selected={deadline ?? undefined}
          defaultMonth={deadline ?? today}
          onSelect={(date) => (date ? choose(dateInput(date)) : setPicking(false))}
          className="mt-3 w-full rounded-2xl bg-muted/40 text-base [--cell-size:--spacing(11)] [&_nav_button]:size-12"
          classNames={{ root: "w-full" }}
        />
      )}
    </section>
  );
}
