/**
 * Picture-in-Picture Timer
 *
 * The Focus page timer, shrunk to a floating window: the same progress ring
 * and phase colours on the left, the clock and the dock's controls on the
 * right. It renders through a portal from {@link PipHost}, so it reads the
 * live timer context directly and uses the app's own theme tokens — the
 * window changes theme with the app.
 *
 * @fileoverview Floating timer rendered inside the Document PiP window
 * @author BIT Focus Development Team
 * @since v0.9.0-alpha
 * @updated v0.23.0
 */

"use client";

import type { JSX, ReactNode } from "react";
import { displaySeconds, usePomo, usePomoStatus } from "@/hooks/PomoContext";
import { useTag } from "@/hooks/useTag";
import { useFocusGoal } from "@/hooks/useFocusGoal";
import { describeRing, type RingState } from "@/lib/timerRing";
import { cn, formatClock } from "@/lib/utils";
import { FaPause, FaPlay } from "react-icons/fa";
import { FaForwardFast, FaPlus, FaArrowUpRightFromSquare, FaSquare } from "react-icons/fa6";
import { BlockTimerLine } from "@/components/now/BlockTimerLine";
import { TIMER_STATE_ENTER, timerMotionKey } from "@/components/timer-motion";

export default function PipTimer(): JSX.Element {
  const { state, start, pause, reset, extend } = usePomoStatus();
  const tag = useTag((s) => s.tag);
  const tagColor = useTag((s) => s.savedTags.find((t) => t.t === s.tag)?.c);

  const hasElapsed = state.isRunning || state.hasElapsed;
  const isPomodoro = state.mode === "pomodoro";
  const isBreak = isPomodoro && state.phase === "break";
  const startLabel = state.isRunning ? "Pause" : hasElapsed ? "Resume" : isBreak ? "Start break" : "Start";

  return (
    <main className="flex h-screen w-screen select-none items-center gap-4 overflow-auto bg-background px-4 py-2 text-foreground">
      <LiveRing />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Phase and tag */}
        <div className="flex min-w-0 items-center gap-2">
          <PhaseLine />
          {tag && (
            <span className="ml-auto flex min-w-0 items-center gap-1 text-[11px] text-muted-foreground">
              <span
                className="size-1.5 shrink-0 rounded-full"
                style={{ backgroundColor: tagColor ?? "var(--muted-foreground)" }}
              />
              <span className="truncate">{tag}</span>
            </span>
          )}
        </div>

        <Clock />

        <div className="h-4"><BlockTimerLine /></div>

        {/* Controls, in the Focus dock's button style */}
        <div className="mt-1 grid grid-cols-[5.5rem_2.25rem_1fr] items-center gap-1">
          <PipButton
            primary
            onClick={state.isRunning ? pause : start}
            label={startLabel}
            className="col-start-1 px-1.5"
          >
            {state.isRunning ? <FaPause className="size-3" /> : <FaPlay className="size-3" />}
            <span key={startLabel} className={cn("text-xs", TIMER_STATE_ENTER)}>{startLabel}</span>
          </PipButton>

          {isPomodoro && hasElapsed && (
            <PipButton onClick={() => extend()} label="Add 5 minutes" className="col-start-2 px-1.5">
              <FaPlus className="size-2.5" />
              <span className="font-mono text-[11px]">5</span>
            </PipButton>
          )}

          <PipButton
            onClick={() => window.focus()}
            label="Back to BIT Focus"
            className="col-start-3 justify-self-end"
          >
            <FaArrowUpRightFromSquare className="size-2.5" />
          </PipButton>
        </div>
        <div className="mt-1 h-7">
          {state.endLabel && (
            <PipButton onClick={reset} label={state.endLabel} className={cn("h-7 w-full text-xs", TIMER_STATE_ENTER)}>
              {isBreak ? <FaForwardFast className="size-3" /> : <FaSquare className="size-2.5" />}
              <span key={state.endLabel} className={TIMER_STATE_ENTER}>{state.endLabel}</span>
            </PipButton>
          )}
        </div>
      </div>
    </main>
  );
}

// The ring, label and clock follow the timer each second; the rest of the window does not.

/** The ring state as of this second. */
function useLiveRing() {
  const { state } = usePomo();
  const goalMinutes = useFocusGoal((s) => s.goalMinutes);
  const hasElapsed = state.startTime !== null || state.elapsedSeconds > 0;
  return {
    ring: describeRing(state, goalMinutes, hasElapsed),
    isRunning: state.isRunning,
    hasGoal: !!goalMinutes,
  };
}

