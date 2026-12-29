/**
 * Mobile Tasks
 *
 * One plain list: due first, then starred, then everything else. Each row
 * ticks off on the left, opens in the middle and starts focus on the right.
 * Adding is one line above the tabs that understands the same shorthand as the
 * full workspace, or a brain dump that AI splits into tasks. Filters, planning and project editing stay on larger screens.
 *
 * @fileoverview Task list for phones
 */

"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent, type JSX, type ReactNode } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronDown, Play, Plus, Sparkles, X } from "lucide-react";
import LoadError from "@/components/LoadError";
import { quickAddTask } from "@/components/tasks/quick-add";
import { taskSaveFailed } from "@/components/tasks/task-save-failed";
import { usePomoStatus } from "@/hooks/PomoContext";
import { useConfig } from "@/hooks/useConfig";
import { useProjects } from "@/hooks/useProjects";
import { useTasks } from "@/hooks/useTasks";
import { useNow } from "@/hooks/useCurrentBlock";
import { describeDue, groupPhoneTasks, toTimerTask } from "@/lib/phone-tasks";
import { parseTaskInput } from "@/lib/task-parse";
import { isTaskOverdue, type Task } from "@/lib/tasks";
import { cn } from "@/lib/utils";
import MobileTasksSkeleton from "./MobileTasksSkeleton";
import TaskTick from "./TaskTick";
import { taskCompletionStyle, useTaskCompleting } from "@/components/tasks/task-actions";
import completionStyles from "@/components/tasks/task-completion.module.css";

const loadTaskSheet = () => import("./MobileTaskSheet");
const MobileTaskSheet = dynamic(loadTaskSheet, { ssr: false });
const loadBrainDump = () => import("@/components/tasks/TaskBrainDump");
const TaskBrainDump = dynamic(() => loadBrainDump().then((m) => m.TaskBrainDump), { ssr: false });

/** Finished tasks listed once asked for; older ones stay on larger screens. */
const DONE_LIMIT = 30;
/** How long a new task stays marked. */
const ADDED_MS = 2000;

export default function MobileTasks({ initialProjectId }: { initialProjectId?: number }): JSX.Element {
  const tasks = useTasks((s) => s.tasks);
  const loading = useTasks((s) => s.loading);
  const failed = useTasks((s) => s.error !== null && s.tasks.length === 0);
  const projects = useProjects((s) => s.projects);
  const { state, startTask } = usePomoStatus();
  const router = useRouter();
  const params = useSearchParams();
  const now = useNow(60_000);
  const [showDone, setShowDone] = useState(false);
  const [addedId, setAddedId] = useState<number | null>(null);
  // Whether closing the sheet can go back, or it was the first thing opened.
  const openedHere = useRef(false);

  useEffect(() => {
    void useTasks.getState().ensureLoaded();
    void useProjects.getState().ensureLoaded();
  }, []);

  // Links from elsewhere can point at one project or one task.
  const projectParam = Number(params.get("project") ?? NaN);
  const projectId = Number.isFinite(projectParam) ? projectParam : initialProjectId;
  const project = projects.find((p) => p.id === projectId);
  const scope = project ? projectId : undefined;
  const selected = tasks.find((task) => task.uid === params.get("task") && !task.deletedAt);

  const { due, starred, later, done } = useMemo(() => {
    const closed = new Set(projects.filter((p) => p.status === "Closed").map((p) => p.id!));
    return groupPhoneTasks(tasks, closed, now, scope);
  }, [tasks, projects, now, scope]);

  useEffect(() => {
    if (addedId === null) return;
    const timer = setTimeout(() => setAddedId(null), ADDED_MS);
    return () => clearTimeout(timer);
  }, [addedId]);

  const address = (taskUid?: string) => {
    const query = new URLSearchParams();
    if (scope !== undefined) query.set("project", String(scope));
    if (taskUid) query.set("task", taskUid);
    return `/projects${query.size ? `?${query}` : ""}`;
  };
  const openTask = (task: Task) => {
    // A subtask replaces its parent, so Back always leads to the list.
    if (selected) router.replace(address(task.uid), { scroll: false });
    else {
      openedHere.current = true;
      router.push(address(task.uid), { scroll: false });
    }
  };
  const closeTask = () => {
    if (openedHere.current) router.back();
    else router.replace(address(), { scroll: false });
    openedHere.current = false;
  };
  const focusTask = (task: Task) => {
    if (!task.uid) return;
    startTask(toTimerTask(task, projects));
    router.push("/");
  };

  if (loading) return <MobileTasksSkeleton />;

  const row = (task: Task) => (
    <TaskItem
      key={task.id}
      task={task}
      detail={[
        describeDue(task, now),
        task.parentId != null ? tasks.find((t) => t.id === task.parentId)?.title : null,
        scope === undefined ? projects.find((p) => p.id === task.projectId)?.title : null,
      ]}
      active={state.task?.uid === task.uid && (state.isRunning || state.hasElapsed)}
      added={task.id === addedId}
      onOpen={() => openTask(task)}
      onFocus={() => focusTask(task)}
    />
  );
  const open = due.length + starred.length + later.length;

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-[1_0_auto] flex-col px-3 pt-4 wide:pt-2">
      <h1 className="px-2 text-3xl font-semibold tracking-tight break-words">{project?.title ?? "Tasks"}</h1>
      {project && (
        <Link
          href="/projects"
          className="flex min-h-12 touch-manipulation items-center self-start rounded-xl px-2 text-base text-muted-foreground active:bg-muted focus-visible:outline-2 focus-visible:outline-primary"
        >
          Show all tasks
        </Link>
      )}

      {failed ? (
        <LoadError what="your tasks" retry={useTasks.getState().loadTasks} className="mt-5" />
      ) : (
        <div
          className="mt-4 flex flex-col gap-6"
          onPointerEnter={() => void loadTaskSheet().catch(() => {})}
        >
          {open === 0 && (
            <div className="rounded-2xl bg-muted/40 p-5">
              <p className="text-lg font-medium">{done.length ? "Nothing left to do" : "No tasks yet"}</p>
              <p className="mt-1 text-base text-muted-foreground">
                Add one below, then press its play button to focus on it.
              </p>
            </div>
          )}
          <Group title="Due" tasks={due}>{row}</Group>
          <Group title="Starred" tasks={starred}>{row}</Group>
          <Group title={due.length || starred.length ? "Everything else" : undefined} tasks={later}>{row}</Group>

          {done.length > 0 && (
            <section>
              <button
                type="button"
                aria-expanded={showDone}
                onClick={() => setShowDone((shown) => !shown)}
                className="flex h-12 touch-manipulation items-center gap-2 rounded-xl px-2 text-base font-medium text-muted-foreground active:bg-muted focus-visible:outline-2 focus-visible:outline-primary"
              >
                {showDone ? "Hide done" : "Show done"}
                <ChevronDown className={cn("size-5 motion-safe:transition-transform", showDone && "rotate-180")} aria-hidden="true" />
              </button>
              {showDone && <ul>{done.slice(0, DONE_LIMIT).map(row)}</ul>}
            </section>
          )}
        </div>
      )}

      {!failed && <AddTask projectId={scope ?? null} onAdded={setAddedId} />}

      {selected && (
        <MobileTaskSheet task={selected} onClose={closeTask} onOpenTask={openTask} onFocus={focusTask} />
      )}
    </main>
  );
}

