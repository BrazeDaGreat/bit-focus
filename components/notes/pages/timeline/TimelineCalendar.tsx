import { eachDayOfInterval, endOfMonth, startOfMonth } from "date-fns";
import { createContext, useContext, type ComponentProps } from "react";
import type { RootProps, WeekProps } from "react-day-picker";
import { Calendar, CalendarDayButton } from "@/components/ui/calendar";
import { todayDay } from "@/lib/note-pages/shared";
import { timelineTime, type TimelineItem } from "@/lib/note-pages/timeline";
import { cn } from "@/lib/utils";
import { timelineDateLabel } from "./dates";

export function timelineDay(value: string) {
  return new Date(timelineTime(value));
}

function dayRange(item: TimelineItem) {
  const start = todayDay(timelineDay(item.start));
  return { start, end: item.end ? todayDay(timelineDay(item.end)) : start };
}

export function timelineIncludesDay(item: TimelineItem, day: string) {
  const { start, end } = dayRange(item);
  return start <= day && day <= end;
}

const eventColors = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"];

export function timelineEventColor(item: TimelineItem) {
  const namedColors = { gray: "var(--muted-foreground)", red: "var(--destructive)", orange: "var(--color-orange-500)",
    yellow: "var(--color-yellow-500)", green: "var(--color-green-500)", blue: "var(--color-sky-500)",
    purple: "var(--color-violet-500)", pink: "var(--color-pink-500)" };
  if (item.color && item.color !== "default") return namedColors[item.color];
  const hash = Array.from(item.id).reduce((sum, character) => (sum * 31 + character.charCodeAt(0)) >>> 0, 0);
  return eventColors[hash % eventColors.length];
}

function TimelineDayButton({ className, ...props }: ComponentProps<typeof CalendarDayButton>) {
  return <CalendarDayButton {...props} className={cn("aspect-auto h-8 min-w-0 sm:h-9", className)} />;
}

function TimelineCalendarRoot({ rootRef, ...props }: RootProps) {
  return <div ref={rootRef} data-slot="calendar" {...props} />;
}

interface TimelineCalendarProps {
  items: TimelineItem[];
  month: Date;
  selectedDay?: string;
  onMonthChange: (month: Date) => void;
  onSelect: (day: string | undefined) => void;
  onOpen: (id: string, trigger: HTMLButtonElement) => void;
}

type ScheduledItem = ReturnType<typeof dayRange> & { item: TimelineItem };
const Schedule = createContext<{ ranges: ScheduledItem[]; firstDay: string; lastDay: string; onOpen: TimelineCalendarProps["onOpen"] } | null>(null);
const accessibleDate = new Intl.DateTimeFormat(undefined, { dateStyle: "full" });

function TimelineWeek({ week, children, ...props }: WeekProps) {
  const schedule = useContext(Schedule);
  if (!schedule) return <tr {...props}>{children}</tr>;

  const days = week.days.map(({ date }) => todayDay(date));
  const weekStart = days[0] < schedule.firstDay ? schedule.firstDay : days[0];
  const weekEnd = days[6] > schedule.lastDay ? schedule.lastDay : days[6];
  const laneEnds: number[] = [];
  const segments = schedule.ranges.flatMap(({ item, start, end }) => {
    if (weekStart > weekEnd || end < weekStart || start > weekEnd) return [];
    const from = days.indexOf(start < weekStart ? weekStart : start);
    const to = days.indexOf(end > weekEnd ? weekEnd : end);
    const nextLane = laneEnds.findIndex((last) => last < from);
    const lane = nextLane === -1 ? laneEnds.length : nextLane;
    laneEnds[lane] = to;
    return [{ item, from, to, lane, continuesBefore: start < weekStart, continuesAfter: end > weekEnd }];
  });

  return (
    <>
      <tr {...props}>{children}</tr>
      {!!segments.length && (
        <tr className="block">
          <td colSpan={7} className="block pb-1">
            <div className="grid grid-cols-7 auto-rows-[1.75rem] gap-y-1">
              {segments.map(({ item, from, to, lane, continuesBefore, continuesAfter }) => {
                const color = timelineEventColor(item);
                const title = item.title.trim() || "Untitled item";
                const dates = item.end ? `${timelineDateLabel(item.start)} – ${timelineDateLabel(item.end)}` : timelineDateLabel(item.start);
                return (
                  <button key={item.id} type="button" aria-haspopup="dialog"
                    aria-label={`${title}, ${dates}${item.done ? ", complete" : ""}`} title={`${title} · ${dates}`}
                    onClick={(event) => schedule.onOpen(item.id, event.currentTarget)}
                    className={cn("mx-px flex min-w-0 items-center gap-1 overflow-hidden border-y px-1 text-left text-xs font-medium text-foreground hover:brightness-110 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:px-2",
                      !continuesBefore && "rounded-l-md border-l-2", !continuesAfter && "rounded-r-md border-r",
                      item.done && "opacity-65")}
                    style={{ gridColumn: `${from + 1} / ${to + 2}`, gridRow: lane + 1,
                      backgroundColor: `color-mix(in oklab, ${color} 24%, var(--card))`,
                      borderColor: `color-mix(in oklab, ${color} 60%, var(--border))` }}>
                    {continuesBefore && <span aria-hidden="true" className="shrink-0">‹</span>}
                    <span className="min-w-0 flex-1 truncate">{title}</span>
                    {continuesAfter && <span aria-hidden="true" className="shrink-0">›</span>}
                  </button>
                );
              })}
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

export function TimelineCalendar({ items, month, selectedDay, onMonthChange, onSelect, onOpen }: TimelineCalendarProps) {
  const first = startOfMonth(month);
  const last = endOfMonth(month);
  const dayCounts = new Map<string, number>();
  const ranges = items.map((item) => ({ ...dayRange(item), item })).sort((a, b) => a.start.localeCompare(b.start));

  for (const date of eachDayOfInterval({ start: first, end: last })) {
    const day = todayDay(date);
    const count = ranges.filter(({ start, end }) => start <= day && day <= end).length;
    if (count) dayCounts.set(day, count);
  }

  return (
    <Schedule.Provider value={{ ranges, firstDay: todayDay(first), lastDay: todayDay(last), onOpen }}>
      <Calendar
        aria-label="Timeline calendar"
        mode="single"
        month={month}
        onMonthChange={onMonthChange}
        selected={selectedDay ? timelineDay(selectedDay) : undefined}
        onSelect={(date) => onSelect(date ? todayDay(date) : undefined)}
        showOutsideDays={false}
        components={{ Root: TimelineCalendarRoot, DayButton: TimelineDayButton, Week: TimelineWeek }}
        labels={{
          labelDayButton: (date, { today, selected }) => {
            const count = dayCounts.get(todayDay(date));
            return [
              accessibleDate.format(date),
              today ? "Today" : undefined,
              selected ? "Selected" : undefined,
              count ? `${count} ${count === 1 ? "item" : "items"}` : undefined,
            ].filter(Boolean).join(", ");
          },
        }}
        className="w-full rounded-xl border bg-card p-2 sm:p-4"
        classNames={{
          month: "flex w-full flex-col gap-2",
          day: "group/day relative min-w-0 flex-1 rounded-md p-0",
          week: "mt-1 flex w-full border-t border-border/70 pt-1",
        }}
      />
    </Schedule.Provider>
  );
}