function LiveRing(): JSX.Element {
  return <MiniRing {...useLiveRing()} />;
}

/** The line above the clock. It changes when a session passes its goal. */
function PhaseLine(): JSX.Element {
  const { ring, isRunning } = useLiveRing();
  return (
    <span
      className="flex h-4 shrink-0 items-center gap-1.5 whitespace-nowrap text-[10px] font-medium uppercase tracking-[0.16em] motion-safe:transition-colors motion-safe:duration-700"
      style={{ color: ring.color }}
    >
      <span aria-hidden="true" className={cn("size-1.5 rounded-full bg-current", isRunning ? "motion-safe:animate-pulse" : "opacity-30")} />
      <span key={`${ring.label}:${isRunning}`} className={TIMER_STATE_ENTER}>{ring.label}</span>
      {ring.cycle && (
        <span className="font-mono tracking-normal text-muted-foreground">
          {ring.cycle.current}/{ring.cycle.total}
        </span>
      )}
    </span>
  );
}

function Clock(): JSX.Element {
  const { state } = usePomo();
  return (
    <span className={cn(
      "mt-1 font-mono text-[2.5rem] font-semibold leading-none tracking-tighter tabular-nums motion-safe:transition-opacity motion-safe:duration-300",
      !state.isRunning && state.elapsedSeconds > 0 && "opacity-55",
    )}>
      <span key={timerMotionKey(state)} className={TIMER_STATE_ENTER}>{formatClock(displaySeconds(state))}</span>
    </span>
  );
}

/** The Focus page ring at window scale, with the phase colour glowing behind. */
function MiniRing({
  ring,
  isRunning,
  hasGoal,
}: {
  ring: RingState;
  isRunning: boolean;
  hasGoal: boolean;
}): JSX.Element {
  const size = 100;
  const stroke = 7;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - Math.min(1, Math.max(0, ring.progress)));
  const cycle = ring.cycle;
  // On a break the pips show the block just finished; in focus, the one underway.
  const finished = cycle ? (cycle.onBreak ? cycle.current : cycle.current - 1) : 0;

  return (
    <div className="relative aspect-square h-full max-h-[120px] shrink-0 max-[240px]:hidden">
      <div
        className="absolute inset-3 rounded-full opacity-[0.12] blur-xl motion-safe:transition-colors motion-safe:duration-700"
        style={{ backgroundColor: ring.color }}
        aria-hidden="true"
      />
      <svg viewBox={`0 0 ${size} ${size}`} className="relative size-full -rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="var(--muted)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={ring.color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="motion-safe:transition-[stroke-dashoffset,stroke] motion-safe:duration-700 motion-safe:ease-out"
        />
      </svg>

      {/* Centre: cycle pips for Pomodoro, goal progress for standard */}
      <div className="absolute inset-0 flex items-center justify-center">
        {cycle ? (
          <div className="flex max-w-[60%] flex-wrap justify-center gap-1">
            {Array.from({ length: cycle.total }, (_, i) => {
              const done = i < finished;
              const active = !cycle.onBreak && i === cycle.current - 1;
              return (
                <span
                  key={i}
                  className={cn("size-1.5 rounded-full", active && isRunning && "motion-safe:animate-pulse")}
                  style={{
                    backgroundColor: done ? ring.color : "transparent",
                    boxShadow: done
                      ? undefined
                      : `inset 0 0 0 1px ${active ? ring.color : "var(--muted-foreground)"}`,
                    opacity: done || active ? 1 : 0.4,
                  }}
                />
              );
            })}
          </div>
        ) : hasGoal ? (
          <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
            {Math.round(ring.progress * 100)}%
          </span>
        ) : null}
      </div>
    </div>
  );
}

function PipButton({
  primary = false,
  onClick,
  label,
  className,
  children,
}: {
  primary?: boolean;
  onClick: () => void;
  label: string;
  className?: string;
  children: ReactNode;
}): JSX.Element {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      className={cn(
        "flex h-8 min-w-8 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2 font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        primary
          ? "bg-primary text-primary-foreground hover:bg-primary/90"
          : "bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground",
        className
      )}
    >
      {children}
    </button>
  );
}
