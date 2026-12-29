"use client";

/**
 * Home Dashboard
 *
 * Client half of the home page (`app/page.tsx` renders the greeting header on
 * the server side of the boundary and this beneath it). Two zones with a deliberate seam between them:
 *
 * 1. **Now** — what to do in the next minute. Today's focus total, the start
 *    control, starred tasks, and the issues due soonest.
 * 2. **Review** — what already happened. A daily trend, where the time went
 *    by tag, and the year heatmap.
 *
 * The split exists because the two halves answer different questions and were
 * previously interleaved, which left the page reading as one flat pile of
 * panels with no lead element.
 */

import { significantTagChanges } from "@/lib/statistics";
import { FocusSession, useFocus } from "@/hooks/useFocus";
import {
  cn,
  durationFromSeconds,
  formatTimeNew,
  getTagColor,
  humanDuration,
  reduceSessions,
} from "@/lib/utils";
import dynamic from "next/dynamic";

import {
  addDays,
  addHours,
  differenceInCalendarDays,
  format,
  isSameDay,
  startOfDay,
  startOfHour,
  subDays,
} from "date-fns";
import { Skeleton } from "@/components/ui/skeleton";
import {
  FaArrowRightLong,
  FaArrowTrendDown,
  FaArrowTrendUp,
  FaPause,
  FaPlay,
} from "react-icons/fa6";
import { Button } from "@/components/ui/button";
import { useTag } from "@/hooks/useTag";
import { ChevronLeft, ChevronRight, Tags } from "lucide-react";
import { type JSX, type ReactNode, useState, useEffect, useMemo } from "react";
import { useProjects } from "@/hooks/useProjects";
import { useTimeblocks } from "@/hooks/useTimeblocks";
import LoadError from "@/components/LoadError";
import { useTasks } from "@/hooks/useTasks";
import { TaskRow } from "@/components/tasks/TaskRow";
import { TaskWeeklyReview } from "@/components/tasks/TaskWeeklyReview";
import { matchesTask, isTaskOverdue, taskDeadline, taskMinutes } from "@/lib/tasks";
import { useRouter } from "next/navigation";
import { useConfig } from "@/hooks/useConfig";
import { usePomoStatus } from "@/hooks/PomoContext";
import { usePomodoroLog } from "@/hooks/usePomodoroLog";
import { ResponsiveDialog } from "@/components/ui/mobile-drawer";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ReviewRange as RangeSelect } from "./ReviewRange";
import type { TrendDatum } from "./TrendChart";
import NowCard from "./NowCard";
import StarredTasks from "./StarredTasks";
import WeeklyDigestButton from "./WeeklyDigestButton";
import { WeeklyGoals, useTagGoalMenu } from "./TagGoals";

// ── code-split, below-the-fold and on-demand pieces ─────────────────────────

/** Recharts is the heaviest dependency on this page; it loads behind a same-size placeholder. */
const TrendChart = dynamic(() => import("./TrendChart"), {
  ssr: false,
  loading: () => <Skeleton className="h-full w-full rounded-xl" />,
});

/** The year heatmap sits at the very bottom of the page. */
const FocusHeatmap = dynamic(() => import("@/components/FocusHeatmap"), {
  ssr: false,
  loading: () => <Skeleton className="h-64 w-full rounded-xl" />,
});

/** Form behind "Manage tags": only needed when the dialog opens. */
const loadManageTagsContent = () => import("./ManageTagsContent");
const ManageTagsContent = dynamic(loadManageTagsContent, { ssr: false });

// ── helpers ──────────────────────────────────────────────────────────────────

/** Total focus seconds inside a half-open window [start, end). */
function focusBetween(
  sessions: FocusSession[],
  start: Date,
  end: Date
): number {
  const from = start.getTime();
  const to = end.getTime();
  return reduceSessions(
    sessions.filter((s) => {
      const t = new Date(s.startTime).getTime();
      return t >= from && t < to;
    })
  );
}

/** Percentage change against a baseline, or null when there is nothing to compare. */
function percentChange(current: number, baseline: number): number | null {
  if (baseline <= 0) return null;
  return Math.round(((current - baseline) / baseline) * 100);
}

// ── Home Page ─────────────────────────────────────────────────────────────────

/**
 * @param props.reviewOnly - Leave out what to do next. Tablets show this under
 *   Stats, where the timer and the task list are screens of their own.
 */