function Group({
  title,
  tasks,
  children,
}: {
  title?: string;
  tasks: Task[];
  children: (task: Task) => ReactNode;
}): JSX.Element | null {
  if (tasks.length === 0) return null;
  return (
    <section aria-label={title ?? "Tasks"}>
      {title && <h2 className="mb-1 px-2 text-base font-semibold text-muted-foreground">{title}</h2>}
      <ul>{tasks.map(children)}</ul>
    </section>
  );
}

function TaskItem({
  task,
  detail,
  active,
  added,
  onOpen,
  onFocus,
}: {
  task: Task;
  /** Due date, parent task and project; missing ones are skipped. */
  detail: [string | null, string | null | undefined, string | null | undefined];
  /** On the clock now. */
  active: boolean;
  added: boolean;
  onOpen: () => void;
  onFocus: () => void;
}): JSX.Element {
  const rowRef = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (added) rowRef.current?.scrollIntoView({ block: "center" });
  }, [added]);

  const [due, ...rest] = detail;
  const where = rest.filter(Boolean).join(" · ");
  const done = !!task.completedAt;
  const completing = useTaskCompleting(task);

  return (
    <li
      ref={rowRef}
      className={cn(completionStyles.collapse, completing && completionStyles.collapsing)}
      style={taskCompletionStyle}
    >
      <div className={cn(
        "flex min-h-16 min-w-0 items-center rounded-2xl transition-colors duration-500",
        (active || added) && "bg-primary/12"
      )}>
      <TaskTick task={task} />
      <button
        type="button"
        onClick={onOpen}
        aria-label={`Open ${task.title}`}
        className="flex min-h-16 min-w-0 flex-1 touch-manipulation flex-col justify-center gap-0.5 rounded-xl px-1 py-2 text-left active:bg-muted/60 focus-visible:outline-2 focus-visible:outline-primary"
      >
        <span className={cn("line-clamp-2 text-[1.0625rem] leading-snug break-words", (done || completing) && "text-muted-foreground line-through")}>
          {task.title}
        </span>
        {(due || where) && !done && (
          <span className="w-full truncate text-sm text-muted-foreground">
            {due && <span className={cn(isTaskOverdue(task) && "text-destructive")}>{due}</span>}
            {due && where && " · "}
            {where}
          </span>
        )}
      </button>
      {!done &&
        (active ? (
          <Link
            href="/"
            className="flex h-12 shrink-0 touch-manipulation items-center rounded-xl px-3 text-sm font-semibold text-primary focus-visible:outline-2 focus-visible:outline-primary"
          >
            On timer
          </Link>
        ) : (
          <button
            type="button"
            onClick={onFocus}
            aria-label={`Start focus on ${task.title}`}
            className="grid size-12 shrink-0 touch-manipulation place-items-center rounded-xl text-muted-foreground active:bg-primary/12 active:text-primary focus-visible:outline-2 focus-visible:outline-primary"
          >
            <Play className="size-5 fill-current" aria-hidden="true" />
          </button>
        ))}
      </div>
    </li>
  );
}

