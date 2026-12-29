"use client";

import {
  useMemo,
  useContext,
  cloneElement,
  createContext,
  type HTMLAttributes,
  type ReactElement,
  type ReactNode,
  type CSSProperties,
} from "react";
import { createPortal } from "react-dom";
import {
  Calendar,
  dateFnsLocalizer,
  type CalendarProps,
  type EventProps,
  type EventWrapperProps,
  type SlotInfo,
} from "react-big-calendar";
import withDragAndDrop, {
  type DragFromOutsideItemArgs,
  type EventInteractionArgs,
} from "react-big-calendar/lib/addons/dragAndDrop";
import {
  format,
  getDay,
  isSameDay,
  parse,
  startOfDay,
  startOfWeek,
  endOfDay,
} from "date-fns";
import { enUS } from "date-fns/locale/en-US";
import { Repeat2, TriangleAlert } from "lucide-react";
import type { TimeBlock } from "@/lib/db";
import { cn } from "@/lib/utils";
import { formatBlockInterval, formatTimeRange, minutesBetween, overlappingTimeblocks, pomodoroHint } from "@/lib/timeblocks";
import {
  softTag,
  createTimeblocksLayout,
  durationLabel,
  ZOOM,
  type CalendarEvent,
  type CalendarDisplay,
  type ContextTarget,
  type CalendarView,
  type ZoomLevel,
} from "./calendar-shared";
import { CalendarGridSkeleton } from "./calendar-skeleton";
import "react-big-calendar/lib/css/react-big-calendar.css";
import "react-big-calendar/lib/addons/dragAndDrop/styles.css";

const localizer = dateFnsLocalizer({
  format,
  parse,
  startOfWeek: (date: Date) => startOfWeek(date, { weekStartsOn: 1 }),
  getDay,
  locales: { "en-US": enUS },
});
const DnDCalendar = withDragAndDrop<CalendarEvent>(Calendar<CalendarEvent>);
const CalendarBlocksContext = createContext<TimeBlock[]>([]);

type CalendarEventFrameProps = EventWrapperProps<CalendarEvent & { __isPreview?: boolean }> & {
  children?: ReactNode;
  className?: string;
  onContextTarget: (target: ContextTarget) => void;
};

function CalendarEventFrame({ event, children, className, onContextTarget }: CalendarEventFrameProps) {
  const blocks = useContext(CalendarBlocksContext);
  // Read the library's rendered candidate, which is already snapped to the drop slot.
  const preview = !!event.occurrence && (event.__isPreview || className === "rbc-addons-dnd-drag-preview");
  const overlaps = preview ? overlappingTimeblocks(blocks, event.start, event.end, event.occurrence?.key).length : 0;
  const seconds = preview ? Math.round((+event.end - +event.start) / 1000) : 0;
  const duration = [seconds >= 60 && durationLabel(Math.floor(seconds / 60)), seconds % 60 > 0 && `${seconds % 60}s`].filter(Boolean).join(" ") || "0m";

  return (
    <div
      style={{ display: "contents" }}
      data-drag-overlap={overlaps > 0 || undefined}
      ref={(node) => {
        if (event.kind !== "pending" && !preview) return;
        const element = node?.querySelector<HTMLElement>(".rbc-event");
        if (element) {
          element.tabIndex = -1;
          element.setAttribute("role", "presentation");
        }
      }}
      onContextMenu={() => {
        if (event.kind !== "pending" && !preview) onContextTarget({ kind: event.kind, event });
      }}
    >
      {children}
      {preview && createPortal(
        <div role="status" aria-label="Proposed block timing" className="pointer-events-none fixed bottom-6 left-1/2 z-40 w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-xl border bg-popover px-3 py-2 text-popover-foreground shadow-md">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 font-mono text-xs tabular-nums sm:text-sm">
            {isSameDay(event.start, event.end) && <span className="text-muted-foreground">{format(event.start, "EEE, MMM d")}</span>}
            <span className="font-semibold">{formatBlockInterval(event.start, event.end)}</span>
            <span className="text-muted-foreground">{duration}</span>
          </div>
          {overlaps > 0 && <p className="mt-1 flex items-center gap-1.5 text-xs text-amber-700 dark:text-amber-400">
            <TriangleAlert aria-hidden="true" className="size-3.5" />
            Overlaps {overlaps} {overlaps === 1 ? "block" : "blocks"}
          </p>}
        </div>,
        document.body,
      )}
    </div>
  );
}

