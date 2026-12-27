"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import { format } from "date-fns";
import {
  Archive,
  CircleDashed,
  ListChecks,
  MoreHorizontal,
  Pencil,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { ResponsiveDialog } from "@/components/ui/mobile-drawer";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useTasks } from "@/hooks/useTasks";
import { useConfig } from "@/hooks/useConfig";
import { useProjects, type Project } from "@/hooks/useProjects";
import { useFocus } from "@/hooks/useFocus";
import { useTimeblocks } from "@/hooks/useTimeblocks";
import LoadError from "@/components/LoadError";
import { usePomoStatus } from "@/hooks/PomoContext";
import { cn } from "@/lib/utils";
import {
  formatMinutes,
  taskDeadline,
  taskMinutes,
  type Task,
} from "@/lib/tasks";
import { blockTimes, parseTaskInput, parsedToTaskFields } from "@/lib/task-parse";
import { minutesBetween } from "@/lib/timeblocks";
import { ParsePreview } from "./ParsePreview";
import { TaskSyntaxHelp } from "./TaskSyntaxHelp";
import { TaskRow } from "./TaskRow";
import { TaskDetails, preloadTaskNotes } from "./TaskDetails";
import { taskSaveFailed } from "./task-save-failed";
import {
  ProjectRail,
  ProjectChips,
  type ProjectScope,
  type ScopeStats,
} from "./ProjectNavigation";
import { DeadlineRunway } from "./DeadlineRunway";
import { TaskGroups, type TaskRowExtras } from "./TaskGroups";
import { ProjectIconPicker } from "./ProjectIconPicker";
import { EMPTY_TASK_FILTERS, filterTaskTree, hasTaskFilters } from "@/lib/task-search";
import { TaskFilters } from "./TaskFilters";
import { TaskWorkspaceSkeleton } from "./TaskWorkspaceSkeleton";

const loadBrainDump = () => import("./TaskBrainDump");
const TaskBrainDump = dynamic(() => loadBrainDump().then((m) => m.TaskBrainDump), { ssr: false });
const ProjectEditor = dynamic(() => import("./ProjectEditor").then((m) => m.ProjectEditor), { ssr: false });

function readScope(
  params: URLSearchParams,
  initialProjectId?: number,
): ProjectScope {
  const project = params.get("project");
  if (project === "none" || project === "all") return project;
  if (project && Number.isFinite(Number(project))) return Number(project);
  const view = params.get("view");
  if (view?.startsWith("project:") && Number.isFinite(Number(view.slice(8))))
    return Number(view.slice(8));
  if (view === "inbox") return "none";
  return initialProjectId ?? "all";
}

function byNext(a: Task, b: Task) {
  const da = taskDeadline(a)?.getTime() ?? Infinity;
  const db = taskDeadline(b)?.getTime() ?? Infinity;
  return da - db || a.order - b.order || a.id! - b.id!;
}

function sessionMinutes(session: { startTime: Date; endTime: Date }) {
  return Math.max(
    0,
    (new Date(session.endTime).getTime() -
      new Date(session.startTime).getTime()) /
      60000,
  );
}

