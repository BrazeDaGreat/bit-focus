/**
 * Tab Clock
 *
 * What the phone's and tablet's Timer tabs share: the running clock shown in
 * place of the label, and keeping the timer screen pointed at the task on it.
 *
 * @fileoverview Live clock and task memory for the Timer tab
 */

"use client";

import { useEffect, type JSX } from "react";
import { useFocusPick } from "@/hooks/useFocusPick";
import { displaySeconds, usePomo, usePomoStatus } from "@/hooks/PomoContext";
import { formatClock } from "@/lib/utils";

/** The only part of the navigation that re-renders every second. */
export function TabClock(): JSX.Element {
  const { state } = usePomo();
  return <>{formatClock(displaySeconds(state))}</>;
}

/** Whatever starts a session, the timer screen goes on pointing at its task. */
export function useRememberTask(): void {
  const { state } = usePomoStatus();
  const setPick = useFocusPick((s) => s.setPick);
  const onClock = state.isRunning || state.hasElapsed || (state.mode === "pomodoro" && state.phase === "break");
  const task = state.task ?? null;
  useEffect(() => {
    if (onClock) setPick(task);
  }, [onClock, task, setPick]);
}
