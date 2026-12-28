/**
 * Tablet Timer
 *
 * The phone's clock in a tank, with the task list beside it (or under it,
 * upright). Everything the timer needs sits inside the panel; the list and the
 * session tools stay outside it and recede while focus runs.
 *
 * @fileoverview Timer screen for tablets
 */

"use client";

import { useEffect, useMemo, useState, type JSX } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { format } from "date-fns";
import { AudioLines, ChevronRight, Maximize, Music, Pause, PictureInPicture2, Play, Plus, SkipForward, Square } from "lucide-react";
import { toast } from "sonner";
import GoalPill from "@/app/focus/GoalPill";
import MultitaskRow from "@/app/focus/Multitask";
import FocusSessionActions from "@/app/focus/SessionActions";
import LoadError from "@/components/LoadError";
import FocusTargetRow, { type FocusTarget } from "@/components/mobile/FocusTargetRow";
import { ClockDigits, ClockLevel } from "@/components/mobile/MobileClock";
import { ModeSwitch, QuietButton, SessionState, TimerNote, useSpaceToBegin } from "@/components/mobile/MobileTimer";
import TaskTick from "@/components/mobile/TaskTick";
import { TIMER_PRIMARY } from "@/components/mobile/timer-layout";
import { useFocusTarget } from "@/components/mobile/useFocusTarget";
import { Skeleton } from "@/components/ui/skeleton";
import { usePomoStatus } from "@/hooks/PomoContext";
import { useAmbience } from "@/hooks/useAmbience";
import { useConfig } from "@/hooks/useConfig";
import { useCurrentBlock, useNow } from "@/hooks/useCurrentBlock";
import { useFocus } from "@/hooks/useFocus";
import { useFocusGoal } from "@/hooks/useFocusGoal";
import { pipSupported, usePipWindow } from "@/hooks/usePipWindow";
import { useProjects } from "@/hooks/useProjects";
import { useScreen } from "@/hooks/useScreen";
import { useTag } from "@/hooks/useTag";
import { useTasks } from "@/hooks/useTasks";
import { useTimeblocks } from "@/hooks/useTimeblocks";
import { describeDue, groupPhoneTasks } from "@/lib/phone-tasks";
import { isTaskOverdue, type Task } from "@/lib/tasks";
import { cn, getTagColor } from "@/lib/utils";
import TabletTimerSkeleton from "./TabletTimerSkeleton";

const loadFullScreen = () => import("@/components/LandscapeTimer");
const FullScreenTimer = dynamic(loadFullScreen, {
  ssr: false,
  loading: () => <div className="fixed inset-0 z-[100] bg-black" role="status" aria-label="Opening full screen timer" />,
});
const loadSounds = () => import("@/components/mobile/AmbienceSheet");
const AmbienceSheet = dynamic(loadSounds, { ssr: false });
const loadMusic = () => import("@/components/YouTubePlayer");
const YouTubePlayer = dynamic(loadMusic, {
  ssr: false,
  loading: () => <Skeleton aria-label="Loading music" className="h-14 w-full rounded-2xl animate-none motion-safe:animate-pulse" />,
});

const TOOL =
  "flex h-11 touch-manipulation items-center gap-2 rounded-xl px-3 text-sm font-medium text-muted-foreground active:bg-muted focus-visible:outline-2 focus-visible:outline-primary [&>svg]:size-4";
/** What is not the clock steps back while it runs, and stays tappable. */
const RECEDE = "motion-safe:transition-opacity motion-safe:duration-500";
const RECEDED = "opacity-40 focus-within:opacity-100";

export default function TabletTimer(): JSX.Element {
  // The saved timer is restored in an effect; wait rather than flash an empty clock.
  const screen = useScreen();
  const [restored, setRestored] = useState(screen !== null);
  useEffect(() => setRestored(true), []);

  return screen === null || !restored ? <TabletTimerSkeleton /> : <TimerScreen />;
}

