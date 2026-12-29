/**
 * Mobile Timer
 *
 * The phone's home screen: a clock, what it is for, and one big button. The
 * mode switch is only there before a session, and ending one takes a pause
 * first, so while focus runs the only main buttons are Pause and Full screen.
 * Two icons flank the top: Details (focus history) and ambient sounds.
 *
 * Pomodoro lengths, history and sounds open in drawers. Everything else the
 * Focus page offers (goal, multitask, extra time, music) stays on larger screens
 * or in Settings.
 *
 * @fileoverview Timer screen for phones
 */

"use client";

import { useEffect, useRef, useState, type JSX, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { AudioLines, ChartColumn, ChevronDown, Maximize, Pause, Play, SkipForward, Square } from "lucide-react";
import { MobileDrawer } from "@/components/ui/mobile-drawer";
import { Skeleton } from "@/components/ui/skeleton";
import { TIMER_STATE_ENTER } from "@/components/timer-motion";
import { cyclePosition, phaseLabel, usePomoStatus, type TimerMode } from "@/hooks/PomoContext";
import { useScreen } from "@/hooks/useScreen";
import { useAmbience } from "@/hooks/useAmbience";
import { useFocus } from "@/hooks/useFocus";
import { useProjects } from "@/hooks/useProjects";
import { useTasks } from "@/hooks/useTasks";
import { useTimerResume } from "@/hooks/useTimerResume";
import { humanMinutes } from "@/lib/timerRing";
import type { SessionEndLabel } from "@/lib/timer-state";
import { cn } from "@/lib/utils";
import FocusTargetRow from "./FocusTargetRow";
import MobileClock from "./MobileClock";
import MobileTimerSkeleton from "./MobileTimerSkeleton";
import { TIMER_CLOCK, TIMER_CONTROLS, TIMER_NOTE, TIMER_PRIMARY, TIMER_SCREEN, TIMER_TOP } from "./timer-layout";
import { useFocusTarget } from "./useFocusTarget";

const loadFullScreen = () => import("@/components/LandscapeTimer");
const FullScreenTimer = dynamic(loadFullScreen, {
  ssr: false,
  loading: () => <div className="fixed inset-0 z-[100] bg-black" role="status" aria-label="Opening full screen timer" />,
});

const loadLengths = () => import("@/components/PomodoroSettings");
const PomodoroLengths = dynamic(loadLengths, {
  ssr: false,
  loading: () => <Skeleton aria-label="Loading lengths" className="h-80 rounded-xl animate-none motion-safe:animate-pulse" />,
});

const loadGraph = () => import("@/app/focus/Graph");
const Graph = dynamic(loadGraph, {
  ssr: false,
  loading: () => <Skeleton aria-label="Loading focus history" className="h-96 rounded-xl animate-none motion-safe:animate-pulse" />,
});

const loadSounds = () => import("./AmbienceSheet");
const AmbienceSheet = dynamic(loadSounds, { ssr: false });

const MODES: { mode: TimerMode; label: string }[] = [
  { mode: "standard", label: "Standard" },
  { mode: "pomodoro", label: "Pomodoro" },
];

export default function MobileTimer(): JSX.Element {
  // The saved timer is restored in an effect. On the first load, wait for it
  // rather than flash an empty clock in the wrong mode.
  const screen = useScreen();
  const [restored, setRestored] = useState(screen !== null);
  useEffect(() => setRestored(true), []);

  return screen === null || !restored ? <MobileTimerSkeleton /> : <TimerScreen />;
}

function TimerScreen(): JSX.Element {
  const { state, pause, reset } = usePomoStatus();
  const target = useFocusTarget();
  const { onBreak, onClock, inSession, begin } = target;
  const [fullScreen, setFullScreen] = useState(false);
  const paused = onClock && !state.isRunning;
  const startLabel = state.isRunning ? "Pause" : paused ? "Resume" : onBreak ? "Start break" : "Start";

  useEffect(() => {
    void useTasks.getState().ensureLoaded();
    void useProjects.getState().ensureLoaded();
  }, []);

  useSpaceToBegin(begin, onClock);

  return (
    <div className={TIMER_SCREEN}>
      <div className={cn(TIMER_TOP, "gap-2")}>
        <DetailsButton />
        <div className="flex min-w-0 flex-1 justify-center">
          {onClock || onBreak ? <SessionState /> : <ModeSwitch />}
        </div>
        <SoundsButton />
      </div>

      <div className={TIMER_CLOCK}>
        <MobileClock />
      </div>

      <div className={TIMER_CONTROLS}>
        <div className={TIMER_NOTE}>
          <TimerNote />
        </div>
        <FocusTargetRow target={target} />
        <button
          type="button"
          onClick={state.isRunning ? pause : begin}
          className={cn(
            TIMER_PRIMARY,
            "bg-primary text-primary-foreground transition-transform duration-150 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none"
          )}
        >
          <TimerPrimaryContent label={startLabel} />
        </button>
        <div className="grid h-13 grid-cols-2 gap-2 wide:h-12">
          {state.endLabel && (onBreak || (paused && inSession)) && (
            <TimerEndButton label={state.endLabel} onClick={reset} />
          )}
          <QuietButton
            icon={<Maximize />}
            bare={state.isRunning}
            className="col-start-2"
            onClick={() => setFullScreen(true)}
            onPointerEnter={() => void loadFullScreen().catch(() => {})}
          >
            Full screen
          </QuietButton>
        </div>
      </div>

      {fullScreen && <FullScreenTimer onClose={() => setFullScreen(false)} onStart={begin} />}
    </div>
  );
}

export function TimerPrimaryContent({ label }: { label: "Pause" | "Resume" | "Start break" | "Start" }) {
  const Icon = label === "Pause" ? Pause : Play;
  return (
    <span key={label} className={cn("flex items-center gap-3", TIMER_STATE_ENTER)}>
      <Icon className="size-6 fill-current" aria-hidden="true" />
      {label}
    </span>
  );
}

export function TimerEndButton({ label, onClick }: { label: SessionEndLabel; onClick: () => void }) {
  return (
    <QuietButton
      className={cn("col-start-1", TIMER_STATE_ENTER)}
      icon={label === "Skip break"
        ? <SkipForward className="fill-current" aria-hidden="true" />
        : <Square className="scale-75 fill-current" aria-hidden="true" />}
      onClick={onClick}
    >
      <span key={label} className={TIMER_STATE_ENTER}>{label}</span>
    </QuietButton>
  );
}

/** The app-wide Space shortcut starts a bare timer; here it starts what the screen shows. */
export function useSpaceToBegin(begin: () => void, onClock: boolean): void {
  const beginRef = useRef(begin);
  beginRef.current = begin;
  useEffect(() => {
    if (onClock) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== "Space" || event.repeat || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      if (event.target instanceof HTMLElement && event.target.closest("input, textarea, select, button, a, [contenteditable], [role=dialog]")) return;
      event.preventDefault();
      beginRef.current();
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [onClock]);
}

export function ModeSwitch(): JSX.Element {
  const { state, setMode } = usePomoStatus();
  return (
    <div role="group" aria-label="Timer mode" className={cn("grid h-14 w-full grid-cols-2 gap-1 rounded-2xl bg-muted/60 p-1", TIMER_STATE_ENTER)}>
      {MODES.map(({ mode, label }) => (
        <button
          key={mode}
          type="button"
          aria-pressed={state.mode === mode}
          onClick={() => setMode(mode)}
          className={cn(
            "touch-manipulation rounded-xl text-base transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-primary",
            state.mode === mode ? "bg-background font-semibold shadow-xs" : "font-medium text-muted-foreground"
          )}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

const TOP_BUTTON =
  "grid size-14 shrink-0 touch-manipulation place-items-center rounded-2xl text-muted-foreground active:bg-muted focus-visible:outline-2 focus-visible:outline-primary";

/** The desktop's Details: the focus history graph, over the timer. */
function DetailsButton(): JSX.Element {
  // Undefined until first opened; the drawer then stays mounted for its close animation.
  const [open, setOpen] = useState<boolean>();
  return (
    <>
      <button
        type="button"
        aria-label="Details"
        title="Details"
        aria-haspopup="dialog"
        aria-expanded={!!open}
        onPointerEnter={() => void loadGraph().catch(() => {})}
        onClick={() => {
          void useFocus.getState().ensureLoaded();
          setOpen(true);
        }}
        className={TOP_BUTTON}
      >
        <ChartColumn className="size-6" aria-hidden="true" />
      </button>
      {open !== undefined && (
        <MobileDrawer open={open} onOpenChange={setOpen} title="Focus history" contentClassName="max-h-[94dvh]" bodyClassName="px-3">
          <Graph />
        </MobileDrawer>
      )}
    </>
  );
}

function SoundsButton(): JSX.Element {
  const [open, setOpen] = useState<boolean>();
  const playing = useAmbience((s) => !s.isPaused && Object.values(s.tracks).some((track) => track.enabled));
  return (
    <>
      <button
        type="button"
        aria-label={playing ? "Ambient sounds, playing" : "Ambient sounds"}
        title="Ambient sounds"
        aria-haspopup="dialog"
        aria-expanded={!!open}
        onPointerEnter={() => void loadSounds().catch(() => {})}
        onClick={() => setOpen(true)}
        className={cn(TOP_BUTTON, playing && "bg-primary/12 text-primary")}
      >
        <AudioLines className="size-6" aria-hidden="true" />
      </button>
      {open !== undefined && <AmbienceSheet open={open} onOpenChange={setOpen} />}
    </>
  );
}

/** Which part of the session this is, where the mode switch was. */
export function SessionState(): JSX.Element {
  const { state } = usePomoStatus();
  const onBreak = state.mode === "pomodoro" && state.phase === "break";
  const { current, total } = cyclePosition(state);

  return (
    <p className={cn("flex items-center gap-2.5 text-lg font-medium", TIMER_STATE_ENTER)}>
      <span
        className={cn("size-2.5 rounded-full motion-safe:transition-colors", state.isRunning ? "motion-safe:animate-pulse" : "opacity-40")}
        style={{ backgroundColor: onBreak ? "var(--chart-2)" : "var(--primary)" }}
        aria-hidden="true"
      />
      <span key={`${state.phase}:${state.isRunning}`} className={TIMER_STATE_ENTER}>
        {onBreak ? phaseLabel(state) : state.isRunning ? "Focusing" : "Paused"}
      </span>
      {state.mode === "pomodoro" && !onBreak && (
        <span className="font-mono text-base font-normal tabular-nums text-muted-foreground">
          <span className="sr-only">Pomodoro </span>
          {current}/{total}
        </span>
      )}
    </p>
  );
}

/** One line under the clock, only when there is something worth saying. */
export function TimerNote({ standard = null }: { standard?: ReactNode }): ReactNode {
  const { state } = usePomoStatus();
  const awaySeconds = useTimerResume((s) => s.awaySeconds);
  // Undefined until first opened; the drawer then stays mounted for its close animation.
  const [open, setOpen] = useState<boolean>();

  if (!state.isRunning && state.hasElapsed && awaySeconds !== null) {
    const minutes = Math.round(awaySeconds / 60);
    return (
      <p role="status" className={cn("text-sm leading-tight text-balance text-muted-foreground", TIMER_STATE_ENTER)}>
        Paused when the page closed.
        {minutes > 0 && ` You were away for ${humanMinutes(minutes)}; that time isn't counted.`}
      </p>
    );
  }
  if (state.mode !== "pomodoro") return standard;
  if (state.phase !== "focus" || state.isRunning || state.hasElapsed) return null;

  const { focusDuration, breakDuration } = state.pomodoroSettings;
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={!!open}
        aria-label={`${focusDuration} minutes of focus, ${breakDuration} minutes of break. Change lengths`}
        onPointerEnter={() => void loadLengths().catch(() => {})}
        onClick={() => setOpen(true)}
        className="flex min-h-12 touch-manipulation items-center gap-1 rounded-xl px-3 text-sm text-muted-foreground active:bg-muted focus-visible:outline-2 focus-visible:outline-primary [@media(height<350px)]:hidden"
      >
        {focusDuration} min focus, {breakDuration} min break
        <ChevronDown className="size-4" aria-hidden="true" />
      </button>
      {open !== undefined && (
        <MobileDrawer open={open} onOpenChange={setOpen} title="Pomodoro lengths" bodyClassName="px-4">
          <PomodoroLengths timingsOnly className="gap-3" />
        </MobileDrawer>
      )}
    </>
  );
}

export function QuietButton({
  icon,
  bare = false,
  children,
  className,
  ...props
}: {
  icon: JSX.Element;
  /** Drops the fill, for while focus runs. */
  bare?: boolean;
  children: ReactNode;
  className?: string;
  onClick: () => void;
  onPointerEnter?: () => void;
}): JSX.Element {
  return (
    <button
      type="button"
      {...props}
      className={cn(
        "flex h-13 min-w-0 touch-manipulation items-center justify-center gap-1.5 rounded-2xl px-1 text-sm leading-tight font-medium motion-safe:transition-colors motion-safe:duration-150 active:bg-muted focus-visible:outline-2 focus-visible:outline-primary wide:h-12 [&>svg]:size-5 [&>svg]:shrink-0",
        bare ? "text-muted-foreground" : "bg-muted/60",
        className,
      )}
    >
      {icon}
      {children}
    </button>
  );
}
