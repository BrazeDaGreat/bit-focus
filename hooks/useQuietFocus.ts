"use client";

import { usePomoStatus } from "@/hooks/PomoContext";

/** A pause is still part of the session. Breaks are a good time for reminders. */
export function useQuietFocus() {
  const { state } = usePomoStatus();
  return (state.isRunning || state.hasElapsed) &&
    !(state.mode === "pomodoro" && state.phase === "break");
}