function TimerScreen(): JSX.Element {
  const { state, pause, reset, extend } = usePomoStatus();
  const target = useFocusTarget();
  const { onBreak, onClock, inSession, begin } = target;
  const goalMinutes = useFocusGoal((s) => s.goalMinutes);
  const tasksOn = useConfig((s) => s.featureToggles.projects);
  const [fullScreen, setFullScreen] = useState(false);
  const [music, setMusic] = useState(false);
  const paused = onClock && !state.isRunning;
  const recede = cn(RECEDE, state.isRunning && RECEDED);

  useEffect(() => {
    void useTasks.getState().ensureLoaded();
    void useProjects.getState().ensureLoaded();
    void useFocus.getState().ensureLoaded();
  }, []);
  useSpaceToBegin(begin, onClock);

  const openPip = () => {
    if (!pipSupported()) {
      toast("Picture in picture needs a Chromium browser, like Chrome or Edge.");
      return;
    }
    void usePipWindow.getState().open();
  };

  return (
    <main className="flex flex-[1_1_0] gap-4 px-5 pt-5 pb-4 landscape:min-h-[44rem] portrait:min-h-[56rem] portrait:flex-col">
      <h1 className="sr-only">Timer</h1>
      <div className="flex min-h-0 min-w-0 flex-col gap-2 landscape:flex-1 portrait:h-[66%] portrait:min-h-[40rem] portrait:shrink-0">
        <section aria-label="Timer" className="relative isolate flex min-h-0 flex-1 flex-col items-center gap-2 rounded-3xl bg-muted/40 p-4">
          <ClockLevel className="pointer-events-none absolute inset-0 -z-10 rounded-3xl" goalMinutes={goalMinutes} />
          <div className="flex h-14 w-full max-w-sm shrink-0 items-center justify-center">
            {onClock || onBreak ? <SessionState /> : <ModeSwitch />}
          </div>
          <div className="flex min-h-24 w-full flex-1 items-center justify-center [container-type:size]">
            <ClockDigits />
          </div>
          <div className="flex w-full max-w-md shrink-0 flex-col gap-2">
            <NowBlock />
            <div className="flex min-h-12 items-center justify-center text-center">
              <TimerNote standard={<GoalPill className="h-12 w-auto rounded-xl px-4 text-base" />} />
            </div>
            <FocusTargetRow target={target} />
            <button
              type="button"
              onClick={state.isRunning ? pause : begin}
              className={cn(
                TIMER_PRIMARY,
                "shrink-0 bg-primary text-primary-foreground transition-transform duration-150 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none"
              )}
            >
              {state.isRunning ? <Pause className="size-6 fill-current" aria-hidden="true" /> : <Play className="size-6 fill-current" aria-hidden="true" />}
              {state.isRunning ? "Pause" : paused ? "Resume" : onBreak ? "Start break" : "Start"}
            </button>
            <div className="grid auto-cols-fr grid-flow-col gap-2">
              {onBreak ? (
                <QuietButton icon={<SkipForward className="fill-current" />} onClick={reset}>Skip break</QuietButton>
              ) : (
                paused && inSession && <QuietButton icon={<Square className="scale-75 fill-current" />} onClick={reset}>End session</QuietButton>
              )}
              {state.mode === "pomodoro" && (onClock || onBreak) && (
                <QuietButton icon={<Plus />} bare={state.isRunning} onClick={() => extend()}>5 min</QuietButton>
              )}
              <QuietButton
                icon={<Maximize />}
                bare={state.isRunning}
                onClick={() => setFullScreen(true)}
                onPointerEnter={() => void loadFullScreen().catch(() => {})}
              >
                Full screen
              </QuietButton>
            </div>
          </div>
        </section>

        <div className={cn("flex shrink-0 flex-col items-center gap-1", recede)}>
          <MultitaskRow />
          <div className="flex flex-wrap items-center justify-center gap-x-1">
            <FocusSessionActions buttonClassName="h-11 rounded-xl px-3 text-sm has-[>svg]:px-3" />
            <SoundsTool />
            <button
              type="button"
              aria-pressed={music}
              onClick={() => setMusic((shown) => !shown)}
              onPointerEnter={() => void loadMusic().catch(() => {})}
              className={cn(TOOL, music && "bg-muted text-foreground")}
            >
              <Music aria-hidden="true" />
              Music
            </button>
            {/* Picture in picture needs a pointer: narrow desktop windows land here too. */}
            <button type="button" onClick={openPip} className={cn(TOOL, "hidden [@media(pointer:fine)]:flex")}>
              <PictureInPicture2 aria-hidden="true" />
              Pop out
            </button>
          </div>
          {music && (
            <div className="w-full">
              <YouTubePlayer onClose={() => setMusic(false)} />
            </div>
          )}
        </div>
      </div>

      {tasksOn && <TaskList target={target} className={cn("min-h-0 overflow-y-auto overscroll-contain landscape:w-[clamp(16rem,34%,24rem)] portrait:flex-1", recede)} />}

      {fullScreen && <FullScreenTimer onClose={() => setFullScreen(false)} onStart={begin} />}
    </main>
  );
}

