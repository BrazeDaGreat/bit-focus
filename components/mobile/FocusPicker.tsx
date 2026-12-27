/**
 * Focus Picker
 *
 * The drawer behind the row above Start: open tasks in the same order as the
 * Tasks screen, then tags for focus that has no task.
 *
 * @fileoverview Task and tag picker for the phone timer
 */

"use client";

import { useMemo, useState, type JSX, type ReactNode } from "react";
import { Check, Plus, Star } from "lucide-react";
import LoadError from "@/components/LoadError";
import { MobileDrawer } from "@/components/ui/mobile-drawer";
import { Skeleton } from "@/components/ui/skeleton";
import { useConfig } from "@/hooks/useConfig";
import { useProjects } from "@/hooks/useProjects";
import { useTag } from "@/hooks/useTag";
import { useTasks } from "@/hooks/useTasks";
import { describeDue, groupPhoneTasks } from "@/lib/phone-tasks";
import { isTaskOverdue, type Task } from "@/lib/tasks";
import { cn } from "@/lib/utils";
import type { FocusTarget } from "./FocusTargetRow";

/** Tasks listed before "Show more", so tags stay within reach. */
const FIRST_TASKS = 6;

const CHIP =
  "flex h-12 max-w-full touch-manipulation items-center gap-2.5 rounded-xl px-4 text-base font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-primary";

export default function FocusPicker({
  target,
  open,
  onOpenChange,
}: {
  target: FocusTarget;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}): JSX.Element {
  const tasksOn = useConfig((s) => s.featureToggles.projects);
  const close = () => onOpenChange(false);

  return (
    <MobileDrawer
      open={open}
      onOpenChange={onOpenChange}
      title="What are you focusing on?"
      description={
        target.inSession && (tasksOn || target.task)
          ? "Choosing another task saves the time so far first."
          : undefined
      }
      bodyClassName="flex flex-col gap-5 px-3"
    >
      {tasksOn && <TaskChoices target={target} onDone={close} />}
      <TagChoices target={target} titled={tasksOn} onDone={close} />
    </MobileDrawer>
  );
}

function TaskChoices({ target, onDone }: { target: FocusTarget; onDone: () => void }): JSX.Element {
  const tasks = useTasks((s) => s.tasks);
  const loading = useTasks((s) => s.loading);
  const failed = useTasks((s) => s.error !== null && s.tasks.length === 0);
  const projects = useProjects((s) => s.projects);
  const [all, setAll] = useState(false);

  const open = useMemo(() => {
    const closed = new Set(projects.filter((p) => p.status === "Closed").map((p) => p.id!));
    const { due, starred, later } = groupPhoneTasks(tasks, closed);
    return [...due, ...starred, ...later];
  }, [tasks, projects]);

  if (failed) return <LoadError what="your tasks" retry={useTasks.getState().loadTasks} />;
  if (loading) return <Skeleton aria-label="Loading tasks" className="h-56 rounded-2xl animate-none motion-safe:animate-pulse" />;
  if (open.length === 0) {
    return (
      <div className="rounded-2xl bg-muted/40 p-4">
        <p className="text-base font-medium">No open tasks</p>
        <p className="mt-1 text-sm text-muted-foreground">Add one on the Tasks tab, or focus on a tag.</p>
      </div>
    );
  }

  // The current task stays in sight even when it sits far down the list.
  const shown = all ? open : open.filter((task, i) => i < FIRST_TASKS || task.uid === target.task?.uid);
  return (
    <div className="flex flex-col">
      <ul aria-label="Tasks">
        {shown.map((task) => (
          <TaskChoice
            key={task.id}
            task={task}
            selected={task.uid === target.task?.uid}
            onChoose={() => {
              target.chooseTask(task);
              onDone();
            }}
          />
        ))}
      </ul>
      {shown.length < open.length && (
        <button
          type="button"
          onClick={() => setAll(true)}
          className="flex h-12 touch-manipulation items-center rounded-xl px-3 text-base font-medium text-muted-foreground active:bg-muted focus-visible:outline-2 focus-visible:outline-primary"
        >
          Show {open.length - shown.length} more
        </button>
      )}
    </div>
  );
}

function TaskChoice({ task, selected, onChoose }: { task: Task; selected: boolean; onChoose: () => void }): JSX.Element {
  const due = describeDue(task);
  return (
    <li>
      <button
        type="button"
        aria-pressed={selected}
        onClick={onChoose}
        className={cn(
          "flex min-h-14 w-full touch-manipulation items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors duration-150 active:bg-muted focus-visible:outline-2 focus-visible:outline-primary",
          selected && "bg-primary/12"
        )}
      >
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 text-base leading-snug font-medium break-words">{task.title}</span>
          {due && (
            <span className={cn("block text-sm", isTaskOverdue(task) ? "text-destructive" : "text-muted-foreground")}>{due}</span>
          )}
        </span>
        {selected ? (
          <Check className="size-5 shrink-0 text-primary" aria-hidden="true" />
        ) : (
          task.starredAt != null && (
            <Star className="size-4 shrink-0 fill-current text-primary" role="img" aria-label="Starred" />
          )
        )}
      </button>
    </li>
  );
}

function TagChoices({
  target,
  titled,
  onDone,
}: {
  target: FocusTarget;
  titled: boolean;
  onDone: () => void;
}): JSX.Element {
  const savedTags = useTag((s) => s.savedTags);
  const [adding, setAdding] = useState(savedTags.length === 0 && !titled);
  const [name, setName] = useState("");
  const current = target.task ? null : target.tag;

  const choose = (tag: string) => {
    target.chooseTag(tag);
    onDone();
  };
  const chip = (tag: string, label: ReactNode) => (
    <button
      key={tag}
      type="button"
      aria-pressed={current === tag}
      onClick={() => choose(tag)}
      className={cn(CHIP, current === tag ? "bg-primary/12" : "bg-muted/60 active:bg-muted")}
    >
      {label}
    </button>
  );
  const listed = savedTags.some((t) => t.t === current);

  return (
    <section aria-label="Tags" className="flex flex-col gap-3 px-2">
      {titled && <h3 className="text-base font-semibold">Or just a tag</h3>}
      <div className="flex flex-wrap gap-2">
        {current && !listed && chip(current, <span className="truncate">{current}</span>)}
        {savedTags.map(({ t, c }) =>
          chip(
            t,
            <>
              <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: c }} aria-hidden="true" />
              <span className="truncate">{t}</span>
            </>
          )
        )}
        {(current || target.task) && chip("", "No tag")}
        {!adding && (
          <button type="button" onClick={() => setAdding(true)} className={cn(CHIP, "text-muted-foreground active:bg-muted")}>
            <Plus className="size-5" aria-hidden="true" />
            New tag
          </button>
        )}
      </div>
      {adding && (
        <form
          className="flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (name.trim()) choose(name.trim());
          }}
        >
          <input
            autoFocus={titled}
            value={name}
            onChange={(event) => setName(event.target.value)}
            aria-label="New tag"
            placeholder="Tag name"
            enterKeyHint="done"
            autoCapitalize="words"
            className="h-14 min-w-0 flex-1 rounded-xl bg-muted/60 px-4 text-base outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
          />
          <button
            type="submit"
            disabled={!name.trim()}
            className="h-14 shrink-0 touch-manipulation rounded-xl bg-primary px-5 text-base font-semibold text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50"
          >
            Use tag
          </button>
        </form>
      )}
    </section>
  );
}
