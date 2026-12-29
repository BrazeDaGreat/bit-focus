"use client";

/**
 * Focus Page
 *
 * The timer stage and its controls. The page is built around one object — a
 * progress ring with the clock inside it — and one control dock beneath it, so
 * every timer decision is made in a single place.
 *
 * The ring always means something:
 * - Pomodoro fills toward the end of the current phase, in a different colour
 *   for focus and for break.
 * - Standard fills toward your session goal. Past the goal the ring changes
 *   colour and keeps sweeping, because a goal is a target, not a stop.
 * - With no goal set, standard sweeps once per hour of the session.
 *
 * Session history and manual entry open from the timer stage.
 * While focus is on the clock, a second tag can be added there to multitask.
 *
 * Phones and tablets get their own timers instead: components/mobile/MobileTimer
 * and components/tablet/TabletTimer.
 */

import { Button } from "@/components/ui/button";
import { MobileDrawer, ResponsiveDialog } from "@/components/ui/mobile-drawer";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Input } from "@/components/ui/input";
import { displaySeconds, usePomo, usePomoStatus } from "@/hooks/PomoContext";
import { describeRing, type RingState } from "@/lib/timerRing";
import { useFocus } from "@/hooks/useFocus";
import { useTag } from "@/hooks/useTag";
import { useCurrentBlock } from "@/hooks/useCurrentBlock";
import { useTimeblocks } from "@/hooks/useTimeblocks";
import { useFocusGoal } from "@/hooks/useFocusGoal";
import { cn, formatClock, getTagColor } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { FaPause, FaPlay, FaSquare, FaYoutube } from "react-icons/fa";
import {
  FaChevronDown,
  FaHashtag,
  FaForwardFast,
  FaGear,
  FaPlus,
} from "react-icons/fa6";
import { IoIosTimer } from "react-icons/io";
import { GiTomato } from "react-icons/gi";
import { TbDeviceMobileRotated, TbPictureInPicture } from "react-icons/tb";
import LoadError from "@/components/LoadError";
import { TIMER_STATE_ENTER, timerMotionKey } from "@/components/timer-motion";
import MultitaskRow from "./Multitask";
import FocusSessionActions from "./SessionActions";
import GoalPill from "./GoalPill";
import { DOCK_BUTTON_BASE, DOCK_BUTTON_ENTER, DOCK_SLOT_BUTTON } from "./dock";
import TabletTimer from "@/components/tablet/TabletTimer";
import { pipSupported, usePipWindow } from "@/hooks/usePipWindow";
import { toast } from "sonner";
import { useIsMobile } from "@/hooks/useIsMobile";
import { useScreen } from "@/hooks/useScreen";
import MobileTimer from "@/components/mobile/MobileTimer";
import dynamic from "next/dynamic";
import {
  type JSX,
  type ReactNode,
  useEffect,
  useState,
} from "react";
import { format } from "date-fns";

// Everything behind a click stays out of the first load.
const loadPomodoroSettings = () => import("@/components/PomodoroSettings");
const PomodoroSettings = dynamic(loadPomodoroSettings, {
  ssr: false,
  loading: () => <Skeleton aria-label="Loading Pomodoro settings" className="h-96 w-full rounded-xl animate-none motion-safe:animate-pulse" />,
});
const loadYouTubePlayer = () => import("@/components/YouTubePlayer");
const YouTubePlayer = dynamic(loadYouTubePlayer, {
  ssr: false,
  loading: () => <Skeleton aria-label="Loading music" className="h-14 w-full rounded-2xl animate-none motion-safe:animate-pulse" />,
});
const loadLandscapeTimer = () => import("@/components/LandscapeTimer");
const LandscapeTimer = dynamic(loadLandscapeTimer, {
  ssr: false,
  loading: () => <div className="fixed inset-0 z-[100] bg-black" role="status" aria-label="Opening landscape timer" />,
});

// ── Focus Page ─────────────────────────────────────────────────────────────────

export default function Focus(): JSX.Element {
  const screen = useScreen();
  if (screen === "phone") return <MobileTimer />;
  return screen === "tablet" ? <TabletTimer /> : <FocusStage />;
}

