"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { useTasks } from "@/hooks/useTasks";
import { useFocus } from "@/hooks/useFocus";
import { useConfig } from "@/hooks/useConfig";
import { useProjects } from "@/hooks/useProjects";
import { formatMinutes, isTaskOverdue, taskMinutes } from "@/lib/tasks";
import { Skeleton } from "@/components/ui/skeleton";

/** Uses the same rolling seven-day window as the existing Home review. */
export function TaskWeeklyReview() {
  const [showCompleted, setShowCompleted] = useState(false);
  const tasks = useTasks((s) => s.tasks);
  const loading = useTasks((s) => s.loading);
  const failed = useTasks((s) => !!s.error && !s.tasks.length);
  const focusSessions = useFocus((s) => s.focusSessions);
  const projectsEnabled = useConfig((s) => s.featureToggles.projects);
  const projects = useProjects((s) => s.projects);
  // Home shows the failure once above; zeros here would read as a quiet week.
  if (!projectsEnabled || failed) return null;
  if (loading) return <Skeleton className="h-24 w-full rounded-xl" />;
  const now = new Date();
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - 6);
  const previous = new Date(start);
  previous.setDate(previous.getDate() - 7);
  const kept = tasks.filter((t) => !t.deletedAt);
  const completed = kept.filter(
    (t) =>
      t.completedAt &&
      new Date(t.completedAt) >= start &&
      new Date(t.completedAt) <= now,
  );
  const lastWeek = kept.filter(
    (t) =>
      t.completedAt &&
      new Date(t.completedAt) >= previous &&
      new Date(t.completedAt) < start,
  );
  const overdue = kept.filter(
    (t) =>
      isTaskOverdue(t, now) &&
      !projects.some((p) => p.id === t.projectId && p.status === "Closed"),
  );
  const estimated = completed.filter((t) => t.estimateMinutes > 0);
  const estimate = estimated.reduce((sum, t) => sum + t.estimateMinutes, 0);
  const actual = estimated.reduce(
    (sum, t) => sum + taskMinutes(t, focusSessions),
    0,
  );
  const weekSessions = focusSessions.filter(
    (s) =>
      s.taskUid &&
      new Date(s.startTime) >= start &&
      new Date(s.startTime) <= now,
  );
  const weekMinutes = weekSessions.reduce(
    (sum, s) =>
      sum +
      (new Date(s.endTime).getTime() - new Date(s.startTime).getTime()) / 60000,
    0,
  );
  return (
    <div className="rounded-xl bg-muted/40 px-4 py-3">
      <p className="text-xs font-medium">Tasks this week</p>
      <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-2 text-xs text-muted-foreground sm:grid-cols-4">
        <div>
          <dt>
            {completed.length ? (
              <button
                type="button"
                className="flex items-center gap-1 rounded-lg hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                aria-label="Completed tasks"
                aria-expanded={showCompleted}
                onClick={() => setShowCompleted(!showCompleted)}
              >
                Completed
                <ChevronDown aria-hidden className={showCompleted ? "size-3.5" : "size-3.5 -rotate-90"} />
              </button>
            ) : "Completed"}
          </dt>
          <dd className="mt-1 flex flex-wrap items-baseline gap-x-2">
            <span className="font-mono text-base font-semibold text-foreground tabular-nums">{completed.length}</span>
            <span>{lastWeek.length} prior</span>
          </dd>
        </div>
        <div>
          <dt>Overdue</dt>
          <dd className="mt-1 font-mono text-base font-semibold text-foreground tabular-nums">{overdue.length}</dd>
        </div>
        <div>
          <dt>Task focus time</dt>
          <dd className="mt-1 font-mono text-base font-semibold text-foreground tabular-nums">{formatMinutes(weekMinutes)}</dd>
        </div>
        <div title="Time spent on completed tasks with estimates">
          <dt>Actual / estimate</dt>
          <dd className="mt-1 font-mono text-base font-semibold text-foreground tabular-nums">
            {estimate ? `${formatMinutes(actual)} / ${formatMinutes(estimate)}` : "—"}
          </dd>
        </div>
      </dl>
      {showCompleted && completed.length > 0 && (
        <ul aria-label="Completed tasks" className="mt-3 max-h-40 space-y-1 overflow-y-auto overscroll-contain rounded-lg bg-background/60 p-3 text-xs break-words">
          {completed.map((task) => <li key={task.uid ?? task.id}>{task.title}</li>)}
        </ul>
      )}
    </div>
  );
}