function DayHeader({
  date,
  onContextTarget,
}: {
  date: Date;
  onContextTarget: (target: ContextTarget) => void;
}) {
  return (
    <span
      className="flex flex-col items-center gap-0.5 py-2"
      onContextMenu={() =>
        onContextTarget({ kind: "slot", day: startOfDay(date), time: null })
      }
    >
      <span className="text-[13px] font-medium text-muted-foreground">
        {format(date, "EEE")}
      </span>
      <span
        className={cn(
          "grid size-10 place-items-center rounded-xl text-2xl tabular-nums",
          isSameDay(date, new Date()) &&
            "bg-primary/12 font-semibold text-primary",
        )}
      >
        {format(date, "d")}
      </span>
    </span>
  );
}

function CalendarEventContent({
  event,
  settings,
}: EventProps<CalendarEvent> & {
  settings: { focusDuration: number; breakDuration: number };
}) {
  if (event.kind === "pending")
    return (
      <div className="h-full truncate tabular-nums">
        {formatTimeRange(event.start, event.end)}
      </div>
    );
  if (event.kind === "deadline")
    return <div className="truncate">{event.title}</div>;
  const hint =
    event.kind === "block" &&
    pomodoroHint(minutesBetween(event.start, event.end), settings);
  return (
    <div
      className="calendar-entry h-full overflow-clip"
      aria-label={
        event.kind === "session" ? `Focus session: ${event.title}` : undefined
      }
      data-occurrence-key={event.occurrence?.key}
    >
      <div className="calendar-heading flex items-start gap-1">
        <span className="calendar-title min-w-0 flex-1 font-medium">
          {event.title}
        </span>
        {event.overlapping && +event.start === +event.occurrence!.start && +event.end === +event.occurrence!.end && (
          <TriangleAlert aria-label="Overlapping time block" className="mt-0.5 size-[0.95em] shrink-0 text-amber-700 dark:text-amber-400" />
        )}
        {event.occurrence?.recurring && (
          <Repeat2
            aria-label="Repeating block"
            className="mt-0.5 size-[0.95em] shrink-0 opacity-80"
          />
        )}
      </div>
      <p className="calendar-range tabular-nums">
        <span className="calendar-time">{format(event.start, "h:mm a")}</span>
        <span className="calendar-separator"> – </span>
        <span className="calendar-end">{format(event.end, "h:mm a")}</span>
      </p>
      {hint && (
        <p className="calendar-hint truncate tabular-nums">{hint.label}</p>
      )}
    </div>
  );
}

interface GridProps {
  display: CalendarDisplay;
  onContextTarget: (target: ContextTarget) => void;
  events: CalendarEvent[];
  timeblocks: TimeBlock[];
  date: Date;
  view: CalendarView;
  zoom: ZoomLevel;
  settings: { focusDuration: number; breakDuration: number };
  loading: boolean;
  highlight: string | null;
  scrollTo: Date;
  draggedEvent: CalendarEvent | null;
  onDate: (date: Date) => void;
  onView: (view: CalendarView) => void;
  onSelect: (
    event: CalendarEvent,
    eventDetails: React.SyntheticEvent<HTMLElement>,
  ) => void;
  onSlot: (slot: SlotInfo) => void;
  onMove: (args: EventInteractionArgs<CalendarEvent>, action: "move" | "resize") => void;
  onOutsideDrop: (args: DragFromOutsideItemArgs) => void;
}