function FocusStage(): JSX.Element {
  const { state, start, pause, reset, setMode, extend } = usePomoStatus();
  const [showSettings, setShowSettings] = useState(false);
  const [showYouTube, setShowYouTube] = useState(false);
  const [showLandscape, setShowLandscape] = useState(false);

  useEffect(() => {
    void useFocus.getState().ensureLoaded();
  }, []);

  const openPip = () => {
    if (!pipSupported()) {
      toast("Picture in picture needs a Chromium browser, like Chrome or Edge.");
      return;
    }
    void usePipWindow.getState().open();
  };

  // A timer started under a second ago has nothing elapsed yet, but can be reset.
  const hasElapsed = state.isRunning || state.hasElapsed;
  const isBreak = state.mode === "pomodoro" && state.phase === "break";
  const startLabel = state.isRunning ? "Pause" : hasElapsed ? "Resume" : isBreak ? "Start break" : "Start";

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="flex min-h-full flex-col items-center justify-center gap-3 px-4 py-4">
          <div className="flex h-16 w-full max-w-sm shrink-0 items-center justify-center">
            {state.task && (
              <div className={cn("min-w-0 max-w-full rounded-xl bg-primary/12 px-4 py-1.5 text-center text-sm", TIMER_STATE_ENTER)}>
                <p className="text-[11px] text-muted-foreground">Current task</p>
                <p className="truncate font-medium">{state.task.title}</p>
                <p className="truncate text-xs text-muted-foreground">Saved under #{state.task.tag}</p>
              </div>
            )}
          </div>
          <TimerRing />
          <div className="flex min-h-16 w-full max-w-md shrink-0 items-center justify-center">
            <FocusBlockRow />
          </div>
          <FocusSessionActions />
          <MultitaskRow />
          {showYouTube && (
            <div className="w-full max-w-3xl motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-1 motion-safe:duration-200">
              <YouTubePlayer onClose={() => setShowYouTube(false)} />
            </div>
          )}
        </div>
      </div>

      {/* ── Control dock ── */}
      <div className="@container w-full shrink-0 border-y bg-card/80 backdrop-blur-md">
        {/* Keep each group in the same grid tracks as its actions change. */}
        <div className="mx-auto grid w-full max-w-screen-xl items-center gap-2 px-3 py-2.5 sm:px-4 @xl:grid-cols-[minmax(0,1fr)_auto] @5xl:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
          <div className="grid h-10 w-80 max-w-full grid-cols-[1fr_1.1fr_1.15fr] items-center gap-1 justify-self-center @xl:col-start-1 @xl:row-start-1 @xl:justify-self-start">
            <DockButton
              active={state.mode === "standard"}
              onClick={() => setMode("standard")}
              icon={<IoIosTimer className="size-3.5" />}
              className={DOCK_SLOT_BUTTON}
            >
              Standard
            </DockButton>
            <DockButton
              active={state.mode === "pomodoro"}
              onClick={() => setMode("pomodoro")}
              icon={<GiTomato className="size-3.5" />}
              className={DOCK_SLOT_BUTTON}
            >
              Pomodoro
            </DockButton>
            {state.mode === "pomodoro" && (
              <DockButton
                onClick={() => setShowSettings(true)}
                onPreload={loadPomodoroSettings}
                title="Edit Pomodoro timers"
                icon={<FaGear className="size-3.5" />}
                className={cn(DOCK_SLOT_BUTTON, DOCK_BUTTON_ENTER)}
              >
                Edit timers
              </DockButton>
            )}
          </div>

          {/* Session controls — the middle of the dock */}
          <div className="grid h-10 w-full max-w-[30rem] grid-cols-[minmax(0,1fr)_minmax(4.75rem,1fr)_minmax(6.1rem,1.2fr)_minmax(0,1fr)] items-center gap-1 justify-self-center @xl:col-span-2 @xl:row-start-2 @5xl:col-span-1 @5xl:col-start-2 @5xl:row-start-1 @5xl:w-[30rem]">
            {state.mode === "standard" && <GoalPill />}

            <DockButton
              primary
              onClick={state.isRunning ? pause : start}
              title={startLabel}
              className={cn("col-start-2", DOCK_SLOT_BUTTON)}
            >
              <span key={startLabel} className={cn("flex items-center gap-1.5", TIMER_STATE_ENTER)}>
                {state.isRunning ? <FaPause className="hidden size-3 @md:block" /> : <FaPlay className="hidden size-3 @md:block" />}
                {startLabel}
              </span>
            </DockButton>
            {state.endLabel && (
              <DockButton
                onClick={reset}
                title={state.endLabel}
                className={cn("col-start-3", DOCK_SLOT_BUTTON)}
              >
                <span key={state.endLabel} className={cn("flex items-center gap-1.5", TIMER_STATE_ENTER)}>
                  {isBreak ? <FaForwardFast className="hidden size-3 @md:block" /> : <FaSquare className="hidden size-2.5 @md:block" />}
                  {state.endLabel}
                </span>
              </DockButton>
            )}

            <TagSelectorPill />
          </div>

          {/* Session tools */}
          <div className="grid grid-cols-[4rem_repeat(2,2.5rem)] items-center gap-1 justify-self-center @xl:col-start-2 @xl:row-start-1 @xl:justify-self-end @5xl:col-start-3">
            {state.mode === "pomodoro" && hasElapsed && (
              <DockButton
                onClick={() => extend()}
                icon={<FaPlus className="size-3" />}
                title={`Add 5 minutes to this ${isBreak ? "break" : "focus block"}`}
                className={cn("col-start-1", DOCK_SLOT_BUTTON, DOCK_BUTTON_ENTER)}
              >
                5 min
              </DockButton>
            )}

            <DockButton
              active={showYouTube}
              onClick={() => setShowYouTube((v) => !v)}
              onPreload={loadYouTubePlayer}
              title={showYouTube ? "Hide music" : "Show music"}
              className="col-start-2"
              icon={
                <FaYoutube
                  className={cn("size-3.5", showYouTube && "text-red-500")}
                />
              }
            />

            <DockButton
              onClick={() => setShowLandscape(true)}
              onPreload={loadLandscapeTimer}
              title="Open landscape timer"
              icon={<TbDeviceMobileRotated className="size-4" />}
              className="md:hidden md:[@media(pointer:coarse)]:flex"
            />

            <DockButton
              onClick={openPip}
              title="Open picture in picture"
              icon={<TbPictureInPicture className="size-4" />}
              className="hidden md:flex md:[@media(pointer:coarse)]:hidden"
            />
          </div>
        </div>
      </div>

      {showLandscape && (
        <LandscapeTimer onClose={() => setShowLandscape(false)} />
      )}

      {/* ── Pomodoro settings ───────────────────────────────────────────── */}
      <ResponsiveDialog
        open={showSettings}
        onOpenChange={setShowSettings}
        title="Pomodoro settings"
        description="Choose how long each focus block and break runs."
        contentClassName="max-h-[90dvh]"
        bodyClassName="pt-2"
        dialogContentClassName="max-h-[90vh] gap-0 overflow-y-auto rounded-2xl p-0 sm:max-w-md"
        dialogHeaderClassName="border-b px-5 py-4"
        dialogBodyClassName="p-5"
      >
        <PomodoroSettings />
      </ResponsiveDialog>
    </div>
  );
}

