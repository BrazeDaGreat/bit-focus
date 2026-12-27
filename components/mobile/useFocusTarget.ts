/**
 * Focus Target
 *
 * What the phone timer is for, and the actions that change it. While a session
 * is on the clock this is the session's own task; before that it is whatever
 * was picked. Every action goes through the timer's own controls, which save
 * the time on the clock before moving to something else.
 *
 * @fileoverview The task or tag above the phone's Start button
 */

import { usePomoStatus } from "@/hooks/PomoContext";
import { useFocusPick } from "@/hooks/useFocusPick";
import { useProjects } from "@/hooks/useProjects";
import { useTag } from "@/hooks/useTag";
import { useTasks } from "@/hooks/useTasks";
import { toTimerTask } from "@/lib/phone-tasks";
import type { Task } from "@/lib/tasks";

export function useFocusTarget() {
  const { state, start, startTask, startBlock, reset } = usePomoStatus();
  const pick = useFocusPick((s) => s.pick);
  const setPick = useFocusPick((s) => s.setPick);
  const globalTag = useTag((s) => s.tag);
  const setTag = useTag((s) => s.setTag);
  const tasks = useTasks((s) => s.tasks);
  const loading = useTasks((s) => s.loading);
  const failed = useTasks((s) => s.error !== null);
  const projects = useProjects((s) => s.projects);

  const onBreak = state.mode === "pomodoro" && state.phase === "break";
  const onClock = state.isRunning || state.hasElapsed;
  const inSession = onClock && !onBreak;

  const held = (inSession || onBreak ? state.task : pick) ?? null;
  const row = held ? tasks.find((task) => task.uid === held.uid) : undefined;
  // A pick that was finished or deleted since is no longer something to start.
  const gone = !inSession && !loading && !failed && (!row || !!row.completedAt || !!row.deletedAt);
  const current = held && !gone ? (inSession || !row ? held : toTimerTask(row, projects)) : null;

  return {
    /** The task being focused on, or null when there is only a tag. */
    task: current,
    /** Its row, once tasks have loaded. */
    row: current ? row : undefined,
    title: current ? row?.title ?? current.title : null,
    tag: current?.tag || globalTag,
    onBreak,
    onClock,
    inSession,

    /** Start on what the row shows, or carry on with what is on the clock. */
    begin: () => {
      if (onClock || onBreak) start();
      else if (current) {
        if (state.task?.uid === current.uid && state.task.tag === current.tag) start();
        else startTask(current);
      } else if (state.task) startBlock({ tag: globalTag, task: null });
      else start();
    },

    chooseTask: (task: Task) => {
      const next = toTimerTask(task, projects);
      if (inSession && state.task?.uid === next.uid) return;
      setPick(next);
      if (state.isRunning && inSession) startTask(next);
      else if (inSession) reset();
    },

    /** Without a task on the clock this renames the session; otherwise it starts a new one. */
    chooseTag: (tag: string) => {
      setPick(null);
      if (inSession && state.task) {
        if (state.isRunning) return startBlock({ tag, task: null });
        reset();
      }
      setTag(tag);
    },
  };
}