export default function Dashboard({ reviewOnly = false }: { reviewOnly?: boolean } = {}): JSX.Element {
  const featureProjects = useConfig((s) => s.featureToggles.projects);
  const focusFailed = useFocus((s) => !!s.loadError && !s.focusSessions.length);
  const tasksFailed = useTasks((s) => !!s.error && !s.tasks.length);
  const projectsFailed = useProjects((s) => !!s.loadError && !s.projects.length);
  const blocksFailed = useTimeblocks((s) => !!s.loadError && !s.timeblocks.length);
  const dueFailed = featureProjects && (tasksFailed || projectsFailed);

  useEffect(() => {
    void useFocus.getState().ensureLoaded();
    void useTasks.getState().ensureLoaded();
    void useProjects.getState().ensureLoaded();
  }, []);

  const failed = [
    focusFailed && "focus history",
    featureProjects && tasksFailed && "tasks",
    featureProjects && projectsFailed && "projects",
    blocksFailed && "time blocks",
  ].filter((name): name is string => !!name);
  const retryFailed = () =>
    Promise.all([
      focusFailed && useFocus.getState().loadFocusSessions(),
      tasksFailed && useTasks.getState().loadTasks(),
      projectsFailed && useProjects.getState().loadProjects(),
      blocksFailed && useTimeblocks.getState().loadTimeblocks(),
    ]);
  const showDue = featureProjects && !dueFailed && !reviewOnly;

  return (
    <>
      {/* ── Zone 1: Now ── */}
      {failed.length > 0 && (
        <LoadError
          className="mb-4"
          what={`your ${new Intl.ListFormat("en-GB").format(failed)}`}
          retry={retryFailed}
        />
      )}
      <div
        className={cn(
          "grid gap-4",
          showDue ? "lg:grid-cols-[1.6fr_1fr]" : "lg:grid-cols-1"
        )}
      >
        <TodayPanel failed={focusFailed} reviewOnly={reviewOnly} />
        {showDue && <DuePanel />}
      </div>

      {/* ── Seam ── */}
      {reviewOnly ? (
        <div className="h-4" />
      ) : (
        <div className="mb-4 mt-10 flex items-center gap-3">
          <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            Review
          </h2>
          <div className="h-px flex-1 bg-border" />
        </div>
      )}

      {/* ── Zone 2: Review ── */}
      {focusFailed ? (
        <LoadError
          what="your focus history"
          retry={() => useFocus.getState().loadFocusSessions()}
        />
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            <TrendPanel />
            <TagBreakdownPanel />
          </div>

          <div className="mt-4">
            <WeekReviewPanel />
          </div>

          <div className="mt-4">
            <ConsistencyPanel />
          </div>
        </>
      )}
    </>
  );
}

function ConsistencyPanel(): JSX.Element {
  const sessions = useFocus((s) => s.focusSessions);
  const currentYear = new Date().getFullYear();
  const [year, setYear] = useState(currentYear);
  const firstYear = useMemo(() => sessions.reduce((first, session) => {
    const startYear = new Date(session.startTime).getFullYear();
    return startYear < first ? startYear : first;
  }, currentYear - 5), [sessions, currentYear]);

  return (
    <Panel
      title="Consistency"
      className="min-w-0"
      action={
        <div className="flex items-center rounded-xl bg-muted/60 p-1">
          <Button variant="ghost" size="icon" className="size-8 rounded-lg hover:bg-background"
            onClick={() => setYear(year - 1)} disabled={year <= firstYear} aria-label="Previous year">
            <ChevronLeft />
          </Button>
          <span className="w-14 text-center font-mono text-sm font-medium tabular-nums" aria-live="polite">{year}</span>
          <Button variant="ghost" size="icon" className="size-8 rounded-lg hover:bg-background"
            onClick={() => setYear(year + 1)} disabled={year >= currentYear} aria-label="Next year">
            <ChevronRight />
          </Button>
        </div>
      }
    >
      <FocusHeatmap key={year} year={year} />
    </Panel>
  );
}

// ── Panel shell ───────────────────────────────────────────────────────────────