/** The calendar block that is on now, while the timer is not already on it. */
function NowBlock(): JSX.Element | null {
  const { current, titleOf, startOccurrence, isRunningOn } = useCurrentBlock(15_000);
  const savedTags = useTag((s) => s.savedTags);
  const failed = useTimeblocks((s) => s.loadError !== null && s.timeblocks.length === 0);

  if (failed) return <LoadError what="your time blocks" retry={useTimeblocks.getState().loadTimeblocks} />;
  if (!current || isRunningOn(current)) return null;
  return (
    <div className="flex min-h-14 items-center gap-3 rounded-2xl bg-muted/60 pr-1 pl-4">
      <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: getTagColor(savedTags, current.block.tag)[0] }} />
      <p className="min-w-0 flex-1 truncate text-base">
        <span className="font-medium">{titleOf(current)}</span>
        <span className="text-muted-foreground"> until {format(current.end, "h:mm a")}</span>
      </p>
      <button
        type="button"
        onClick={() => startOccurrence(current)}
        className="flex h-12 shrink-0 touch-manipulation items-center gap-2 rounded-xl px-3 text-base font-medium text-primary active:bg-primary/12 focus-visible:outline-2 focus-visible:outline-primary"
      >
        <Play className="size-4 fill-current" aria-hidden="true" />
        Start block
      </button>
    </div>
  );
}

function SoundsTool(): JSX.Element {
  // Undefined until first opened; the drawer then stays mounted.
  const [open, setOpen] = useState<boolean>();
  const playing = useAmbience((s) => !s.isPaused && Object.values(s.tracks).some((track) => track.enabled));
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={!!open}
        onPointerEnter={() => void loadSounds().catch(() => {})}
        onClick={() => setOpen(true)}
        className={cn(TOOL, playing && "bg-primary/12 text-primary")}
      >
        <AudioLines aria-hidden="true" />
        Sounds
      </button>
      {open !== undefined && <AmbienceSheet open={open} onOpenChange={setOpen} />}
    </>
  );
}

/** Open tasks in the phone's order. Tapping one puts it above Start. */
function TaskList({ target, className }: { target: FocusTarget; className: string }): JSX.Element {
  const tasks = useTasks((s) => s.tasks);
  const loading = useTasks((s) => s.loading);
  const failed = useTasks((s) => s.error !== null && s.tasks.length === 0);
  const projects = useProjects((s) => s.projects);
  const now = useNow(60_000);
  const { due, starred, later } = useMemo(() => {
    const closed = new Set(projects.filter((p) => p.status === "Closed").map((p) => p.id!));
    return groupPhoneTasks(tasks, closed, now);
  }, [tasks, projects, now]);

  const group = (title: string | undefined, rows: Task[]) =>
    rows.length > 0 && (
      <section aria-label={title ?? "Tasks"}>
        {title && <h3 className="mb-1 px-2 text-base font-semibold text-muted-foreground">{title}</h3>}
        <ul>
          {rows.map((task) => {
            const selected = task.uid === target.task?.uid;
            const dueText = describeDue(task, now);
            const project = projects.find((p) => p.id === task.projectId)?.title;
            return (
              <li key={task.id} className={cn("flex min-h-16 items-center rounded-2xl", selected && "bg-primary/12")}>
                <TaskTick task={task} />
                <button
                  type="button"
                  aria-pressed={selected}
                  onClick={() => target.chooseTask(task)}
                  className="flex min-h-16 min-w-0 flex-1 touch-manipulation flex-col justify-center gap-0.5 rounded-xl py-2 pr-3 pl-1 text-left active:bg-muted/60 focus-visible:outline-2 focus-visible:outline-primary"
                >
                  <span className="line-clamp-2 text-[1.0625rem] leading-snug break-words">{task.title}</span>
                  {(dueText || project) && (
                    <span className="w-full truncate text-sm text-muted-foreground">
                      {dueText && <span className={cn(isTaskOverdue(task) && "text-destructive")}>{dueText}</span>}
                      {dueText && project && " · "}
                      {project}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    );

  return (
    <aside aria-label="Tasks" className={className}>
      <div className="flex items-center justify-between gap-3 px-2">
        <h2 className="text-2xl font-semibold tracking-tight">Tasks</h2>
        <Link
          href="/projects"
          className="flex h-12 touch-manipulation items-center gap-1 rounded-xl px-2 text-base text-muted-foreground active:bg-muted focus-visible:outline-2 focus-visible:outline-primary"
        >
          All tasks
          <ChevronRight className="size-5" aria-hidden="true" />
        </Link>
      </div>
      {target.inSession && <p className="px-2 pb-2 text-sm text-muted-foreground">Choosing another task saves the time so far first.</p>}
      {failed ? (
        <LoadError what="your tasks" retry={useTasks.getState().loadTasks} />
      ) : loading ? (
        <Skeleton aria-label="Loading tasks" className="h-56 rounded-2xl animate-none motion-safe:animate-pulse" />
      ) : due.length + starred.length + later.length === 0 ? (
        <div className="rounded-2xl bg-muted/40 p-5">
          <p className="text-lg font-medium">No open tasks</p>
          <p className="mt-1 text-base text-muted-foreground">Add one on the Tasks tab, or start the timer on a tag.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          {group("Due", due)}
          {group("Starred", starred)}
          {group(due.length || starred.length ? "Everything else" : undefined, later)}
        </div>
      )}
    </aside>
  );
}
