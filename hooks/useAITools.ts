"use client";

/**
 * AI Tool Runner
 *
 * Executes the tools declared in {@link AI_TOOLS} against local data. Everything
 * here runs in the browser against IndexedDB and the app's stores, so a chat can
 * answer questions about your sessions without any of that data being uploaded
 * to run the request.
 *
 * Read tools run as soon as the model asks. Write tools are handed back to the
 * thread as a pending confirmation and only reach this runner once approved.
 */

import { type ChatSource } from "@/lib/ai-conversations";
import { useCallback } from "react";
import { format, isAfter, subDays } from "date-fns";
import { useFocus } from "@/hooks/useFocus";
import { useTasks } from "@/hooks/useTasks";
import { isTaskOverdue, matchesTask, taskDeadline, taskMinutes, dateInput, descriptionText } from "@/lib/tasks";
import { useProjects } from "@/hooks/useProjects";
import { usePomoStatus } from "@/hooks/PomoContext";
import { useTag } from "@/hooks/useTag";
import { useConfig } from "@/hooks/useConfig";
import { useNotepad } from "@/hooks/useNotepad";
import { reduceSessions } from "@/lib/utils";
import { sendMessage } from "@/lib/webhook";

type ToolInput = Record<string, unknown>;

function num(input: ToolInput, key: string, fallback: number): number {
  const value = input[key];
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function str(input: ToolInput, key: string): string | undefined {
  const value = input[key];
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

/** Which stores each read tool answers from. */
const READS: Record<string, ("focus" | "projects" | "tasks")[]> = {
  getFocusSummary: ["focus"],
  getTagBreakdown: ["focus"],
  listSessions: ["focus"],
  getProjectsOverview: ["focus", "projects", "tasks"],
  getUpcomingTasks: ["projects", "tasks"],
};

/** A failed load must reach the model as an error, not as zero totals. */
function assertLoaded(name: string) {
  const failed = {
    focus: () => !!useFocus.getState().loadError && !useFocus.getState().focusSessions.length,
    projects: () => !!useProjects.getState().loadError && !useProjects.getState().projects.length,
    tasks: () => !!useTasks.getState().error && !useTasks.getState().tasks.length,
  };
  for (const store of READS[name] ?? []) {
    if (failed[store]()) throw new Error(`Couldn't load ${store === "focus" ? "focus sessions" : store} from this browser.`);
  }
}

export function useAITools() {
  const { getTimer, start, pause, setMode } = usePomoStatus();

  const execute = useCallback(
    async (name: string, rawInput: unknown): Promise<unknown> => {
      const input = (rawInput ?? {}) as ToolInput;
      assertLoaded(name);
      const { focusSessions, addFocusSession } = useFocus.getState();
      const { projects } = useProjects.getState();
      const { tasks, addTask, updateTask } = useTasks.getState();

      switch (name) {
        // ── Read ────────────────────────────────────────────────────────────
        case "getFocusSummary": {
          const days = num(input, "days", 7);
          const through = new Date(str(input, "__atISO") ?? Date.now());
          const since = subDays(through, days);
          const inRange = focusSessions.filter((s) =>
            isAfter(s.startTime, since) && !isAfter(s.startTime, through)
          );
          const seconds = reduceSessions(inRange);
          return {
            days,
            totalMinutes: Math.round(seconds / 60),
            sessionCount: inRange.length,
            dailyAverageMinutes: Math.round(seconds / 60 / days),
            longestSessionMinutes: inRange.reduce((max, s) => {
              const mins =
                (new Date(s.endTime).getTime() -
                  new Date(s.startTime).getTime()) /
                60000;
              return Math.max(max, Math.round(mins));
            }, 0),
          };
        }

        case "getTagBreakdown": {
          const days = num(input, "days", 7);
          const through = new Date(str(input, "__atISO") ?? Date.now());
          const since = subDays(through, days);
          const totals = new Map<string, { minutes: number; sessions: number }>();
          for (const session of focusSessions) {
            if (!isAfter(session.startTime, since) || isAfter(session.startTime, through)) continue;
            const key = session.tag?.trim() || "Untagged";
            const entry = totals.get(key) ?? { minutes: 0, sessions: 0 };
            entry.minutes += Math.round(reduceSessions([session]) / 60);
            entry.sessions += 1;
            totals.set(key, entry);
          }
          return {
            days,
            tags: [...totals.entries()]
              .map(([tag, v]) => ({ tag, ...v }))
              .sort((a, b) => b.minutes - a.minutes),
          };
        }

        case "listSessions": {
          const days = num(input, "days", 7);
          const limit = num(input, "limit", 20);
          const tag = str(input, "tag");
          const through = new Date(str(input, "__atISO") ?? Date.now());
          const since = subDays(through, days);
          return {
            sessions: focusSessions
              .filter((s) => isAfter(s.startTime, since) && !isAfter(s.startTime, through))
              .filter((s) => (tag ? s.tag === tag : true))
              .sort(
                (a, b) =>
                  new Date(b.startTime).getTime() -
                  new Date(a.startTime).getTime()
              )
              .slice(0, limit)
              .map((s) => ({
                id: s.id,
                tag: s.tag || "Untagged",
                start: format(s.startTime, "yyyy-MM-dd HH:mm"),
                minutes: Math.round(reduceSessions([s]) / 60),
              })),
          };
        }

        case "getProjectsOverview": {
          return { projects: projects.map((p) => ({ id: p.id, title: p.title, archived: p.status === "Closed" })),
            tasks: tasks.filter((t) => !t.deletedAt).map((t) => ({ id: t.id, projectId: t.projectId ?? null, parentId: t.parentId ?? null, description: descriptionText(t.description),
              title: t.title, completed: !!t.completedAt, tags: t.tags, deadline: taskDeadline(t)?.toISOString() ?? null,
              estimateMinutes: t.estimateMinutes, actualMinutes: taskMinutes(t, focusSessions), priority: t.priority })) };
        }
        case "getUpcomingTasks": {
          const now = new Date();
          const tomorrow = new Date(now); tomorrow.setDate(tomorrow.getDate() + 1);
          const end = new Date(now); end.setDate(end.getDate() + 7); end.setHours(23, 59, 59, 999);
          const due = tasks.filter((t) => !t.deletedAt && !t.completedAt && taskDeadline(t) && !projects.some((p) => p.id === t.projectId && p.status === "Closed"));
          const shape = (list: typeof tasks) => list.map((t) => ({ id: t.id, title: t.title, parentId: t.parentId ?? null, description: descriptionText(t.description), project: projects.find((p) => p.id === t.projectId)?.title || "Inbox", due: taskDeadline(t)?.toISOString(), estimateMinutes: t.estimateMinutes }));
          return { overdue: shape(due.filter((t) => isTaskOverdue(t, now))),
            today: shape(due.filter((t) => matchesTask(t, { date: "today" }, now) && !isTaskOverdue(t, now))),
            tomorrow: shape(due.filter((t) => matchesTask(t, { date: "today" }, tomorrow))),
            next7days: shape(due.filter((t) => taskDeadline(t)! <= end && taskDeadline(t)! > tomorrow && !matchesTask(t, { date: "today" }, tomorrow))) };
        }

        case "getTimerState": {
          const timerState = getTimer();
          const activeTag = useTag.getState().tag;
          return {
            mode: timerState.mode,
            phase: timerState.phase,
            isRunning: timerState.isRunning,
            elapsedMinutes: Math.round(timerState.elapsedSeconds / 60),
            activeTag: timerState.task?.tag || activeTag || null,
            task: timerState.task || null,
            pomodoro: timerState.pomodoroSettings,
            completedPomodorosInCycle: timerState.completedPomodoros,
            onLongBreak: timerState.isLongBreak,
          };
        }

        // ── Write — reached only after the user approves ────────────────────
        case "startTimer": {
          const tag = str(input, "tag");
          const mode = str(input, "mode") === "pomodoro" ? "pomodoro" : "standard";
          if (tag) useTag.getState().setTag(tag);
          setMode(mode);
          start();
          return { ok: true, message: `Started a ${mode} session.` };
        }

        case "stopTimer": {
          pause();
          return { ok: true, message: "Timer paused." };
        }

        case "logSession": {
          const tag = str(input, "tag") ?? "Untagged";
          const startISO = str(input, "startISO");
          const endISO = str(input, "endISO");
          if (!startISO || !endISO) {
            return { ok: false, message: "Start and end times are required." };
          }
          const startDate = new Date(startISO);
          const endDate = new Date(endISO);
          if (
            Number.isNaN(startDate.getTime()) ||
            Number.isNaN(endDate.getTime()) ||
            endDate <= startDate
          ) {
            return { ok: false, message: "Those times are not a valid range." };
          }
          await addFocusSession(tag, startDate, endDate);
          return { ok: true, message: "Session logged." };
        }

        case "createTask": {
          const title = str(input, "title");
          const projectId = typeof input.projectId === "number" ? input.projectId : null;
          if (!title) return { ok: false, message: "A task title is required." };
          if (projectId !== null && !projects.some((p) => p.id === projectId)) return { ok: false, message: "Project not found." };
          const dueISO = str(input, "dueDateISO");
          const dateOnly = !!dueISO && /^\d{4}-\d{2}-\d{2}$/.test(dueISO);
          const dueDate = dueISO ? new Date(dateOnly ? `${dueISO}T00:00:00` : dueISO) : null;
          if (dueDate && !Number.isFinite(dueDate.getTime())) return { ok: false, message: "Invalid deadline." };
          const tags = Array.isArray(input.tags) ? input.tags.filter((t): t is string => typeof t === "string" && useTag.getState().savedTags.some((saved) => saved.t === t)) : [];
          await addTask(title, { projectId, parentId: typeof input.parentId === "number" ? input.parentId : null, description: str(input, "description") || "", tags, primaryTag: tags[0] || null,
            dueDate, dueDay: dateOnly ? dateInput(dueDate) : null, dueTime: !!dueDate && !dateOnly,
            estimateMinutes: Math.max(0, num(input, "estimateMinutes", 0)), priority: Math.max(0, Math.min(3, num(input, "priority", 0))) });
          return { ok: true, message: `Created "${title}".` };
        }
        case "completeTask": {
          const taskId = num(input, "taskId", -1);
          if (!tasks.some((t) => t.id === taskId && !t.deletedAt)) return { ok: false, message: "Task not found." };
          await updateTask(taskId, { completedAt: new Date() });
          return { ok: true, message: "Task completed." };
        }

        case "sendWebhookMessage": {
          const message = str(input, "message");
          if (!message) return { ok: false, message: "Nothing to send." };
          const { webhook } = useConfig.getState();
          if (!webhook) {
            return {
              ok: false,
              message: "No webhook URL is set in the user's profile.",
            };
          }
          const sent = await sendMessage(message, webhook);
          return sent
            ? { ok: true, message: "Sent to the webhook." }
            : { ok: false, message: "The webhook rejected the message." };
        }

        case "appendToNotepad": {
          const text = str(input, "text");
          if (!text) return { ok: false, message: "Nothing to save." };
          useNotepad.getState().appendContent(text);
          return { ok: true, message: "Saved to the notepad." };
        }

        default:
          return { ok: false, message: `Unknown tool: ${name}` };
      }
    },
    [getTimer, start, pause, setMode]
  );
  return useCallback(async (name: string, rawInput: unknown): Promise<unknown> => {
    const input = (rawInput ?? {}) as ToolInput;
    const now = new Date();
    const data = await execute(name, { ...input, __atISO: now.toISOString() });
    const sources: ChatSource[] = [];
    if (["getFocusSummary", "getTagBreakdown", "listSessions"].includes(name)) {
      const from = subDays(now, num(input, "days", 7));
      const params = new URLSearchParams({ sourceFrom: from.toISOString(), sourceTo: now.toISOString() });
      if (typeof input.tag === "string") params.set("tag", input.tag);
      sources.push({ label: `Focus sessions · ${format(from, "d MMM yyyy HH:mm")} – ${format(now, "d MMM yyyy HH:mm")}`, href: `/focus-table?${params}` });
      return { ...(data as object), range: { from: from.toISOString(), to: now.toISOString() }, sources };
    }
    if (name === "getProjectsOverview" || name === "getUpcomingTasks") {
      const { tasks } = useTasks.getState();
      // Put links on the actual returned records, including nested task groups.
      const linkRecords = (value: unknown): unknown => {
        if (Array.isArray(value)) return value.map(linkRecords);
        if (!value || typeof value !== "object") return value;
        const record = value as Record<string, unknown>;
        const linked = Object.fromEntries(Object.entries(record).map(([key, child]) => [key, linkRecords(child)]));
        if (typeof record.id === "number" && typeof record.title === "string") {
          const task = tasks.find((t) => t.id === record.id);
          const isTask = "description" in record;
          const href = isTask && task?.uid ? `/projects?task=${encodeURIComponent(task.uid)}` : isTask ? "/projects" : `/projects?project=${record.id}`;
          const source = { label: record.title, href };
          sources.push(source);
          return { ...linked, source };
        }
        return linked;
      };
      const linked = linkRecords(data) as object;
      return { ...linked, sources: sources.slice(0, 12) };
    }
    return data;
  }, [execute]);

}