/** Calendar context belongs beside the ring it can start. */
function FocusBlockRow() {
  const { current, freeUntil, loading, titleOf, startOccurrence, isRunningOn } = useCurrentBlock(15_000);
  const savedTags = useTag((s) => s.savedTags);
  const loadFailed = useTimeblocks((s) => s.loadError !== null && s.timeblocks.length === 0);

  if (loadFailed) {
    return <LoadError what="your time blocks" retry={useTimeblocks.getState().loadTimeblocks} className="w-full max-w-md" />;
  }

  if (loading) {
    return <Skeleton aria-label="Loading current time block" className="h-12 w-full max-w-md rounded-xl animate-none motion-safe:animate-pulse" />;
  }

  if (!current) {
    return (
      <p className="rounded-xl bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
        {freeUntil ? <>Free until <span className="font-mono tabular-nums">{format(freeUntil, "h:mm a")}</span></> : "Nothing else planned today"}
      </p>
    );
  }

  const running = isRunningOn(current);
  return (
    <div className={cn(
      "flex w-full max-w-md items-center gap-2 rounded-xl bg-muted/60 p-1 motion-safe:transition-opacity motion-safe:duration-500",
      running && "opacity-40 hover:opacity-100 focus-within:opacity-100"
    )}>
      <div className="flex min-w-0 flex-1 items-center gap-2 px-2 py-2">
        <span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ backgroundColor: getTagColor(savedTags, current.block.tag)[0] }} />
        <div className="min-w-0">
          <p className="truncate text-sm font-medium" title={titleOf(current)}>{titleOf(current)}</p>
          <p className="text-xs text-muted-foreground">until <span className="font-mono tabular-nums">{format(current.end, "h:mm a")}</span></p>
        </div>
      </div>
      {!running && (
        <DockButton onClick={() => startOccurrence(current)} icon={<FaPlay className="size-3" />} className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          Start block
        </DockButton>
      )}
    </div>
  );
}

// ── Timer ring ────────────────────────────────────────────────────────────────