function Panel({
  title,
  subtitle,
  action,
  className,
  children,
}: {
  title: string;
  subtitle?: ReactNode;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}): JSX.Element {
  return (
    <section
      className={cn(
        "flex flex-col rounded-2xl border bg-card p-5 shadow-xs",
        className
      )}
    >
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold tracking-tight">{title}</h3>
          {subtitle && (
            <div className="mt-0.5 text-xs text-muted-foreground">{subtitle}</div>
          )}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Up/down chip used beside a headline number. */
function Delta({
  change,
  label,
}: {
  change: number | null;
  label?: string;
}): JSX.Element | null {
  if (change === null) {
    return label ? <span className="text-xs text-muted-foreground">{label}</span> : null;
  }
  const up = change >= 0;
  return (
    <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
      <span
        className={cn(
          "flex items-center gap-1 rounded-full px-1.5 py-0.5 font-medium",
          up
            ? "bg-emerald-600/12 text-emerald-600"
            : "bg-destructive/12 text-destructive"
        )}
      >
        {up ? (
          <FaArrowTrendUp className="size-2.5" />
        ) : (
          <FaArrowTrendDown className="size-2.5" />
        )}
        {up ? "+" : ""}
        {change}%
      </span>
      {label}
    </span>
  );
}

// ── Today panel: the headline number plus the one action that matters ─────────

function TodayPanel({ failed, reviewOnly }: { failed: boolean; reviewOnly: boolean }): JSX.Element {
  const focusSessions = useFocus((s) => s.focusSessions);
  const loadingFocusSessions = useFocus((s) => s.loadingFocusSessions);
  const { state, start, pause } = usePomoStatus();
  const tag = useTag((s) => s.tag);
  const savedTags = useTag((s) => s.savedTags);
  const router = useRouter();

  const [tagColor, tagWantsWhite] = getTagColor(savedTags, tag ?? "");

  const totals = useMemo(() => {
    const now = new Date();
    const startOfToday = startOfDay(now);

    const today = focusBetween(focusSessions, startOfToday, addDays(now, 1));

    // Today is compared against the recent daily average rather than yesterday:
    // a part-finished day always loses to a full one.
    const lastSevenDays = focusBetween(
      focusSessions,
      subDays(startOfToday, 7),
      startOfToday
    );
    const dailyAverage = lastSevenDays / 7;

    const week = focusBetween(focusSessions, subDays(now, 7), now);
    const previousWeek = focusBetween(
      focusSessions,
      subDays(now, 14),
      subDays(now, 7)
    );

    const month = focusBetween(focusSessions, subDays(now, 30), now);
    const previousMonth = focusBetween(
      focusSessions,
      subDays(now, 60),
      subDays(now, 30)
    );

    return {
      today,
      dailyAverage,
      week,
      weekChange: percentChange(week, previousWeek),
      month,
      monthChange: percentChange(month, previousMonth),
    };
  }, [focusSessions]);

  const isPaused = !state.isRunning && state.hasElapsed;
  const buttonLabel = state.isRunning
    ? "Pause session"
    : isPaused
    ? "Resume session"
    : "Start focusing";

  return (
    <section className="flex flex-col rounded-2xl border bg-card p-5 shadow-xs sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold tracking-tight">Today</h3>
          {failed ? null : loadingFocusSessions ? (
            <Skeleton className="mt-3 h-12 w-40" />
          ) : (
            <p className="mt-2 font-mono text-4xl font-semibold tracking-tight sm:text-5xl">
              {formatTimeNew(
                durationFromSeconds(totals.today),
                "H:M:S",
                "text"
              )}
            </p>
          )}
          {!failed && !loadingFocusSessions && (
            <div className="mt-2.5">
              <Delta
                change={percentChange(totals.today, totals.dailyAverage)}
                label="vs your 7-day average"
              />
            </div>
          )}
        </div>

        {!reviewOnly && (
          <div className="flex flex-col items-stretch gap-2">
            <Button
              size="lg"
              className="h-11 gap-2 rounded-xl px-5"
              onClick={() => (state.isRunning ? pause() : start())}
            >
              {state.isRunning ? (
                <FaPause className="size-3.5" />
              ) : (
                <FaPlay className="size-3.5" />
              )}
              {buttonLabel}
            </Button>
            <button
              onClick={() => router.push("/focus")}
              className="group flex items-center justify-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
            >
              {tag ? (
                <span
                  className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium"
                  style={{
                    backgroundColor: tagColor,
                    color: tagWantsWhite ? "#fff" : "#000",
                  }}
                >
                  #{tag}
                </span>
              ) : (
                "Open the timer"
              )}
              <FaArrowRightLong className="size-2.5" />
            </button>
          </div>
        )}
      </div>

      {/* Supporting totals sit in a well so they read as context, not headlines */}
      {!failed && (
        <>
          <div className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-xl bg-border">
            <SupportStat
              label="Last 7 days"
              value={totals.week}
              change={totals.weekChange}
              loading={loadingFocusSessions}
            />
            <SupportStat
              label="Last 30 days"
              value={totals.month}
              change={totals.monthChange}
              loading={loadingFocusSessions}
            />
          </div>
          <WeeklyGoals className="mt-3" />
        </>
      )}
      {!reviewOnly && <NowCard />}
    </section>
  );
}

function SupportStat({
  label,
  value,
  change,
  loading,
}: {
  label: string;
  value: number;
  change: number | null;
  loading: boolean;
}): JSX.Element {
  return (
    <div className="bg-muted/40 px-4 py-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      {loading ? (
        <Skeleton className="mt-2 h-6 w-20" />
      ) : (
        <>
          <p className="mt-1 font-mono text-xl font-semibold tracking-tight">
            {humanDuration(value)}
          </p>
          <div className="mt-1">
            <Delta change={change} label="vs previous" />
          </div>
        </>
      )}
    </div>
  );
}

// ── Week in review ────────────────────────────────────────────────────────────

const WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
/** "9am", "12pm", "5pm" */
function hourLabel(hour: number): string {
  const h = hour % 24;
  const suffix = h < 12 ? "am" : "pm";
  const twelve = h % 12 === 0 ? 12 : h % 12;
  return `${twelve}${suffix}`;
}

/**
 * Spread a session's minutes over the clock hours it covered, so a session
 * from 9:40 to 11:10 counts toward 9am, 10am and 11am.
 */
function addToHourGrid(grid: number[][], start: Date, end: Date): void {
  let cursor = start;
  while (cursor < end) {
    const nextHour = addHours(startOfHour(cursor), 1);
    const sliceEnd = nextHour < end ? nextHour : end;
    const seconds = Math.trunc((sliceEnd.getTime() - cursor.getTime()) / 1000);
    grid[cursor.getDay()][cursor.getHours()] += seconds / 60;
    cursor = sliceEnd;
  }
}

/**
 * The last seven days at a glance: when you focused and on what, the hours
 * you do your best work, how long sessions run, and how many Pomodoros you
 * finish rather than stop. Sits in the Review zone, under the daily trend.
 */