export function CalendarGrid({
  display,
  onContextTarget,
  events,
  timeblocks,
  date,
  view,
  zoom,
  settings,
  loading,
  highlight,
  scrollTo,
  draggedEvent,
  onDate,
  onView,
  onSelect,
  onSlot,
  onMove,
  onOutsideDrop,
}: GridProps) {
  const layout = useMemo(() => createTimeblocksLayout(display), [display]);
  const components = useMemo<CalendarProps<CalendarEvent>["components"]>(() => {
    const header = ({ date: day }: { date: Date }) => (
      <DayHeader date={day} onContextTarget={onContextTarget} />
    );
    return {
      event: (props) => <CalendarEventContent {...props} settings={settings} />,
      eventWrapper: (props) => <CalendarEventFrame {...props} onContextTarget={onContextTarget} />,
      // Clone the slot itself: extra wrappers break RBC's flex sizing and DnD geometry.
      timeSlotWrapper: ({
        value,
        children,
      }: {
        value?: Date;
        children?: ReactElement<HTMLAttributes<HTMLElement>>;
      }) =>
        children
          ? cloneElement(children, {
              onContextMenu: (event) => {
                children.props.onContextMenu?.(event);
                if (value)
                  onContextTarget({
                    kind: "slot",
                    day: startOfDay(value),
                    time: value,
                  });
              },
            })
          : null,
      dateCellWrapper: ({ value, children }) =>
        cloneElement(children as ReactElement<HTMLAttributes<HTMLElement>>, {
          onContextMenu: () =>
            onContextTarget({
              kind: "slot",
              day: startOfDay(value),
              time: null,
            }),
        }),
      week: { header },
      day: { header },
      month: {
        header: ({ date: day }) => (
          <span className="block py-3 text-xs text-muted-foreground">
            {format(day, "EEE")}
          </span>
        ),
      },
    };
  }, [settings, onContextTarget]);
  return (
    <main
      aria-label="Calendar"
      data-zoom={zoom}
      data-view={view}
      className="gcal min-h-0 min-w-0 flex-1 overflow-auto px-2 pb-3 md:pr-4"
      style={{ "--row-h": `${ZOOM[zoom]}px` } as CSSProperties}
      onContextMenu={(event) => {
        const target = event.target as HTMLElement;
        if (target.closest(".rbc-event")) return;
        // Empty row-content can sit above the all-day background cells.
        const row = target.closest(".rbc-allday-cell");
        if (!row) return;
        const cells = row.querySelectorAll<HTMLElement>(".rbc-day-bg");
        const index = Array.from(cells).findIndex((cell) => {
          const bounds = cell.getBoundingClientRect();
          return event.clientX >= bounds.left && event.clientX < bounds.right;
        });
        if (index >= 0) {
          const day =
            view === "day"
              ? startOfDay(date)
              : startOfWeek(date, { weekStartsOn: 1 });
          day.setDate(day.getDate() + index);
          onContextTarget({ kind: "slot", day, time: null });
        }
      }}
    >
      {loading ? (
        <CalendarGridSkeleton />
      ) : (
        <CalendarBlocksContext.Provider value={timeblocks}><DnDCalendar
          localizer={localizer}
          events={events}
          date={date}
          view={view}
          views={["day", "week", "month"]}
          onNavigate={onDate}
          onView={(value) => onView(value as CalendarView)}
          toolbar={false}
          startAccessor="start"
          endAccessor="end"
          allDayAccessor="allDay"
          onSelectEvent={(event, details) => {
            if (event.kind !== "pending") onSelect(event, details);
          }}
          onKeyPressEvent={(event, details) => {
            const key = (details.nativeEvent as KeyboardEvent).key;
            if (event.kind !== "pending" && (key === "Enter" || key === " ")) {
              details.preventDefault();
              onSelect(event, details);
            }
          }}
          onSelectSlot={onSlot}
          selectable={view === "month" ? false : "ignoreEvents"}
          onEventDrop={(args) => onMove(args, "move")}
          onEventResize={(args) => onMove(args, "resize")}
          draggableAccessor={(event) => event.kind === "block"}
          resizableAccessor={(event) => event.kind === "block"}
          resizable
          dragFromOutsideItem={draggedEvent ? () => draggedEvent : undefined}
          onDropFromOutside={draggedEvent ? onOutsideDrop : undefined}
          onDragOver={(event) => {
            if (draggedEvent && view !== "month") event.preventDefault();
          }}
          dayLayoutAlgorithm={layout}
          allDayMaxRows={2}
          messages={{ showMore: (count) => `+${count} more` }}
          showMultiDayTimes
          popup
          step={15}
          timeslots={4}
          scrollToTime={scrollTo}
          min={startOfDay(date)}
          max={endOfDay(date)}
          components={components}
          formats={{
            timeGutterFormat: (day) => format(day, "h a"),
            eventTimeRangeFormat: () => "",
          }}
          tooltipAccessor={(event) =>
            `${event.kind === "block" ? "Planned" : event.kind === "session" ? "Focus session" : "Task deadline"} · ${event.title}\n${format(event.start, "EEE")} ${formatTimeRange(event.start, event.end)}${event.overlapping ? "\nOverlaps another planned block" : ""}`
          }
          eventPropGetter={(event) => ({
            className: cn(
              `calendar-${event.kind}`,
              event.kind === "session" &&
                `calendar-session-${display.sessions}`,
              event.kind === "block" && `calendar-block-${display.blocks}`,
              event.overlapping && "calendar-block-overlapping",
              highlight &&
                event.occurrence?.key === highlight &&
                "calendar-highlight",
            ),
            style:
              event.kind === "pending"
                ? {
                    background:
                      "color-mix(in srgb, var(--primary) 12%, transparent)",
                    color: "var(--primary)",
                    border: "1px dashed var(--primary)",
                    pointerEvents: "none",
                    zIndex: 5,
                  }
                : event.kind === "block"
                  ? {
                      background:
                        display.blocks === "seeThrough"
                          ? softTag(event.color)
                          : `color-mix(in srgb, ${event.color} 24%, var(--card))`,
                      color: "var(--foreground)",
                      ...(display.blocks === "seeThrough"
                        ? { border: `1px solid ${event.color}` }
                        : { borderInlineStart: `3px solid ${event.color}` }),
                    }
                  : event.kind === "session"
                    ? {
                        background: event.color,
                        color: event.whiteText ? "#ffffff" : "#000000",
                      }
                    : {
                        background: "var(--muted)",
                        color: "var(--muted-foreground)",
                      },
          })}
        /></CalendarBlocksContext.Provider>
      )}
      <style jsx global>{`
        .gcal .rbc-calendar {
          min-height: 450px;
          height: 100%;
          font-family: inherit;
          background: transparent;
        }
        .gcal .rbc-time-view,
        .gcal .rbc-month-view {
          border: 0;
          border-radius: 16px;
          overflow: hidden;
          background: var(--card);
        }
        .gcal .rbc-time-header,
        .gcal .rbc-time-header-content,
        .gcal .rbc-time-header.rbc-overflowing {
          border: 0;
        }
        .gcal .rbc-header {
          border-bottom: 0;
          border-left: 0;
          padding: 0;
          font-weight: 400;
        }
        .gcal .rbc-time-header-content > .rbc-time-header-cell {
          display: flex;
          flex: 0 0 auto;
          height: auto;
          min-height: max-content;
        }
        .gcal .rbc-time-header-cell .rbc-header {
          overflow: visible;
          height: auto;
          line-height: normal;
        }
        .gcal .rbc-time-header-cell .rbc-header > .rbc-button-link {
          display: block;
          width: 100%;
          height: auto;
          line-height: normal;
        }
        .gcal .rbc-allday-cell {
          flex: 0 0 auto;
          height: auto;
          min-height: 25px;
          padding: 3px 0 5px;
          box-sizing: border-box;
        }
        .gcal .rbc-time-header .rbc-row-content {
          min-height: 25px;
        }
        .gcal .rbc-time-content {
          border-top: 1px solid
            color-mix(in srgb, var(--border) 65%, transparent);
          overflow-y: auto;
          scrollbar-width: thin;
        }
        .gcal .rbc-time-content > * + * > *,
        .gcal .rbc-day-bg + .rbc-day-bg {
          border-left: 1px solid
            color-mix(in srgb, var(--border) 45%, transparent);
        }
        .gcal .rbc-timeslot-group {
          min-height: var(--row-h);
          border-bottom: 1px solid
            color-mix(in srgb, var(--border) 55%, transparent);
        }
        .gcal .rbc-day-slot .rbc-time-slot {
          border-top: 0;
        }
        .gcal .rbc-day-slot .rbc-time-slot:nth-child(3) {
          border-top: 1px solid
            color-mix(in srgb, var(--border) 18%, transparent);
        }
        .gcal .rbc-time-gutter {
          font-size: 13px;
          font-weight: 500;
          font-variant-numeric: tabular-nums;
          color: var(--muted-foreground);
        }
        .gcal .rbc-time-gutter .rbc-timeslot-group {
          border-bottom: 0;
          text-align: right;
        }
        .gcal .rbc-time-gutter .rbc-label {
          display: inline-block;
          padding: 0 10px;
          transform: translateY(-0.5em);
        }
        .gcal .rbc-time-gutter .rbc-timeslot-group:first-child .rbc-label {
          visibility: hidden;
        }
        .gcal .rbc-today {
          background: color-mix(in srgb, var(--primary) 3%, transparent);
        }
        .gcal .rbc-current-time-indicator {
          background: var(--primary);
          height: 2px;
          z-index: 4;
        }
        .gcal .rbc-current-time-indicator::before {
          content: "";
          position: absolute;
          left: -3px;
          top: -2px;
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: var(--primary);
        }
        .gcal .rbc-day-slot .rbc-events-container {
          margin-right: 4px;
          pointer-events: none;
        }
        .gcal .rbc-event {
          pointer-events: auto;
          border: 0;
          border-radius: 8px;
          padding: 4px 6px;
          font-size: 14px;
          line-height: 1.3;
          box-shadow: none;
        }
        .gcal .rbc-day-slot .rbc-event {
          border: 0;
          padding: 0;
          min-height: 16px;
        }
        .gcal[data-zoom="compact"] .rbc-event {
          font-size: 13px;
        }
        .gcal[data-zoom="expanded"] .rbc-event {
          font-size: 16px;
        }
        /* Wrap whole lines out of view when the title leaves too little room. */
        .gcal .calendar-entry {
          container-type: size;
          display: flex;
          flex-flow: column wrap;
          align-content: flex-start;
          line-height: 1.2;
        }
        .gcal .calendar-heading,
        .gcal .calendar-range,
        .gcal .calendar-hint {
          flex: none;
          width: 100%;
          padding-inline: 0.45em;
        }
        .gcal .calendar-heading {
          padding-top: 0.25em;
        }
        .gcal .calendar-title {
          display: -webkit-box;
          -webkit-box-orient: vertical;
          -webkit-line-clamp: 1;
          overflow: hidden;
          overflow-wrap: anywhere;
        }
        .gcal .calendar-range {
          font-size: 0.93em;
          white-space: nowrap;
        }
        .gcal .calendar-hint {
          font-size: 0.86em;
          opacity: 0.85;
        }
        @container (height < 1.8em) {
          .gcal .calendar-heading {
            padding-top: 0;
            height: 100%;
            align-items: center;
          }
        }
        @container (2.1em <= height < 2.6em) {
          .gcal .calendar-heading {
            padding-top: 0;
            line-height: 1.05;
          }
          .gcal .calendar-range {
            line-height: 1.05;
          }
        }
        /* In narrow columns let each time use a whole line if it fits. */
        @container (width < 10.5em) {
          .gcal .calendar-range {
            display: contents;
          }
          .gcal .calendar-separator {
            display: none;
          }
          .gcal .calendar-time,
          .gcal .calendar-end {
            flex: none;
            width: 100%;
            padding-inline: 0.45em;
            overflow: hidden;
            text-overflow: ellipsis;
          }
        }
        @container (width < 4.75em) {
          .gcal .calendar-hint {
            display: none;
          }
        }
        @container (height >= 3.9em) {
          .gcal .calendar-title {
            -webkit-line-clamp: 2;
          }
        }
        @container (height >= 5.1em) {
          .gcal .calendar-title {
            -webkit-line-clamp: 3;
          }
        }
        @container (width < 2em) {
          .gcal .calendar-session-pills .calendar-heading {
            height: 100%;
            padding: 3px 0;
            justify-content: center;
          }
          .gcal .calendar-session-pills .calendar-title {
            display: block;
            flex: none;
            writing-mode: vertical-rl;
            max-height: 100%;
            white-space: nowrap;
            text-overflow: ellipsis;
          }
          .gcal .calendar-session-pills p {
            display: none;
          }
        }
        @container (width < 2em) and (height < 3em) {
          .gcal .calendar-session-pills .calendar-title {
            display: none;
          }
        }
        .gcal .rbc-day-slot .calendar-block-solid {
          border-inline-start-width: 3px;
          border-inline-start-style: solid;
        }
        .gcal .rbc-day-slot .calendar-block-seeThrough {
          border-width: 1px;
          border-style: solid;
        }
        .gcal .rbc-day-slot .calendar-pending {
          padding: 2px 6px;
          border: 1px dashed var(--primary);
          pointer-events: none;
          cursor: default;
        }
        .gcal .rbc-event-content {
          height: 100%;
          min-height: 0;
        }
        .gcal .rbc-event-label {
          display: none;
        }
        .gcal .calendar-deadline {
          padding: 2px 6px;
          overflow: hidden;
          font-weight: 400;
        }
        .gcal .rbc-allday-cell .rbc-row-segment {
          min-width: 0;
          padding: 0 3px 2px;
        }
        .gcal .rbc-event:focus-visible,
        .gcal .rbc-selected,
        .gcal .calendar-highlight {
          outline: 2px solid var(--ring);
          outline-offset: 1px;
        }
        .gcal .rbc-slot-selection {
          background: color-mix(in srgb, var(--primary) 14%, transparent);
          color: var(--foreground);
          border-radius: 8px;
          font-family: var(--font-geist-mono), monospace;
          font-size: 13px;
        }
        .gcal .rbc-month-row {
          border-top: 1px solid
            color-mix(in srgb, var(--border) 55%, transparent);
        }
        .gcal .rbc-month-row:first-child {
          border-top: 0;
        }
        .gcal .rbc-date-cell {
          padding: 7px;
          font-family: var(--font-geist-mono), monospace;
          font-size: 12px;
          font-variant-numeric: tabular-nums;
        }
        .gcal .rbc-date-cell.rbc-now .rbc-button-link {
          border-radius: 8px;
          background: color-mix(in srgb, var(--primary) 12%, transparent);
          color: var(--primary);
          padding: 3px 6px;
        }
        .gcal .rbc-off-range-bg {
          background: color-mix(in srgb, var(--muted) 30%, transparent);
        }
        .gcal .rbc-off-range {
          color: var(--muted-foreground);
        }
        .gcal .rbc-show-more {
          background: transparent;
          color: var(--muted-foreground);
          font-size: 11px;
          font-weight: 400;
        }
        .gcal .rbc-overlay {
          z-index: 20;
          max-width: min(90vw, 420px);
          background: var(--popover);
          color: var(--popover-foreground);
          border: 1px solid var(--border);
          border-radius: 16px;
          padding: 12px;
          box-shadow: 0 1px 2px
            color-mix(in srgb, var(--foreground) 6%, transparent);
        }
        .gcal .rbc-overlay-header {
          border: 0;
          padding: 0 0 8px;
          font-size: 12px;
        }
        .gcal .rbc-month-view .calendar-session {
          padding: 3px 6px;
        }
        .gcal .rbc-addons-dnd-drag-preview {
          opacity: 0.6;
          pointer-events: none;
        }
        .gcal .calendar-block-overlapping:not(.rbc-addons-dnd-drag-preview),
        .gcal [data-drag-overlap] .rbc-addons-dnd-drag-preview {
          box-shadow: inset 0 0 0 1px #d97706;
        }
        .gcal .rbc-addons-dnd .rbc-addons-dnd-resize-ns-icon {
          border-color: currentColor;
          opacity: 0.4;
        }
        .gcal .rbc-button-link:focus-visible {
          outline: 2px solid var(--ring);
          border-radius: 8px;
        }
        .gcal[data-view="week"] .rbc-time-view {
          min-width: 800px;
        }
        /* Tablets fit all seven days rather than scrolling sideways. */
        @media (min-width: 768px) and (max-width: 1023px),
          (min-width: 768px) and (pointer: coarse) {
          .gcal[data-view="week"] .rbc-time-view {
            min-width: 0;
          }
        }
        @media (max-width: 767px) {
          .gcal .rbc-month-view {
            min-width: 650px;
          }
        }
      `}</style>
    </main>
  );
}