/** The only part of the page that follows the clock. */
function TimerRing(): JSX.Element {
  const { state } = usePomo();
  const goalMinutes = useFocusGoal((s) => s.goalMinutes);
  const seconds = displaySeconds(state);
  const isRunning = state.isRunning;
  const ring = describeRing(state, goalMinutes, state.startTime !== null || state.elapsedSeconds > 0);
  const size = 300;
  const stroke = 12;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - Math.min(1, Math.max(0, ring.progress)));

  return (
    <div
      className="relative aspect-square w-[clamp(9rem,35dvh,14.75rem)] max-w-full shrink-0 md:w-[clamp(9rem,40dvh,18.75rem)]"
      role="timer"
      aria-live="off"
      aria-label="Focus timer"
    >
      {/* Phase colour bleeds softly behind the ring */}
      <div
        className="absolute inset-6 rounded-full opacity-[0.07] blur-2xl motion-safe:transition-colors motion-safe:duration-700"
        style={{ backgroundColor: ring.color }}
        aria-hidden="true"
      />

      <svg
        viewBox={`0 0 ${size} ${size}`}
        className="size-full -rotate-90"
        aria-hidden="true"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--muted)"
          strokeWidth={stroke}
        />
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

      <div className="absolute inset-0 grid grid-rows-[1fr_auto_1fr] justify-items-center">
        <span
          className="mb-2 flex items-center gap-1.5 self-end text-[11px] font-medium uppercase tracking-[0.16em] motion-safe:transition-colors motion-safe:duration-700"
          style={{ color: ring.color }}
        >
          <span
            aria-hidden="true"
            className={cn("size-1.5 rounded-full bg-current", isRunning ? "motion-safe:animate-pulse" : "opacity-30")}
          />
          <span key={`${ring.label}:${isRunning}`} className={TIMER_STATE_ENTER}>{ring.label}</span>
        </span>

        <span
          className={cn(
            "select-none font-mono text-5xl leading-none font-semibold tracking-tighter tabular-nums motion-safe:transition-opacity motion-safe:duration-300 md:text-6xl",
            !isRunning && state.elapsedSeconds > 0 && "opacity-55",
          )}
        >
          <span key={timerMotionKey(state)} className={TIMER_STATE_ENTER}>{formatClock(seconds)}</span>
        </span>

        <div className="flex flex-col items-center">
          {ring.caption && (
            <span className="mt-2.5 text-xs text-muted-foreground">
              {ring.caption}
            </span>
          )}
          {ring.cycle && <CyclePips cycle={ring.cycle} color={ring.color} />}
        </div>
      </div>
    </div>
  );
}

/**
 * One pip per focus block in the long-break cycle. Finished blocks are solid,
 * the one in progress is outlined, the rest are quiet.
 */
function CyclePips({
  cycle,
  color,
}: {
  cycle: NonNullable<RingState["cycle"]>;
  color: string;
}): JSX.Element {
  const { current, total, onBreak } = cycle;
  // On a break, `current` is the block just finished; in focus, the one underway.
  const finished = onBreak ? current : current - 1;

  return (
    <div
      className="mt-3 flex items-center gap-1.5"
      role="img"
      aria-label={`Pomodoro ${current} of ${total}`}
      title={`Pomodoro ${current} of ${total} — a long break follows the last one`}
    >
      {Array.from({ length: total }, (_, i) => {
        const done = i < finished;
        const active = !onBreak && i === current - 1;
        return (
          <span
            key={i}
            className="size-1.5 rounded-full transition-colors duration-500"
            style={{
              backgroundColor: done ? color : "transparent",
              boxShadow: done
                ? undefined
                : `inset 0 0 0 1px ${active ? color : "var(--muted-foreground)"}`,
              opacity: done || active ? 1 : 0.4,
            }}
          />
        );
      })}
      <span className="ml-1 font-mono text-[11px] tabular-nums text-muted-foreground">
        {current}/{total}
      </span>
    </div>
  );
}

// ── Dock pieces ───────────────────────────────────────────────────────────────

function DockButton({
  active = false,
  primary = false,
  onClick,
  onPreload,
  title,
  icon,
  className,
  children,
}: {
  active?: boolean;
  primary?: boolean;
  onClick: () => void;
  /** Fetches what the button opens, ahead of the click. */
  onPreload?: () => Promise<unknown>;
  title?: string;
  icon?: JSX.Element;
  className?: string;
  children?: ReactNode;
}): JSX.Element {
  const label = title ?? (typeof children === "string" ? children : undefined);

  return (
    <button
      onClick={onClick}
      onPointerEnter={onPreload && (() => void onPreload())}
      onFocus={onPreload && (() => void onPreload())}
      title={label}
      aria-label={label}
      aria-pressed={active || undefined}
      className={cn(
        DOCK_BUTTON_BASE,
        !children && "w-10 justify-center px-0",
        primary
          ? "bg-primary text-primary-foreground hover:bg-primary/90"
          : active
          ? "bg-muted text-foreground"
          : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
        className
      )}
    >
      {icon}
      {children}
    </button>
  );
}