function WeekReviewPanel(): JSX.Element {
  const focusSessions = useFocus((s) => s.focusSessions);
  const loadingFocusSessions = useFocus((s) => s.loadingFocusSessions);
  const savedTags = useTag((s) => s.savedTags);
  const pomodoroEntries = usePomodoroLog((s) => s.entries);
  const [hoursTag, setHoursTag] = useState("all");
  const [hoursDays, setHoursDays] = useState(28);

  const hours = useMemo(() => {
    const now = Date.now();
    const hoursStart = subDays(startOfDay(now), hoursDays - 1).getTime();
    const hourGrid = Array.from({ length: 7 }, () => new Array<number>(24).fill(0));
    const tags = new Set(savedTags.map((tag) => tag.t.trim()).filter(Boolean));
    // The chosen filter stays listed even when the range holds no sessions for it.
    if (hoursTag.startsWith("tag:")) tags.add(hoursTag.slice(4));
    let hasUntagged = hoursTag === "untagged";

    for (const session of focusSessions) {
      const time = +new Date(session.startTime);
      if (time < hoursStart || time > now) continue;
      const tag = session.tag?.trim();
      if (tag) tags.add(tag);
      else hasUntagged = true;
      if (hoursTag !== "all" && (hoursTag === "untagged" ? !!tag : hoursTag !== `tag:${tag}`)) {
        continue;
      }
      addToHourGrid(hourGrid, new Date(session.startTime), new Date(session.endTime));
    }

    const byHour = new Array<number>(24).fill(0);
    hourGrid.forEach((row) => row.forEach((minutes, hour) => (byHour[hour] += minutes)));
    let bestHour = -1;
    let bestMinutes = 0;
    for (let hour = 0; hour < 24; hour++) {
      const span = byHour[hour] + byHour[(hour + 1) % 24];
      if (span > bestMinutes) {
        bestMinutes = span;
        bestHour = hour;
      }
    }

    return {
      hourGrid,
      bestHour,
      maxCell: Math.max(...hourGrid.flat(), 1),
      tags: [...tags].sort((a, b) => a.localeCompare(b)),
      hasUntagged,
    };
  }, [focusSessions, hoursTag, hoursDays, savedTags]);

  const review = useMemo(() => {
    const now = Date.now();
    const today = startOfDay(now);
    const weekStart = subDays(today, 6);
    const weekStartTime = weekStart.getTime();
    const prevStartTime = subDays(weekStart, 7).getTime();

    const days = Array.from({ length: 7 }, (_, i) => ({
      date: addDays(weekStart, i),
      byTag: new Map<string, number>(),
      total: 0,
    }));
    const tagTotals = new Map<string, number>();
    const previousTagTotals = new Map<string, number>();
    let weekCount = 0;
    let weekSeconds = 0;
    let prevCount = 0;
    let prevSeconds = 0;

    for (const session of focusSessions) {
      const time = +new Date(session.startTime);
      if (time < prevStartTime || time > now) continue;
      const seconds = reduceSessions([session]);

      if (time >= weekStartTime) {
        weekCount += 1;
        weekSeconds += seconds;
        const day = days[differenceInCalendarDays(time, weekStart)];
        if (day) {
          const key = session.tag?.trim() || "Untagged";
          day.byTag.set(key, (day.byTag.get(key) ?? 0) + seconds);
          day.total += seconds;
          tagTotals.set(key, (tagTotals.get(key) ?? 0) + seconds);
        }
      } else {
        prevCount += 1;
        prevSeconds += seconds;
        const key = session.tag?.trim() || "Untagged";
        previousTagTotals.set(key, (previousTagTotals.get(key) ?? 0) + seconds);
      }
    }

    // The five biggest tags keep their colour; the rest share one grey.
    const topTags = [...tagTotals.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([tag]) => tag);
    const colorFor = (tag: string) =>
      tag !== "Untagged" && topTags.includes(tag) ? getTagColor(savedTags, tag)[0] : "var(--muted-foreground)";

    const maxDay = Math.max(...days.map((d) => d.total), 1);

    const avg = weekCount > 0 ? weekSeconds / weekCount : 0;
    const prevAvg = prevCount > 0 ? prevSeconds / prevCount : 0;

    const weekEntries = pomodoroEntries.filter((e) => e.at >= weekStartTime);
    const finished = weekEntries.filter((e) => e.completed).length;

    return {
      days: days.map((d) => ({
        label: isSameDay(d.date, today) ? "Today" : WEEKDAY_LABELS[d.date.getDay()],
        total: d.total,
        height: (d.total / maxDay) * 100,
        segments: [...d.byTag.entries()]
          .sort((a, b) => b[1] - a[1])
          .map(([tag, seconds]) => ({ tag, seconds, color: colorFor(tag) })),
      })),
      changes: significantTagChanges(tagTotals, previousTagTotals),
      legend: topTags.map((tag) => ({ tag, color: colorFor(tag) })),
      avg,
      avgChange: prevAvg > 0 && avg > 0 ? percentChange(avg, prevAvg) : null,
      weekCount,
      countChange: percentChange(weekCount, prevCount),
      pomodoros: { finished, total: weekEntries.length },
    };
  }, [focusSessions, savedTags, pomodoroEntries]);

  const { pomodoros } = review;
  const rate = pomodoros.total > 0 ? Math.round((pomodoros.finished / pomodoros.total) * 100) : null;

  return (
    <Panel title="Week in review" subtitle="Last 7 days vs. prior 7" action={<WeeklyDigestButton />}>
      {loadingFocusSessions ? (
        <Skeleton className="h-[260px] w-full rounded-xl" />
      ) : (
        <div className="flex flex-col gap-5">
          <div className="grid grid-cols-3 gap-2 rounded-xl bg-muted/40 p-3 sm:gap-4 sm:px-4">
            <ReviewStat
              label="Avg. session"
              value={review.avg > 0 ? humanDuration(review.avg) : "—"}
              detail={<Delta change={review.avgChange} />}
            />
            <ReviewStat
              label="Sessions"
              value={String(review.weekCount)}
              detail={<Delta change={review.countChange} />}
            />
            <ReviewStat
              label="Pomodoros"
              value={rate === null ? "0" : `${rate}%`}
              detail={
                <span className="font-mono text-xs tabular-nums text-muted-foreground"
                  aria-label={`${pomodoros.finished} of ${pomodoros.total} Pomodoros finished`}>
                  {pomodoros.total ? `${pomodoros.finished}/${pomodoros.total}` : "started"}
                </span>
              }
            />
          </div>

          {(review.changes.improvement || review.changes.decline) && (
            <div className="grid gap-2 text-xs sm:grid-cols-2" aria-label="Largest tag changes compared with the prior 7 days">
              {review.changes.improvement && <p className="rounded-lg bg-muted/40 p-3"><span className="text-muted-foreground">Largest increase · </span><span className="font-medium">{review.changes.improvement.tag}</span> · +{humanDuration(review.changes.improvement.delta)}</p>}
              {review.changes.decline && <p className="rounded-lg bg-muted/40 p-3"><span className="text-muted-foreground">Largest decrease · </span><span className="font-medium">{review.changes.decline.tag}</span> · −{humanDuration(-review.changes.decline.delta)}</p>}
            </div>
          )}
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Focus by day, stacked by tag */}
            <div className="flex min-w-0 flex-col">
              <p className="mb-2 flex h-8 items-center text-xs font-medium">
                Focus by tag
              </p>
              <div className="flex min-h-32 flex-1 items-end gap-2">
                {review.days.map((day) => (
                  <div key={day.label} className="flex min-w-0 flex-1 flex-col items-center gap-1.5 self-stretch">
                    <div
                      className="flex w-full max-w-9 flex-1 flex-col justify-end"
                      title={`${day.label}: ${day.total > 0 ? humanDuration(day.total) : "no focus"}`}
                    >
                      <div
                        className="flex w-full flex-col-reverse overflow-hidden rounded-md bg-muted motion-safe:transition-[height] motion-safe:duration-500"
                        style={{ height: `${Math.max(day.height, day.total > 0 ? 4 : 2)}%` }}
                      >
                        {day.segments.map((seg) => (
                          <div
                            key={seg.tag}
                            title={`${day.label} · ${seg.tag} · ${humanDuration(seg.seconds)}`}
                            style={{
                              height: `${(seg.seconds / day.total) * 100}%`,
                              backgroundColor: seg.color,
                            }}
                          />
                        ))}
                      </div>
                    </div>
                    <span
                      className={cn(
                        "text-[10px]",
                        day.label === "Today" ? "font-medium text-foreground" : "text-muted-foreground"
                      )}
                    >
                      {day.label}
                    </span>
                  </div>
                ))}
              </div>
              {review.legend.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1">
                  {review.legend.map((item) => (
                    <span key={item.tag} className="flex min-w-0 items-center gap-1.5 text-[11px] text-muted-foreground">
                      <span className="size-2 rounded-full" style={{ backgroundColor: item.color }} />
                      <span className="truncate" title={item.tag}>{item.tag}</span>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Best focus hours */}
            <div className="min-w-0">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-x-3 text-xs font-medium">
                  <p className="flex items-baseline gap-x-2">
                    Best hours
                    <span className="font-mono tabular-nums">
                      {hours.bestHour >= 0 ? `${hourLabel(hours.bestHour)}–${hourLabel(hours.bestHour + 2)}` : "—"}
                    </span>
                  </p>
                  <span className="font-normal text-muted-foreground">
                    <ReviewRange label="Best hours" days={hoursDays} onChange={setHoursDays} />
                  </span>
                </div>
                <Select value={hoursTag} onValueChange={setHoursTag}>
                  <SelectTrigger size="sm" aria-label="Filter best hours by tag" className="max-w-44 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All tags</SelectItem>
                    {hours.tags.map((tag) => (
                      <SelectItem key={tag} value={`tag:${tag}`}>{tag}</SelectItem>
                    ))}
                    {hours.hasUntagged && <SelectItem value="untagged">Untagged</SelectItem>}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-col gap-[3px]">
                {/* Monday first */}
                {[1, 2, 3, 4, 5, 6, 0].map((weekday) => (
                  <div key={weekday} className="flex items-center gap-2">
                    <span className="w-7 shrink-0 text-[10px] text-muted-foreground">
                      {WEEKDAY_LABELS[weekday]}
                    </span>
                    <div className="grid flex-1 grid-cols-[repeat(24,minmax(0,1fr))] gap-[3px]">
                      {hours.hourGrid[weekday].map((minutes, hour) => (
                        <span
                          key={hour}
                          className="aspect-square rounded-[3px]"
                          title={`${WEEKDAY_LABELS[weekday]} ${hourLabel(hour)}: ${Math.round(minutes)}m over ${hoursDays} days`}
                          style={{
                            backgroundColor:
                              minutes > 0
                                ? `color-mix(in oklch, var(--chart-1) ${Math.round(20 + (minutes / hours.maxCell) * 80)}%, transparent)`
                                : "var(--muted)",
                          }}
                        />
                      ))}
                    </div>
                  </div>
                ))}
                <div className="flex gap-2">
                  <span className="w-7 shrink-0" />
                  <div className="grid flex-1 grid-cols-4 text-[10px] text-muted-foreground">
                    <span>12am</span>
                    <span>6am</span>
                    <span>12pm</span>
                    <span>6pm</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <TaskWeeklyReview />
        </div>
      )}
    </Panel>
  );
}

function ReviewStat({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail: ReactNode;
}): JSX.Element {
  return (
    <div className="min-w-0">
      <p className="text-xs text-muted-foreground">{label}</p>
      <div className="mt-1 flex flex-col items-start gap-x-2 gap-y-1 sm:flex-row sm:flex-wrap sm:items-center">
        <span className="font-mono text-base font-semibold tracking-tight tabular-nums sm:text-xl">{value}</span>
        {detail}
      </div>
    </div>
  );
}

// ── Due panel: issues that need attention now ─────────────────────────────────

/** Keeps the subtitle line's height reserved while it has nothing to say. */
const NBSP = "\u00A0";

/**
 * Fixed-footprint body for the Due panel.
 *
 * The panel's height must not depend on how many issues load in: it used to
 * open as a three-row skeleton and then grow to fit the real list, shoving the
 * Review zone down. On wide screens the body is taken out of flow and fills
 * whatever height the Today panel beside it sets (scrolling if the list is
 * longer); on narrow screens it reserves a floor that holds a typical list.
 */
function DueBody({ children }: { children: ReactNode }): JSX.Element {
  return (
    <div className="relative flex min-h-44 flex-1 flex-col lg:min-h-0">
      <div className="flex flex-1 flex-col lg:absolute lg:-inset-1 lg:overflow-y-auto lg:p-1">
        {children}
      </div>
    </div>
  );
}

function DuePanel(): JSX.Element {
  const tasks = useTasks((s) => s.tasks);
  const loading = useTasks((s) => s.loading);
  const projects = useProjects((s) => s.projects);
  const focusSessions = useFocus((s) => s.focusSessions);
  const { startTask, state } = usePomoStatus();
  const router = useRouter();
  const now = new Date();
  const nextWeek = new Date(now); nextWeek.setHours(23, 59, 59, 999); nextWeek.setDate(nextWeek.getDate() + 7);
  const due = tasks.filter((task) => !task.deletedAt && !task.completedAt && task.dueDate && taskDeadline(task)! <= nextWeek && !projects.some((p) => p.id === task.projectId && p.status === "Closed"));
  const groups = [
    { name: "Overdue", tasks: due.filter((t) => isTaskOverdue(t, now)) },
    { name: "Today", tasks: due.filter((t) => !isTaskOverdue(t, now) && matchesTask(t, { date: "today" }, now)) },
    { name: "Next 7 days", tasks: due.filter((t) => !isTaskOverdue(t, now) && !matchesTask(t, { date: "today" }, now)).sort((a,b) => taskDeadline(a)!.getTime() - taskDeadline(b)!.getTime()) },
  ];
  return <Panel title="Due" subtitle={due.length ? `${due.length} tasks need attention` : NBSP} action={<button onClick={() => router.push("/projects")} className="text-xs text-muted-foreground hover:text-foreground">All tasks <FaArrowRightLong className="ml-1 inline size-2.5" /></button>}>
    <DueBody>{loading ? <Skeleton className="h-28 w-full rounded-xl" /> : <><StarredTasks className="mb-3 border-b pb-3" />{due.length === 0 ? <div className="rounded-xl bg-muted/40 p-4"><p className="text-sm font-medium">Nothing due this week</p><p className="mt-1 text-xs text-muted-foreground">Add a task with a deadline in Projects.</p></div> : <div className="space-y-3">{groups.filter((g) => g.tasks.length).map((g) => <div key={g.name}><p className="mb-1 text-xs font-medium text-muted-foreground">{g.name}</p>{g.tasks.map((task) => <TaskRow key={task.id} task={task} project={projects.find((p) => p.id === task.projectId)?.title} actualMinutes={taskMinutes(task, focusSessions)} active={state.isRunning && state.task?.uid === task.uid} onSelect={() => router.push(`/projects?task=${encodeURIComponent(task.uid!)}`)} onFocus={() => startTask({ uid: task.uid!, projectUid: projects.find((p) => p.id === task.projectId)?.uid, title: task.title, tag: task.primaryTag || task.tags[0] || "Focus" })} />)}</div>)}</div>}</>}</DueBody>
  </Panel>;
}

// ── Trend panel ───────────────────────────────────────────────────────────────

/** Whole weeks, so every weekday is counted equally. 91 and 182 are 3 and 6 months. */
const REVIEW_DAYS = [7, 14, 21, 28, 56, 91, 182];

function rangeLabel(days: number) {
  if (days === 7) return "Last 7 days";
  if (days >= 91) return `Last ${Math.round(days / 30.4)} months`;
  return `Last ${days / 7} weeks`;
}

function ReviewRange({ label, days, onChange }: {
  label: string;
  days: number;
  onChange: (days: number) => void;
}) {
  return <RangeSelect label={label} value={days} onChange={onChange} options={REVIEW_DAYS.map((value) => ({ value, label: rangeLabel(value) }))} />;
}

function TrendPanel(): JSX.Element {
  const focusSessions = useFocus((s) => s.focusSessions);
  const loadingFocusSessions = useFocus((s) => s.loadingFocusSessions);
  const [days, setDays] = useState(28);
  const { data, average, best, active } = useMemo(() => {
    const now = Date.now();
    const start = startOfDay(subDays(now, days - 1));
    const startTime = start.getTime();
    // Keyed by local midnight.
    const totals = new Map<number, number>();
    for (const session of focusSessions) {
      const time = +new Date(session.startTime);
      if (time < startTime || time > now) continue;
      const key = new Date(time).setHours(0, 0, 0, 0);
      const seconds = reduceSessions([session]);
      if (seconds > 0) totals.set(key, (totals.get(key) ?? 0) + seconds);
    }
    const data = Array.from({ length: days }, (_, index): TrendDatum => {
      const day = addDays(start, index);
      const seconds = totals.get(startOfDay(day).getTime()) ?? 0;
      return {
        date: format(day, "yyyy-MM-dd"),
        tick: format(day, days === 7 ? "EEE" : "M/d"),
        seconds,
        duration: humanDuration(seconds),
      };
    });
    const total = data.reduce((sum, day) => sum + day.seconds, 0);
    const best = data.reduce((peak, day) => day.seconds >= peak.seconds ? day : peak);
    return { data, average: total / days, best, active: totals.size };
  }, [focusSessions, days]);

  return (
    <Panel
      title="Daily focus"
      action={<ReviewRange label="Daily focus" days={days} onChange={setDays} />}
      className="min-w-0"
    >
      {loadingFocusSessions ? (
        <Skeleton className="min-h-56 flex-1 rounded-xl" />
      ) : (
        <>
          <dl className="mb-4 grid grid-cols-[1fr_1.25fr_1fr] gap-2 text-xs text-muted-foreground">
            <div>
              <dt className="flex items-center gap-1.5">
                Daily average
                <span aria-hidden className="hidden w-5 border-t border-dashed border-current sm:block" />
              </dt>
              <dd className="mt-1 font-mono text-base font-semibold tracking-tight text-foreground tabular-nums sm:text-xl">
                {humanDuration(average)}
              </dd>
            </div>
            <div>
              <dt>Best day</dt>
              <dd className="mt-1 flex flex-wrap items-baseline gap-x-1.5 font-mono tabular-nums">
                <span className="text-base font-semibold tracking-tight text-foreground sm:text-xl">
                  {active ? best.duration : "—"}
                </span>
                {active > 0 && <span>{format(new Date(`${best.date}T00:00:00`), "MMM d, yyyy")}</span>}
              </dd>
            </div>
            <div>
              <dt>Days focused</dt>
              <dd className="mt-1 font-mono tabular-nums">
                <span className="text-base font-semibold tracking-tight text-foreground sm:text-xl">{active}</span>
                <span> / {days}</span>
              </dd>
            </div>
          </dl>
          {active ? (
            <div className="relative min-h-40 flex-1">
              <div className="absolute inset-0">
                <TrendChart data={data} average={average} bestDate={best.date} />
              </div>
            </div>
          ) : (
            <div className="flex min-h-40 flex-1 flex-col justify-center rounded-xl bg-muted/40 p-4">
              <p className="text-sm font-medium">No focus in the {rangeLabel(days).toLowerCase()}</p>
              <p className="mt-1 text-xs text-muted-foreground">Log a session or choose a longer range.</p>
            </div>
          )}
        </>
      )}
    </Panel>
  );
}

// ── Tag breakdown panel ───────────────────────────────────────────────────────

function TagBreakdownPanel(): JSX.Element {
  const focusSessions = useFocus((s) => s.focusSessions);
  const loadingFocusSessions = useFocus((s) => s.loadingFocusSessions);
  const savedTags = useTag((s) => s.savedTags);
  const goalMenu = useTagGoalMenu();

  const [days, setDays] = useState(7);
  const [expanded, setExpanded] = useState(false);
  const [highlight, setHighlight] = useState<string | null>(null);

  const { total, rows } = useMemo(() => {
    const now = Date.now();
    const start = startOfDay(subDays(now, days - 1)).getTime();
    const totals = new Map<string, number>();
    let total = 0;
    for (const session of focusSessions) {
      const time = +new Date(session.startTime);
      if (time < start || time > now) continue;
      const seconds = reduceSessions([session]);
      if (!(seconds > 0)) continue;
      const tag = session.tag?.trim() || "";
      totals.set(tag, (totals.get(tag) ?? 0) + seconds);
      total += seconds;
    }

    const rows = [...totals]
      .sort((a, b) => b[1] - a[1])
      .map(([tag, seconds]) => {
        const percent = (seconds / total) * 100;
        return {
          tag,
          label: tag || "Untagged",
          duration: humanDuration(seconds),
          seconds,
          share: percent < 1 ? "<1%" : `${Math.round(percent)}%`,
          color: tag ? getTagColor(savedTags, tag)[0] : "var(--muted-foreground)",
        };
      });
    return { total, rows };
  }, [focusSessions, savedTags, days]);

  return (
    <Panel
      title="Where the time went"
      subtitle={<ReviewRange label="Tag breakdown" days={days} onChange={(value) => {
        setDays(value);
        setExpanded(false);
        setHighlight(null);
      }} />}
      action={<ManageTagsButton />}
      className="min-w-0"
    >
      {loadingFocusSessions ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-8 w-28" />
          <Skeleton className="h-3 w-full rounded-full" />
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-full" />
        </div>
      ) : rows.length === 0 ? (
        <div className="flex flex-1 flex-col justify-center rounded-xl bg-muted/40 px-4 py-6">
          <p className="text-sm font-medium">No focus in the {rangeLabel(days).toLowerCase()}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Start a session to see how your time splits by tag.
          </p>
        </div>
      ) : (
        <div onContextMenu={(event) => goalMenu.open(event, null)}>
          <p className="flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold tracking-tight tabular-nums">
              {humanDuration(total)}
            </span>
            <span className="text-xs text-muted-foreground">total focus</span>
          </p>
          <div aria-hidden="true" className="mt-2 mb-3 flex h-3 overflow-hidden rounded-full bg-muted">
            {rows.map((row) => (
              <span
                key={row.tag}
                title={`${row.label} · ${row.duration} · ${row.share}`}
                className={cn("transition-opacity", highlight !== null && highlight !== row.tag && "opacity-30")}
                style={{ flex: row.seconds, backgroundColor: row.color }}
              />
            ))}
          </div>
          <ul className="-mx-2 max-h-72 overflow-y-auto overscroll-contain">
            {(expanded ? rows : rows.slice(0, 5)).map((row) => {
              const content = (
                <>
                  <span aria-hidden className="size-2.5 rounded-full" style={{ backgroundColor: row.color }} />
                  <span className="truncate text-left text-sm" title={row.label}>{row.label}</span>
                  <span className="font-mono text-xs tabular-nums">{row.duration}</span>
                  <span className="text-right font-mono text-xs tabular-nums text-muted-foreground">{row.share}</span>
                </>
              );
              const rowClass = "grid w-full grid-cols-[auto_minmax(0,1fr)_auto_3rem] items-center gap-2 rounded-lg px-2 py-2";
              return (
                <li key={row.tag}
                  onPointerEnter={() => setHighlight(row.tag)}
                  onPointerLeave={() => setHighlight(null)}
                  onContextMenu={(event) => goalMenu.open(event, row.tag || null)}
                >
                  {row.tag ? (
                    <button type="button" aria-haspopup="menu" title="Weekly goal actions"
                      className={cn(rowClass, "hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring")}
                      onClick={(event) => goalMenu.open(event, row.tag)}
                      onFocus={() => setHighlight(row.tag)}
                      onBlur={() => setHighlight(null)}
                    >{content}</button>
                  ) : <div className={rowClass}>{content}</div>}
                </li>
              );
            })}
          </ul>
          {rows.length > 5 && (
            <Button type="button" variant="ghost" size="sm" aria-expanded={expanded}
              className="mt-1 h-8 w-full rounded-lg text-xs text-muted-foreground"
              onClick={() => setExpanded(!expanded)}>
              {expanded ? "Show less" : `Show all ${rows.length} tags`}
            </Button>
          )}
        </div>
      )}
      {goalMenu.element}
    </Panel>
  );
}

function ManageTagsButton(): JSX.Element {
  return (
    <ResponsiveDialog
      title="Manage tags"
      description="Set weekly focus goals, add tags or remove saved tags."
      dialogContentClassName="max-h-[90dvh] grid-rows-[auto_minmax(0,1fr)] rounded-2xl shadow-xs sm:max-w-xl"
      dialogBodyClassName="min-w-0 overflow-y-auto overscroll-contain px-1"
      bodyClassName="pt-2"
      trigger={
        <Button
          variant="ghost"
          size="sm"
          className="h-9 shrink-0 gap-1.5 rounded-lg bg-muted/60 px-2 text-xs"
          onPointerEnter={() => void loadManageTagsContent()}
          onFocus={() => void loadManageTagsContent()}
        >
          <Tags aria-hidden className="size-3.5" />
          Manage tags
        </Button>
      }
    >
      <ManageTagsContent />
    </ResponsiveDialog>
  );
}
