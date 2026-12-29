import type { PomoState } from "@/lib/timer-state";

/** Fade timer content inside its existing slot when the session state changes. */
export const TIMER_STATE_ENTER =
  "motion-safe:animate-in motion-safe:fade-in motion-safe:duration-200";

/** A clock face changes identity only when its mode, phase or activity changes. */
export function timerMotionKey(state: PomoState): string {
  const activity = state.isRunning ? "running" : state.elapsedSeconds > 0 || state.segments.length > 0 ? "paused" : "ready";
  return `${state.mode}:${state.phase}:${state.isLongBreak}:${activity}`;
}