/** One line, always in thumb reach. What it understood shows as chips that can be turned back into words. */
function AddTask({
  projectId,
  onAdded,
}: {
  projectId: number | null;
  onAdded: (id: number) => void;
}): JSX.Element {
  const projects = useProjects((s) => s.projects);
  const aiEnabled = useConfig((s) => s.featureToggles.aiChat);
  const router = useRouter();
  // Undefined until first opened; it then stays mounted to keep unfinished drafts.
  const [dumpOpen, setDumpOpen] = useState<boolean>();
  const [title, setTitle] = useState("");
  const [ignore, setIgnore] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const parsed = useMemo(() => parseTaskInput(title, { projects, ignore }), [title, projects, ignore]);
  const ready = !!parsed.title.trim() && !busy;

  const add = async (event: FormEvent) => {
    event.preventDefault();
    if (!ready) return;
    setBusy(true);
    try {
      onAdded(await quickAddTask(title, { projects, ignore, projectId }));
      setTitle("");
      setIgnore([]);
    } catch (error) {
      taskSaveFailed("the task", error, () => inputRef.current?.form?.requestSubmit());
    } finally {
      setBusy(false);
      inputRef.current?.focus();
    }
  };

  return (
    // Sticks above the tabs; its own background hides the rows scrolling past.
    <div className="sticky bottom-[calc(var(--phone-tabs)+env(safe-area-inset-bottom))] -mx-3 mt-auto bg-background px-3 pt-3 pb-2">
      <form onSubmit={(event) => void add(event)} className="rounded-2xl bg-muted/70 p-1 focus-within:ring-2 focus-within:ring-ring">
        {parsed.tokens.length > 0 && (
          <ul aria-label="Understood from what you typed" className="flex flex-wrap gap-x-2 px-1">
            {parsed.tokens.map((token) => (
              <li key={`${token.key}:${token.start}`}>
                <button
                  type="button"
                  onClick={() => setIgnore((keys) => [...keys, token.key])}
                  aria-label={`${token.label}. Keep "${token.text}" as text`}
                  className="group flex h-12 touch-manipulation items-center focus-visible:outline-none"
                >
                  <span className="flex h-9 items-center gap-1.5 rounded-lg bg-primary/12 px-3 text-sm font-medium text-primary group-focus-visible:ring-2 group-focus-visible:ring-ring">
                    {token.label}
                    <X className="size-4" aria-hidden="true" />
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="flex items-center">
          <input
            ref={inputRef}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            aria-label="New task title"
            placeholder="Add a task"
            enterKeyHint="done"
            autoComplete="off"
            className="h-12 min-w-0 flex-1 bg-transparent px-4 text-[1.0625rem] outline-none placeholder:text-muted-foreground"
          />
          {aiEnabled && (
            <button
              type="button"
              disabled={busy}
              onPointerEnter={() => void loadBrainDump().catch(() => {})}
              onClick={() => setDumpOpen(true)}
              aria-label="Brain dump"
              aria-haspopup="dialog"
              className="mr-1 flex h-12 shrink-0 touch-manipulation items-center gap-1.5 rounded-xl px-3 text-base font-medium text-muted-foreground active:bg-background focus-visible:outline-2 focus-visible:outline-primary"
            >
              <Sparkles className="size-5" aria-hidden="true" />
              AI
            </button>
          )}
          <button
            type="submit"
            disabled={!ready}
            aria-label="Add task"
            className="grid size-12 shrink-0 touch-manipulation place-items-center rounded-xl bg-primary text-primary-foreground transition-opacity duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-40"
          >
            <Plus className="size-6" aria-hidden="true" />
          </button>
        </div>
      </form>
      {aiEnabled && dumpOpen !== undefined && (
        <TaskBrainDump
          key={projectId ?? "all"}
          open={dumpOpen}
          initialText={title}
          initialProjectId={projectId}
          projects={projects}
          onClose={() => setDumpOpen(false)}
          onAdded={(destination, originalText) => {
            setDumpOpen(false);
            if (originalText === title) {
              setTitle("");
              setIgnore([]);
            }
            // Inside one project, tasks that went elsewhere would seem lost.
            if (projectId !== null && destination !== projectId) router.replace("/projects");
          }}
        />
      )}
    </div>
  );
}
