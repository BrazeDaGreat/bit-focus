/**
 * Mobile Clock
 *
 * The digits, and the level behind them. Minutes are the size of the screen
 * and seconds stay small, because minutes are what you glance for. Progress is
 * the whole screen filling from the bottom: it reads from across a desk, where
 * a ring would have cost the digits half their size. It means what the ring on
 * larger screens means: the phase so far, or the current hour when counting up.
 *
 * The only parts of the timer screen that follow the clock every second. The
 * tablet timer places the same level and digits inside its own panel, and
 * passes the session goal so the level means what the desktop ring does.
 *
 * @fileoverview Touch timer digits and fill level
 */

"use client";

import type { JSX } from "react";
import { TIMER_STATE_ENTER, timerMotionKey } from "@/components/timer-motion";
import { displaySeconds, usePomo } from "@/hooks/PomoContext";
import { describeRing } from "@/lib/timerRing";
import { cn, formatClock } from "@/lib/utils";

/** Digit size by how many characters the large part has: "24", "1:05", "10:05". */
function digitSize(length: number): string {
  if (length <= 2) return "min(58cqw, 112cqh)";
  return length <= 4 ? "min(35cqw, 112cqh)" : "min(29cqw, 112cqh)";
}

export default function MobileClock(): JSX.Element {
  return (
    <>
      <ClockLevel className="pointer-events-none fixed inset-0 -z-10" />
      <ClockDigits />
    </>
  );
}

/** The phase so far, as a level rising through whatever box it is given. */
export function ClockLevel({ className, goalMinutes = null }: { className: string; goalMinutes?: number | null }): JSX.Element {
  const { state } = usePomo();
  const started = state.startTime !== null || state.elapsedSeconds > 0;
  const ring = describeRing(state, goalMinutes, started);

  return (
    <div className={cn("overflow-hidden", className)} aria-hidden="true">
      <div
        className="absolute inset-0 border-t-2 motion-safe:transition-[transform,background-color,border-color] motion-safe:duration-700 motion-safe:ease-out"
        style={{
          transform: `translateY(${(1 - Math.min(1, Math.max(0, ring.progress))) * 100}%)`,
          backgroundColor: `color-mix(in oklab, ${ring.color} 13%, transparent)`,
          borderColor: `color-mix(in oklab, ${ring.color} 45%, transparent)`,
        }}
      />
    </div>
  );
}

export function ClockDigits(): JSX.Element {
  const { state } = usePomo();
  // Past an hour there is no room for a leading zero: 1:05:30.
  const text = formatClock(displaySeconds(state)).replace(/^0(\d:\d\d:)/, "$1");
  const cut = text.lastIndexOf(":");
  const paused = !state.isRunning && (state.elapsedSeconds > 0 || state.segments.length > 0);

  return (
    <div
      role="timer"
      aria-live="off"
      aria-label="Focus timer"
      className={cn(
        "flex items-baseline font-mono leading-[0.8] font-semibold tabular-nums select-none motion-safe:transition-opacity motion-safe:duration-500",
        paused && "opacity-45"
      )}
      style={{ fontSize: digitSize(cut) }}
    >
      <span key={timerMotionKey(state)} className={cn("flex items-baseline", TIMER_STATE_ENTER)}>
        <span className="tracking-[-0.04em]">{text.slice(0, cut)}</span>
        <span className="text-[0.32em] font-medium text-muted-foreground">{text.slice(cut)}</span>
      </span>
    </div>
  );
}
