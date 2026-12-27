"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import Link from "next/link";
import { CalendarDays, ChevronRight, Flame } from "lucide-react";
import { useConfig } from "@/hooks/useConfig";
import { useFocus } from "@/hooks/useFocus";
import { focusYear } from "@/lib/focus-year";
import { cn, durationFromSeconds, formatTimeNew, humanDuration } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import LoadError from "@/components/LoadError";

const COLORS = [
  "var(--muted)",
  ...[22, 40, 58, 76, 88].map((percent) =>
    `color-mix(in srgb, var(--chart-1) ${percent}%, var(--muted))`),
  "var(--chart-1)",
];
const THRESHOLDS = [0.075, 0.15, 0.3, 0.6, 0.9, Infinity];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function dayColor(seconds: number, peak: number) {
  if (!seconds) return COLORS[0];
  const share = seconds / peak;
  const level = THRESHOLDS.findIndex((limit) => share < limit);
  return COLORS[level + 1];
}

function exactTime(seconds: number) {
  return formatTimeNew(durationFromSeconds(seconds), "H:M:S", "text");
}

export default function FocusHeatmap({ year }: { year: number }) {
  const focusSessions = useFocus((s) => s.focusSessions);
  const loadingFocusSessions = useFocus((s) => s.loadingFocusSessions);
  const loadError = useFocus((s) => s.loadError);
  const calendarEnabled = useConfig((s) => s.featureToggles.calendar);
  const { days, total, active, best, streak } = useMemo(
    () => focusYear(focusSessions, year),
    [focusSessions, year],
  );
  const current = days.findIndex((day) => day.today);
  const initial = current >= 0 ? current : Math.max(0, days.findLastIndex((day) => day.count > 0));
  const [selection, setSelection] = useState<number | null>(null);
  const selectedIndex = selection ?? initial;
  const selected = days[selectedIndex];
  const scroller = useRef<HTMLDivElement>(null);
  const weeks = days[days.length - 1].week + 1;

  useEffect(() => {
    void useFocus.getState().ensureLoaded();
  }, []);

  // Show the relevant part of the year on phones without scrolling the page.
  useEffect(() => {
    const viewport = scroller.current;
    if (!viewport) return;
    const cell = viewport.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (cell) viewport.scrollLeft = cell.offsetLeft - (viewport.clientWidth - cell.offsetWidth) / 2;
  }, [loadingFocusSessions, initial]);

  function navigate(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const targets: Record<string, number> = {
      ArrowUp: index - 1, ArrowDown: index + 1,
      ArrowLeft: index - 7, ArrowRight: index + 7,
      Home: 0, End: days.length - 1,
    };
    const next = targets[event.key];
    if (next === undefined) return;
    event.preventDefault();
    if (!days[next]) return;
    scroller.current?.querySelector<HTMLButtonElement>(`[data-day="${days[next].key}"]`)?.focus();
  }

  if (loadingFocusSessions) return <Skeleton className="h-64 w-full rounded-xl" />;
  if (loadError && focusSessions.length === 0) {
    return <LoadError what="your focus history" retry={useFocus.getState().loadFocusSessions} />;
  }

  return (
    <div className="min-w-0 space-y-5">
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-xs text-muted-foreground sm:grid-cols-4">
        <div>
          <dt>Total focus</dt>
          <dd className="mt-1 font-mono text-lg font-semibold tracking-tight text-foreground tabular-nums sm:text-xl"
            title={exactTime(total)}>{humanDuration(total)}</dd>
        </div>
        <div>
          <dt>Active days</dt>
          <dd className="mt-1 font-mono tabular-nums">
            <span className="text-lg font-semibold tracking-tight text-foreground sm:text-xl">{active}</span>
            <span> / {current >= 0 ? current + 1 : days.length}</span>
          </dd>
        </div>
        <div>
          <dt>Best day</dt>
          <dd className="mt-1 flex flex-wrap items-baseline gap-x-2 font-mono tabular-nums">
            <span className="text-lg font-semibold tracking-tight text-foreground sm:text-xl" title={exactTime(best.seconds)}>
              {active ? humanDuration(best.seconds) : "—"}
            </span>
            {!!active && <span>{best.label}</span>}
          </dd>
        </div>
        <div>
          <dt>{current >= 0 ? "Current streak" : "Longest streak"}</dt>
          <dd className="mt-1 flex items-center gap-1.5 text-foreground">
            {streak > 0 && <Flame aria-hidden className="size-4 text-primary" />}
            <span className="font-mono text-lg font-semibold tracking-tight tabular-nums sm:text-xl">{streak}</span>
            <span className="text-xs text-muted-foreground">{streak === 1 ? "day" : "days"}</span>
          </dd>
        </div>
      </dl>

      <div className="flex gap-2">
        <div aria-hidden className="mt-6 mb-1 grid shrink-0 grid-rows-7 gap-[3px] text-[10px] text-muted-foreground">
          {WEEKDAYS.map((name, i) => (
            <span key={name} className="flex items-center justify-end leading-none">{i % 2 ? name : ""}</span>
          ))}
        </div>
        <div ref={scroller} className="min-w-0 flex-1 overflow-x-auto overscroll-x-contain">
          <div className="relative grid min-w-[79.5rem] gap-[3px] px-1 pb-1 sm:min-w-[43rem]"
            role="group" aria-label={`Daily focus in ${year}. Use the arrow keys to explore days.`}
            style={{ gridTemplateColumns: `repeat(${weeks}, minmax(0, 1fr))` }}>
            <div aria-hidden className="col-span-full grid h-[21px] grid-cols-subgrid text-[11px] font-medium text-muted-foreground">
              {days.map((day, index) => day.month && (
                <span key={day.key} style={{ gridColumnStart: day.week + (index > 0 && day.weekday > 3 ? 2 : 1) }}>
                  {day.month}
                </span>
              ))}
            </div>
            {days.map((day, index) => {
              const label = `${WEEKDAYS[day.weekday]}, ${day.label}, ${year} · ${day.count ? exactTime(day.seconds) : "No focus"} · ${day.count} ${day.count === 1 ? "session" : "sessions"}`;
              return (
                <button
                  key={day.key}
                  data-day={day.key}
                  type="button"
                  aria-label={label}
                  title={label}
                  aria-current={day.today ? "date" : undefined}
                  aria-pressed={selectedIndex === index}
                  tabIndex={selectedIndex === index ? 0 : -1}
                  onClick={() => setSelection(index)}
                  onFocus={() => setSelection(index)}
                  onKeyDown={(event) => navigate(event, index)}
                  className={cn(
                    "aspect-square w-full cursor-pointer rounded-[3px] outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    day.future && "opacity-40",
                    selectedIndex === index
                      ? "z-10 opacity-100 ring-2 ring-foreground ring-offset-1 ring-offset-card"
                      : "hover:ring-1 hover:ring-foreground/60",
                    day.today && selectedIndex !== index && "ring-1 ring-inset ring-foreground/60",
                  )}
                  style={{
                    gridColumn: day.week + 1,
                    gridRow: day.weekday + 2,
                    backgroundColor: dayColor(day.seconds, best.seconds),
                  }}
                />
              );
            })}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
          <div aria-live="polite" className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-medium">{WEEKDAYS[selected.weekday]}, {selected.label}</span>
            <span className="font-mono tabular-nums">{exactTime(selected.seconds)}</span>
            <span className="text-muted-foreground">{selected.count} {selected.count === 1 ? "session" : "sessions"}</span>
          </div>
          {calendarEnabled && (
            <Link href={`/calendar?view=day&date=${selected.key}`} prefetch={false}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-muted/60 px-2 font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
              <CalendarDays aria-hidden className="size-3.5" />
              Open in Calendar
              <ChevronRight aria-hidden className="size-3.5" />
            </Link>
          )}
        </div>
        <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
          <span>Less</span>
          <div className="flex gap-[3px]" aria-hidden>
            {COLORS.map((color) => <span key={color} className="size-3 rounded-[3px]" style={{ backgroundColor: color }} />)}
          </div>
          <span>More</span>
        </div>
      </div>
      {!active && <p className="text-xs text-muted-foreground">No focus recorded in {year}. Log a session or choose another year.</p>}
    </div>
  );
}