export function TaskWorkspace({
  initialProjectId,
}: {
  initialProjectId?: number;
}) {
  const tasks = useTasks((s) => s.tasks);
  const loading = useTasks((s) => s.loading);
  const error = useTasks((s) => s.error);
  const loadTasks = useTasks((s) => s.loadTasks);
  const addTask = useTasks((s) => s.addTask);
  const updateTask = useTasks((s) => s.updateTask);
  const projects = useProjects((s) => s.projects);
  const loadingProjects = useProjects((s) => s.loadingProjects);
  const projectsError = useProjects((s) => s.loadError);
  const loadProjects = useProjects((s) => s.loadProjects);
  const focusSessions = useFocus((s) => s.focusSessions);
  const focusError = useFocus((s) => s.loadError);
  const loadFocusSessions = useFocus((s) => s.loadFocusSessions);
  const { state: timer, startTask } = usePomoStatus();
  const router = useRouter();
  const params = useSearchParams();
  const scope = readScope(params, initialProjectId);
  const selectedTask = tasks.find((task) => task.uid === params.get("task"));
  const project =
    typeof scope === "number"
      ? projects.find((p) => p.id === scope)
      : undefined;
  const archived = project?.status === "Closed";
  const tasksFailed = !!error && tasks.length === 0;
  const projectsFailed = !!projectsError && projects.length === 0;
  const focusFailed = !!focusError && focusSessions.length === 0;
  // A project's view cannot be drawn without the projects.
  const unavailable = tasksFailed || (projectsFailed && typeof scope === "number");
  const missingProject = typeof scope === "number" && !project && !projectsFailed;
  const [filters, setFilters] = useState(EMPTY_TASK_FILTERS);
  const filtering = hasTaskFilters(filters);
  const [quickTitle, setQuickTitle] = useState("");
  const aiEnabled = useConfig((state) => state.featureToggles.aiChat);
  // Undefined until first opened; the drawer then stays mounted to keep its drafts.
  const [dumpOpen, setDumpOpen] = useState<boolean>();
  const [ignore, setIgnore] = useState<string[]>([]);
  const [adding, setAdding] = useState(false);
  const [expandedTasks, setExpandedTasks] = useState<Set<number>>(new Set());
  const [projectDialog, setProjectDialog] = useState<"new" | Project | null>(
    null,
  );
  const [projectToDelete, setProjectToDelete] = useState<Project | null>(null);
  const [deletingProject, setDeletingProject] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const parsed = useMemo(
    () => parseTaskInput(quickTitle, { projects, ignore }),
    [quickTitle, projects, ignore],
  );

  useEffect(() => {
    void useProjects.getState().ensureLoaded();
    void useTasks.getState().ensureLoaded();
    void useFocus.getState().ensureLoaded();
    void useTimeblocks.getState().ensureLoaded();
  }, []);

  const navigate = (next: ProjectScope, taskUid?: string) => {
    const query = new URLSearchParams();
    if (next !== "all") query.set("project", String(next));
    if (taskUid) query.set("task", taskUid);
    const search = query.toString();
    router.replace(`/projects${search ? `?${search}` : ""}`, { scroll: false });
  };
  const selectScope = (next: ProjectScope) => navigate(next);
  const openTask = (task: Task) => navigate(scope, task.uid);
  const closeTask = () => navigate(scope);

  const act = (what: string, operation: () => Promise<unknown>) =>
    void operation().catch((error) =>
      taskSaveFailed(what, error, () => act(what, operation)),
    );
  const focusTask = (task: Task) => {
    if (!task.uid || task.deletedAt || task.completedAt) return;
    const parent = projects.find((p) => p.id === task.projectId);
    startTask({
      uid: task.uid,
      projectUid: parent?.uid,
      title: task.title,
      tag: task.primaryTag || task.tags[0] || "Focus",
    });
    toast(`Focusing on ${task.title}`);
  };
  const toggleDone = (task: Task) => {
    const completedAt = task.completedAt ? null : new Date();
    act("the task", () => updateTask(task.id!, { completedAt }));
  };

  const closedIds = useMemo(
    () =>
      new Set(projects.filter((p) => p.status === "Closed").map((p) => p.id)),
    [projects],
  );
  const inScope = useMemo(
    () =>
      tasks.filter((task) => {
        if (scope === "all") return !closedIds.has(task.projectId ?? undefined);
        if (scope === "none") return !task.projectId;
        return task.projectId === scope;
      }),
    [tasks, scope, closedIds],
  );
  const filtered = filterTaskTree(inScope, filters);
  const open = filtered.tasks
    .filter((task) => !task.deletedAt && !task.completedAt)
    .sort(byNext);
  const done = filtered.tasks
    .filter((task) => !task.deletedAt && task.completedAt)
    .sort(
      (a, b) =>
        new Date(b.completedAt!).getTime() - new Date(a.completedAt!).getTime(),
    );
  const trashed = filtered.tasks.filter((task) => task.deletedAt);
  const stats = useMemo(() => {
    const map = new Map<ProjectScope, ScopeStats>();
    const bump = (key: ProjectScope, task: Task) => {
      const count = map.get(key) || { open: 0, done: 0 };
      if (task.completedAt) count.done++;
      else count.open++;
      map.set(key, count);
    };
    for (const task of tasks) {
      if (task.deletedAt) continue;
      bump(task.projectId ?? "none", task);
      if (!closedIds.has(task.projectId ?? undefined)) bump("all", task);
    }
    return map;
  }, [tasks, closedIds]);
  const actualByTask = useMemo(
    () =>
      new Map(tasks.map((task) => [task.id, taskMinutes(task, focusSessions)])),
    [tasks, focusSessions],
  );
  const focused = useMemo(() => {
    const taskUids = new Set(inScope.map((task) => task.uid).filter(Boolean));
    const projectUids = new Set(
      (scope === "all"
        ? projects.filter((p) => p.status !== "Closed")
        : project
          ? [project]
          : []
      )
        .map((p) => p.uid)
        .filter(Boolean),
    );
    return focusSessions
      .filter(
        (session) =>
          (session.taskUid && taskUids.has(session.taskUid)) ||
          (session.projectUid && projectUids.has(session.projectUid)),
      )
      .reduce((sum, session) => sum + sessionMinutes(session), 0);
  }, [inScope, projects, project, scope, focusSessions]);

  const addQuickTask = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!parsed.title.trim() || adding) return;
    setAdding(true);
    try {
      const now = new Date();
      const current = parseTaskInput(quickTitle, { now, projects, ignore });
      const planned = blockTimes(current, now);
      const fields = {
        projectId: typeof scope === "number" ? scope : null,
        ...parsedToTaskFields(current, now),
        ...(planned && current.estimateMinutes === undefined
          ? { estimateMinutes: minutesBetween(planned.start, planned.end) }
          : {}),
      };
      const id = await addTask(current.title, fields);
      const destination = projects.find((p) => p.id === fields.projectId);
      if (planned) {
        // addTask mints its own uid and publishes the created row before resolving.
        const newTask = useTasks.getState().tasks.find((task) => task.id === id);
        try {
          if (!newTask?.uid) throw new Error("Created task is unavailable");
          await useTimeblocks.getState().addTimeblock(current.tags[0] || "", planned.start, planned.end, current.title, {
            taskUid: newTask.uid,
            projectUid: destination?.uid,
          });
          toast(`Task added and planned for ${format(planned.start, "EEE")} ${current.tokens.find((token) => token.kind === "block")!.label}`);
        } catch {
          // The task already exists: clear the input so retrying cannot duplicate it.
          toast.error("Task added, but its calendar block could not be saved");
        }
      } else if (current.projectId !== undefined && current.projectId !== (typeof scope === "number" ? scope : null)) {
        if (destination) toast(`Added to ${destination.title}`);
      }
      setQuickTitle("");
      setIgnore([]);
      inputRef.current?.focus();
    } catch (error) {
      taskSaveFailed("the task", error, () => inputRef.current?.form?.requestSubmit());
    } finally {
      setAdding(false);
    }
  };

  const row = (task: Task, extras: TaskRowExtras) => {
    const parent =
      scope === "all"
        ? projects.find((p) => p.id === task.projectId)
        : undefined;
    return (
      <TaskRow
        task={task}
        project={parent?.title}
        projectIcon={parent?.icon}
        {...extras}
        actualMinutes={actualByTask.get(task.id) || 0}
        active={timer.isRunning && timer.task?.uid === task.uid}
        selected={selectedTask?.id === task.id}
        onSelect={() => openTask(task)}
        onComplete={() => toggleDone(task)}
        onFocus={() => focusTask(task)}
      />
    );
  };
  const currentStats = stats.get(scope) || { open: 0, done: 0 };
  const navigationProps = {
    projects,
    tasks,
    stats,
    scope,
    onSelect: selectScope,
    onNew: () => setProjectDialog("new"),
  };

  if (loading || loadingProjects) return <TaskWorkspaceSkeleton />;

  return (
    <div className="mx-auto w-full min-w-0 max-w-7xl flex-1 px-3 pb-3 pt-2 sm:p-6">
      <div className="flex min-w-0 items-start gap-5">
        {/* Without both lists the counts here would read as real zeros. */}
        {!tasksFailed && !projectsFailed && <ProjectRail {...navigationProps} />}
        {/* Phones get one to-do list with projects as filter chips; larger
            screens keep the rail beside a card. */}
        <main className="min-w-0 flex-1 lg:rounded-2xl lg:border lg:bg-card lg:p-5 lg:shadow-xs">
          {!tasksFailed && !projectsFailed && <ProjectChips {...navigationProps} />}
          <header className="mb-5 flex items-start gap-3 lg:mb-6">
            {project ? (
              <ProjectIconPicker
                className="size-10 lg:size-12"
                value={project.icon}
                onChange={(icon) =>
                  act("the project icon", () =>
                    useProjects.getState().updateProject(project.id!, { icon }),
                  )
                }
              />
            ) : (
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground lg:size-12">
                {scope === "none" ? (
                  <CircleDashed className="size-6" />
                ) : (
                  <ListChecks className="size-6" />
                )}
              </span>
            )}
            <div className="min-w-0 flex-1">
              <h1 className="break-words text-2xl font-semibold tracking-tight lg:text-xl">
                {project?.title ||
                  (missingProject
                    ? "Project unavailable"
                    : projectsFailed && typeof scope === "number"
                      ? "Project"
                      : scope === "none"
                      ? "No project"
                      : "All tasks")}
              </h1>
              {!unavailable && (
                <p className="mt-1 font-mono text-xs tabular-nums text-muted-foreground lg:mt-1.5">
                  {currentStats.done} of {currentStats.open + currentStats.done}{" "}
                  done{!focusFailed && ` · ${formatMinutes(focused)} focused`}
                </p>
              )}
              {archived && (
                <p className="mt-2 text-xs text-muted-foreground">
                  Archived project
                </p>
              )}
              {project?.notes && (
                <p className="mt-3 whitespace-pre-wrap break-words text-sm text-muted-foreground">
                  {project.notes}
                </p>
              )}
            </div>
            {project && (
              <DropdownMenu>
                <DropdownMenuTrigger
                  aria-label="Project options"
                  className="grid size-10 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-muted/60 focus-visible:outline-2 focus-visible:outline-primary"
                >
                  <MoreHorizontal className="size-4" />
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  className="rounded-xl shadow-xs"
                >
                  <DropdownMenuItem onSelect={() => setProjectDialog(project)}>
                    <Pencil className="size-4" />
                    Edit project
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onSelect={() =>
                      act("the project", async () => {
                        await useProjects
                          .getState()
                          .updateProject(project.id!, {
                            status: archived ? "Active" : "Closed",
                          });
                        toast(
                          archived ? "Project restored" : "Project archived",
                        );
                      })
                    }
                  >
                    {archived ? (
                      <RotateCcw className="size-4" />
                    ) : (
                      <Archive className="size-4" />
                    )}
                    {archived ? "Restore project" : "Archive project"}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    variant="destructive"
                    onSelect={() => setProjectToDelete(project)}
                  >
                    <Trash2 className="size-4" />
                    Delete project
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </header>
          {projectsFailed && (
            <LoadError what="your projects" retry={loadProjects} className="mb-4" />
          )}
          {focusFailed && (
            <LoadError what="your focus history" retry={loadFocusSessions} className="mb-4" />
          )}
          {unavailable ? (
            tasksFailed && <LoadError what="your tasks" retry={loadTasks} />
          ) : missingProject ? (
            <div className="rounded-xl bg-muted/40 p-5">
              <p className="text-sm font-medium">
                This project could not be found
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Choose a project from the list, or create a new one.
              </p>
            </div>
          ) : (
            <>
              <DeadlineRunway tasks={inScope} onOpenTask={openTask} />
              {!archived && (
                <form
                  onSubmit={addQuickTask}
                  className={cn(
                    "mb-6 rounded-xl bg-muted/60 p-1 focus-within:ring-2 focus-within:ring-primary/40",
                    // Phones: a composer floating just above the dock, in
                    // thumb reach however long the list grows.
                    "max-md:fixed max-md:inset-x-3 max-md:bottom-[calc(4.5rem+env(safe-area-inset-bottom))] max-md:z-20 max-md:mb-0 max-md:rounded-2xl max-md:border max-md:bg-card/95 max-md:shadow-lg max-md:backdrop-blur-xl",
                  )}
                >
                  <div className="flex min-w-0 items-center gap-1 pl-2">
                    <Plus
                      className="size-4 shrink-0 text-muted-foreground"
                      aria-hidden
                    />
                    <input
                      ref={inputRef}
                      aria-label="New task title"
                      placeholder={
                        project
                          ? `Add to ${project.title}…`
                          : "Add a task — try “Essay by Fri 5pm #uni”"
                      }
                      value={quickTitle}
                      onChange={(e) => setQuickTitle(e.target.value)}
                      className="h-11 min-w-0 flex-1 bg-transparent px-1 text-base outline-none placeholder:text-muted-foreground md:h-10 md:text-sm"
                    />
                    <TaskSyntaxHelp
                      onInsert={(example) => {
                        setQuickTitle(example);
                        setIgnore([]);
                        requestAnimationFrame(() => inputRef.current?.focus());
                      }}
                    />
                    {aiEnabled && (
                      <button
                        type="button"
                        onPointerEnter={() => void loadBrainDump().catch(() => {})}
                        onFocus={() => void loadBrainDump().catch(() => {})}
                        aria-label="Brain dump"
                        title="Turn a brain dump into tasks with AI"
                        disabled={adding}
                        onClick={() => setDumpOpen(true)}
                        className="flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-muted-foreground hover:bg-background hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary"
                      >
                        <Sparkles className="size-4" aria-hidden />
                        <span className="sm:hidden">AI</span>
                        <span className="hidden sm:inline">Brain dump</span>
                      </button>
                    )}
                    <button
                      type="submit"
                      disabled={!parsed.title.trim() || adding}
                      className="h-9 shrink-0 rounded-lg bg-primary px-3.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-primary disabled:pointer-events-none disabled:opacity-50"
                    >
                      Add
                    </button>
                  </div>
                  {parsed.tokens.length > 0 && (
                    <div className="px-2 pb-2 pt-1">
                      <ParsePreview
                        tokens={parsed.tokens}
                        onIgnore={(key) =>
                          setIgnore((current) =>
                            current.includes(key) ? current : [...current, key],
                          )
                        }
                      />
                    </div>
                  )}
                </form>
              )}
              <TaskFilters tasks={inScope} value={filters} onChange={setFilters} />
              {filtering && (
                <p role="status" className="mb-3 text-xs text-muted-foreground">
                  {filtered.matches ? `${filtered.matches} matching task${filtered.matches === 1 ? "" : "s"} · Parent tasks shown for context` : "No tasks match these filters. Try another search or clear filters."}
                </p>
              )}
              <div onPointerEnter={preloadTaskNotes} onFocus={preloadTaskNotes}>
                <TaskGroups
                  key={scope}
                  open={open}
                  done={done}
                  trashed={trashed}
                  allTasks={inScope}
                  filtering={filtering}
                  archived={archived}
                  renderRow={row}
                  expanded={filtering ? new Set([...expandedTasks, ...filtered.expanded]) : expandedTasks}
                  onToggleSubtasks={(id) =>
                    setExpandedTasks((current) => {
                      const next = new Set(current);
                      if (next.has(id)) next.delete(id);
                      else next.add(id);
                      return next;
                    })
                  }
                />
              </div>
              {/* Keeps the last rows clear of the floating composer. */}
              {!archived && <div className="h-20 md:hidden" aria-hidden />}
            </>
          )}
        </main>
      </div>
      {dumpOpen !== undefined && aiEnabled && !archived && !missingProject && (
        <TaskBrainDump
          key={scope}
          open={dumpOpen}
          initialText={quickTitle}
          initialProjectId={typeof scope === "number" ? scope : null}
          projects={projects}
          onClose={() => setDumpOpen(false)}
          onAdded={(destination, originalText) => {
            setDumpOpen(false);
            if (originalText === quickTitle) {
              setQuickTitle("");
              setIgnore([]);
            }
            if (scope !== "all" && scope !== destination) selectScope(destination);
            requestAnimationFrame(() => inputRef.current?.focus());
          }}
        />
      )}
      <Sheet
        open={!!selectedTask}
        onOpenChange={(open) => {
          if (!open) closeTask();
        }}
      >
        <SheetContent className="w-full overflow-hidden p-0 shadow-xs sm:max-w-lg data-[state=open]:animate-none data-[state=closed]:animate-none motion-safe:data-[state=open]:animate-in motion-safe:data-[state=closed]:animate-out [&>button]:hidden">
          <SheetTitle className="sr-only">Task details</SheetTitle>
          <SheetDescription className="sr-only">
            Edit project, deadline, estimate, subtasks, tags, and notes.
          </SheetDescription>
          {selectedTask && (
            <TaskDetails
              key={selectedTask.id}
              task={selectedTask}
              onClose={closeTask}
              onFocus={focusTask}
              onOpenTask={openTask}
            />
          )}
        </SheetContent>
      </Sheet>
      {projectDialog && (
        <ProjectEditor
          project={projectDialog === "new" ? undefined : projectDialog}
          onClose={() => setProjectDialog(null)}
          onCreated={selectScope}
        />
      )}
      {projectToDelete && (
        <ResponsiveDialog
          open
          onOpenChange={(open) => {
            if (!open && !deletingProject) setProjectToDelete(null);
          }}
          title="Delete project?"
          description={`Permanently delete “${projectToDelete.title}” and all its tasks, subtasks, and attachments. This cannot be undone. Your recorded focus sessions will be kept.`}
        >
          <div className="flex justify-end gap-2">
            <button
              type="button"
              disabled={deletingProject}
              onClick={() => setProjectToDelete(null)}
              className="h-10 rounded-lg px-3 text-sm text-muted-foreground hover:bg-muted/60 focus-visible:outline-2 focus-visible:outline-primary disabled:pointer-events-none disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={deletingProject}
              onClick={async () => {
                if (deletingProject) return;
                setDeletingProject(true);
                try {
                  await useProjects.getState().deleteProject(projectToDelete.id!);
                  setProjectToDelete(null);
                  navigate("all");
                  toast("Project deleted");
                } catch {
                  toast.error("Could not delete project");
                } finally {
                  setDeletingProject(false);
                }
              }}
              className="h-10 rounded-lg bg-destructive px-3 text-sm font-medium text-white hover:bg-destructive/90 focus-visible:outline-2 focus-visible:outline-destructive disabled:pointer-events-none disabled:opacity-50"
            >
              {deletingProject ? "Deleting…" : "Delete project"}
            </button>
          </div>
        </ResponsiveDialog>
      )}
    </div>
  );
}