// ── Tag selector ──────────────────────────────────────────────────────────────

function TagSelectorPill(): JSX.Element {
  const globalTag = useTag((s) => s.tag);
  const setTag = useTag((s) => s.setTag);
  const removeTag = useTag((s) => s.removeTag);
  const savedTags = useTag((s) => s.savedTags);
  const { state } = usePomoStatus();
  const tag = state.task?.tag || globalTag;
  const [open, setOpen] = useState(false);
  const [tempTag, setTempTag] = useState("");
  const isMobile = useIsMobile();

  const tagColor = savedTags.find((t) => t.t === tag)?.c;

  const handleSave = () => {
    if (tempTag.trim()) {
      setTag(tempTag.trim());
    }
    setOpen(false);
    setTempTag("");
  };

  const trigger = (
    <button
      title={tag || "Session tag"}
      disabled={!!state.task}
      className={cn(
        DOCK_BUTTON_BASE,
        "col-start-4 w-full min-w-0 justify-center gap-1 px-1.5 text-xs",
        tag
          ? "text-foreground hover:opacity-90"
          : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
      )}
      style={tag && tagColor ? { backgroundColor: tagColor + "24" } : undefined}
    >
      {tag ? (
        <>
          <span
            className="size-2 shrink-0 rounded-full"
            style={{ backgroundColor: tagColor ?? "var(--muted-foreground)" }}
          />
          <span className="line-clamp-2 min-w-0 text-left leading-tight [overflow-wrap:anywhere]">{tag}</span>
        </>
      ) : (
        <>
          <FaHashtag className="size-3.5" />
          Tag
        </>
      )}
      <FaChevronDown className="size-2.5 shrink-0 opacity-60" />
    </button>
  );

  const content = (
    <div className="flex flex-col gap-4 md:gap-3">
      {savedTags.length > 0 && (
        <div className="flex max-h-48 flex-wrap gap-2 overflow-y-auto overscroll-contain md:max-h-32 md:gap-1.5">
          {savedTags.map((savedTag) => (
            <button
              type="button"
              key={savedTag.t}
              onClick={() => {
                setTag(savedTag.t);
                setOpen(false);
              }}
              className={cn(
                "min-h-10 touch-manipulation rounded-full px-3 text-sm font-medium transition-opacity hover:opacity-80 md:min-h-0 md:px-2.5 md:py-1 md:text-xs",
                tag === savedTag.t && "ring-2 ring-offset-1 ring-offset-background"
              )}
              style={{
                backgroundColor: savedTag.c + "33",
                color: savedTag.c,
                border: `1px solid ${savedTag.c}55`,
              }}
            >
              {savedTag.t}
            </button>
          ))}
        </div>
      )}

      <div className="flex gap-2">
        <Input
          value={tempTag}
          onChange={(event) => setTempTag(event.target.value)}
          onKeyDown={(event) => event.key === "Enter" && handleSave()}
          placeholder="New tag…"
          aria-label="New session tag"
          className="h-12 rounded-xl text-base md:h-8 md:rounded-md md:text-xs"
        />
        <Button
          size="sm"
          onClick={handleSave}
          disabled={!tempTag.trim()}
          className="h-12 shrink-0 rounded-full px-5 md:h-8 md:rounded-md md:px-3"
        >
          Set
        </Button>
      </div>

      {tag && (
        <button
          type="button"
          onClick={() => {
            removeTag();
            setOpen(false);
          }}
          className="min-h-12 touch-manipulation rounded-xl px-3 text-left text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground md:min-h-0 md:rounded-none md:px-0 md:text-xs md:hover:bg-transparent"
        >
          Clear tag
        </button>
      )}
    </div>
  );

  if (state.task) return trigger;
  if (isMobile) {
    return (
      <MobileDrawer
        open={open}
        onOpenChange={setOpen}
        trigger={trigger}
        title="Session tag"
        description="Label this focus session so it is easy to find later."
      >
        {content}
      </MobileDrawer>
    );
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent className="w-60 rounded-xl p-3">
        {content}
      </PopoverContent>
    </Popover>
  );
}
