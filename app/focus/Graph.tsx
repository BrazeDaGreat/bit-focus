/**
 * Graph Component - Interactive Focus Session Data Visualization
 *
 * This component provides comprehensive data visualization for focus sessions using
 * interactive bar charts and data tables. It supports multiple time views (daily,
 * weekly, monthly, and 30-day periods) and displays focus time broken down by tags.
 *
 * Features:
 * - Interactive bar charts with hover tooltips
 * - Multiple time period views (7 days, 30 days, 6 months)
 * - Navigation controls for historical data viewing
 * - Data table with sorted focus time by tags; select tags to filter the charts
 * - Color-coded visualization using saved tag colors
 * - Responsive design with scrollable content
 *
 * Dependencies:
 * - Recharts for chart visualization
 * - Day.js for date manipulation and formatting
 * - Custom UI components for dialogs and controls
 *
 * @fileoverview Focus session data visualization and analytics component
 * @author BIT Focus Development Team
 * @since v0.2.0-alpha
 * @updated v0.26.1-beta - Select tags in the table to show only their data.
 */

import React, { type JSX, type ReactElement, useState } from "react";
import {
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import dayjs from "dayjs";
import isoWeek from "dayjs/plugin/isoWeek";
import { FocusSession, useFocus } from "@/hooks/useFocus";
import { cn, formatTime, getTagColor } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { FaChartBar, FaChartPie } from "react-icons/fa6";
import { ResponsiveDialog } from "@/components/ui/mobile-drawer";
import { FaArrowLeft, FaArrowRight } from "react-icons/fa";
import { useTag } from "@/hooks/useTag";
import { useTheme } from "next-themes";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";

// Extend dayjs with ISO week plugin for week-based calculations
dayjs.extend(isoWeek);

/**
 * Interface for processed chart data
 * Represents a single data point in the chart with date and tag-based focus times
 */
interface ProcessedData {
  /** Date string in the format determined by the time unit */
  date: string;
  /** Total focus time for this date in minutes */
  total: number;
  /** Dynamic properties for each tag with focus time in minutes */
  [key: string]: number | string;
}

/**
 * Generates an array of date strings for the last N time units
 *
 * Creates a sequential array of date strings going backwards from the current date,
 * offset by the specified number of periods. Useful for creating consistent
 * date ranges for chart data processing.
 *
 * @param {number} n - Number of time units to generate
 * @param {"day" | "week" | "month"} unit - Time unit type
 * @param {number} offset - Number of periods to offset from current date
 * @returns {string[]} Array of formatted date strings
 *
 * @example
 * ```typescript
 * // Generate last 7 days starting from today
 * const dates = generateLastNUnits(7, "day", 0);
 * // Returns: ["2024-01-08", "2024-01-09", ..., "2024-01-14"]
 *
 * // Generate 4 weeks starting from 2 weeks ago
 * const weeks = generateLastNUnits(4, "week", 2);
 * // Returns: ["2024-W01", "2024-W02", "2024-W03", "2024-W04"]
 * ```
 */
const generateLastNUnits = (
  n: number,
  unit: "day" | "week" | "month" | "year",
  offset: number
): string[] => {
  return Array.from({ length: n }, (_, i) =>
    dayjs()
      .subtract(i + offset, unit)
      .format(
        unit === "week"
          ? "YYYY-[W]WW"
          : unit === "month"
          ? "YYYY-MM"
          : unit === "year"
          ? "YYYY"
          : "YYYY-MM-DD"
      )
  ).reverse();
};

/**
 * Processes focus session data into chart-ready format
 *
 * Transforms raw focus session data into a structured format suitable for
 * chart visualization. Groups sessions by date and calculates duration
 * for each tag, ensuring all dates in the range are represented even
 * if they have no focus sessions.
 *
 * @param {FocusSession[]} data - Array of focus sessions to process
 * @param {string[]} dateRange - Array of date strings defining the chart range
 * @param {"day" | "week" | "month" | "year"} unit - Time unit for date grouping
 * @returns {ProcessedData[]} Array of processed data objects for chart rendering
 *
 * @example
 * ```typescript
 * const sessions = [
 *   { tag: "Work", startTime: new Date("2024-01-15T09:00:00"), endTime: new Date("2024-01-15T10:30:00") },
 *   { tag: "Study", startTime: new Date("2024-01-15T14:00:00"), endTime: new Date("2024-01-15T15:00:00") }
 * ];
 * const dates = ["2024-01-15", "2024-01-16"];
 * const processed = processData(sessions, dates, "day");
 * // Returns: [
 * //   { date: "2024-01-15", total: 150, Work: 90, Study: 60 },
 * //   { date: "2024-01-16", total: 0 }
 * // ]
 * ```
 */
const processData = (
  data: FocusSession[],
  dateRange: string[],
  unit: "day" | "week" | "month" | "year"
): ProcessedData[] => {
  const groupedData: { [date: string]: ProcessedData } = {};

  // Initialize all dates in range with zero values
  dateRange.forEach((date) => {
    groupedData[date] = { date, total: 0 };
  });

  // Process each focus session
  data.forEach(({ tag, startTime, endTime }) => {
    const date =
      unit === "week"
        ? dayjs(startTime).format("YYYY-[W]WW")
        : unit === "month"
        ? dayjs(startTime).format("YYYY-MM")
        : unit === "year"
        ? dayjs(startTime).format("YYYY")
        : dayjs(startTime).format("YYYY-MM-DD");

    if (!groupedData[date]) return;

    // Calculate duration in minutes with precision
    const duration =
      Math.round(((endTime.getTime() - startTime.getTime()) / 60000) * 100) /
      100;

    // Add duration to tag-specific and total counters
    groupedData[date][tag] =
      ((groupedData[date][tag] as number) || 0) + duration;
    groupedData[date].total += duration;
  });

  return Object.values(groupedData);
};

/**
 * Generates an array of month strings for a yearly view
 *
 * Creates a 12-month range starting from January of the target year,
 * accounting for year offset for historical data navigation.
 *
 * @param {number} offset - Number of years to offset from current year
 * @returns {string[]} Array of formatted month strings (YYYY-MM format)
 *
 * @example
 * ```typescript
 * // Generate months for current year
 * const months = generateYearlyMonths(0);
 * // Returns: ["2025-01", "2025-02", ..., "2025-12"]
 *
 * // Generate months for last year
 * const lastYear = generateYearlyMonths(1);
 * // Returns: ["2024-01", "2024-02", ..., "2024-12"]
 * ```
 */
const generateYearlyMonths = (offset: number): string[] => {
  const targetYear = dayjs().year() - offset;
  return Array.from({ length: 12 }, (_, i) =>
    dayjs().year(targetYear).month(i).format("YYYY-MM")
  );
};

/**
 * Main Graph Component
 *
 * Renders an interactive bar chart displaying focus session data over time.
 * Provides controls for changing time periods, navigating through historical data,
 * and viewing detailed focus time breakdowns. Includes both visual chart and
 * tabular data representations.
 *
 * The component manages its own state for view type (day/week/month) and time offset
 * for historical navigation. It automatically processes focus session data and
 * applies appropriate color coding based on saved tag preferences.
 *
 * @component
 * @returns {JSX.Element} Interactive graph component with controls and data table
 *
 * @example
 * ```tsx
 * // Used within a dialog or modal
 * <Graph />
 * ```
 *
 * @see {@link ProcessedData} for the data structure used in charts
 * @see {@link FocusSession} for raw session data structure
 */
const Graph: React.FC = (): JSX.Element => {
  const { focusSessions } = useFocus();
  const { savedTags } = useTag();
  const { resolvedTheme } = useTheme();
  const [offset, setOffset] = useState(0);
  const [productiveDaysOnly, setProductiveDaysOnly] = useState(false);
  const [chartType, setChartType] = useState<"bar" | "pie">("bar");
  // Tags picked in the table. Empty means every tag is shown.
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [view, setView] = useState<
    "day" | "week" | "month" | "30days" | "yearly" | "12months" | "3years"
  >("day");

  // Determine number of units to show and unit type for generateLastNUnits
  const unitToShow =
    view === "day"
      ? 7
      : view === "30days"
      ? 30
      : view === "week"
      ? 4
      : view === "yearly"
      ? 12
      : view === "12months"
      ? 12
      : view === "3years"
      ? 3
      : 6;

  // For 30days view, unit is 'day'; otherwise use the view directly
  const unitForGenerate =
    view === "30days"
      ? "day"
      : view === "yearly"
      ? "month"
      : view === "12months"
      ? "month"
      : view === "3years"
      ? "year"
      : view;

  // Generate date range and process data
  const dateRange =
    view === "yearly"
      ? generateYearlyMonths(offset)
      : generateLastNUnits(unitToShow, unitForGenerate, offset);
  const processedData = processData(focusSessions, dateRange, unitForGenerate);

  // Extract and sort tags by total focus time
  const rawTags = Array.from(
    new Set(
      processedData.flatMap((entry) =>
        Object.entries(entry)
          .filter(
            ([key, value]) =>
              key !== "date" && key !== "total" && Number(value) > 0
          )
          .map(([key]) => key)
      )
    )
  );

  // Calculate totals for each tag for sorting
  const tagTotals: Record<string, number> = {};
  for (const entry of processedData) {
    for (const tag of rawTags) {
      tagTotals[tag] = (tagTotals[tag] || 0) + ((entry[tag] as number) || 0);
    }
  }
  const tags = rawTags.sort((a, b) => tagTotals[b] - tagTotals[a]);

  // A selection only counts for tags this period has; when none of the
  // picked tags appear here, everything shows rather than an empty chart.
  const activeSelection = tags.filter((tag) => selectedTags.includes(tag));
  const filtering = activeSelection.length > 0;
  const visibleTags = filtering ? activeSelection : tags;
  const toggleTag = (tag: string) =>
    setSelectedTags((current) =>
      current.includes(tag)
        ? current.filter((t) => t !== tag)
        : [...current, tag]
    );

  const pieData = visibleTags.map((tag) => ({
    name: tag,
    value: tagTotals[tag],
  }));

  // Calculate divisor for average
  const totalTime = visibleTags.reduce((acc, tag) => acc + tagTotals[tag], 0);

  // Calculate accurate productive days count by checking actual days in the range
  const productiveDaysSet = new Set<string>();
  focusSessions.forEach(({ tag, startTime }) => {
    if (filtering && !activeSelection.includes(tag)) return;
    const sessionDate = dayjs(startTime);
    const key =
      unitForGenerate === "week"
        ? sessionDate.format("YYYY-[W]WW")
        : unitForGenerate === "month"
        ? sessionDate.format("YYYY-MM")
        : unitForGenerate === "year"
        ? sessionDate.format("YYYY")
        : sessionDate.format("YYYY-MM-DD");

    if (dateRange.includes(key)) {
      productiveDaysSet.add(sessionDate.format("YYYY-MM-DD"));
    }
  });
  const productiveDaysCount = productiveDaysSet.size;
  
  const totalDays = view === "day"
    ? 7
    : view === "30days"
    ? 30
    : view === "week"
    ? 28
    : view === "month"
    ? 180
    : view === "yearly" || view === "12months"
    ? 365
    : view === "3years"
    ? 1095
    : 1;

  const averageDivisor = productiveDaysOnly 
    ? (productiveDaysCount || 1) // Prevent division by zero
    : totalDays;

  return (
    <div>
      {/* Navigation Controls */}
      <div className="mb-4 flex items-center justify-between gap-3">
        <Button
          variant={"secondary"}
          size="icon"
          aria-label="Previous period"
          onClick={() =>
            setOffset(offset + (view === "yearly" ? 1 : unitToShow))
          }
        >
          <FaArrowLeft />
        </Button>
        <div
          className="flex rounded-md border bg-muted/40 p-0.5"
          role="group"
          aria-label="Chart type"
        >
          <Button
            type="button"
            size="sm"
            variant={chartType === "bar" ? "secondary" : "ghost"}
            className="h-7 px-2.5"
            aria-pressed={chartType === "bar"}
            onClick={() => setChartType("bar")}
          >
            <FaChartBar />
            Bar
          </Button>
          <Button
            type="button"
            size="sm"
            variant={chartType === "pie" ? "secondary" : "ghost"}
            className="h-7 px-2.5"
            aria-pressed={chartType === "pie"}
            onClick={() => setChartType("pie")}
          >
            <FaChartPie />
            Pie
          </Button>
        </div>

        <Button
          variant={"secondary"}
          size="icon"
          aria-label="Next period"
          onClick={() =>
            setOffset(
              Math.max(0, offset - (view === "yearly" ? 1 : unitToShow))
            )
          }
        >
          <FaArrowRight />
        </Button>
      </div>

      {/* Interactive Chart */}
      <ResponsiveContainer width="100%" height={400}>
        {chartType === "bar" ? (
          <BarChart data={processedData} stackOffset="sign">
            <CartesianGrid
              strokeDasharray="5"
              stroke={resolvedTheme === "dark" ? "#374151" : "#e5e7eb"}
              x={48}
            />
            <XAxis
              dataKey="date"
              stroke={resolvedTheme === "dark" ? "#9ca3af" : "#8884d8"}
              tickFormatter={(date) => {
                if (view === "week") return dayjs(date).format("[W]WW, YYYY");
                if (view === "month" || view === "12months")
                  return dayjs(date).format("MMM YYYY");
                if (view === "yearly") return dayjs(date).format("MMM");
                if (view === "3years") return date;
                return dayjs(date).format("DD MMM");
              }}
            />
            <YAxis
              label={{
                value: "Duration",
                angle: -90,
                position: "insideLeft",
              }}
              tickFormatter={(value) => `${formatTime(value as number, 0, 1)}`}
            />
            <Tooltip
              wrapperStyle={{ outline: "none" }}
              cursor={{ fill: "transparent" }}
              content={({ payload, label }) => {
                if (!payload || payload.length === 0) return null;
                const total = filtering
                  ? payload.reduce((acc, entry) => acc + Number(entry.value || 0), 0)
                  : payload[0].payload.total;
                return (
                  <div className="rounded border border-border bg-popover p-2 text-popover-foreground shadow">
                    <p className="font-bold">{label}</p>
                    <p className="text-muted-foreground">
                      Total: {formatTime(total, 0, 1)}
                    </p>
                    <hr className="my-1 border-border" />
                    {payload.map((entry, index) => (
                      <p key={index} style={{ color: entry.color }}>
                        {entry.name}: {formatTime(entry.value as number, 0, 1)}
                      </p>
                    ))}
                  </div>
                );
              }}
            />
            <Legend />
            {visibleTags.map((tag: string) => (
              <Bar
                key={String(tag)}
                dataKey={tag}
                stackId="a"
                fill={getTagColor(savedTags, tag, 0.8)[0]}
              />
            ))}
          </BarChart>
        ) : (
          <PieChart>
            <Pie
              data={pieData}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="47%"
              innerRadius="38%"
              outerRadius="72%"
              paddingAngle={2}
              stroke="var(--background)"
              strokeWidth={2}
            >
              {pieData.map((entry) => (
                <Cell
                  key={entry.name}
                  fill={getTagColor(savedTags, entry.name, 0.8)[0]}
                />
              ))}
            </Pie>
            <Tooltip
              wrapperStyle={{ outline: "none" }}
              formatter={(value, name) => [
                formatTime(value as number, 0, 1),
                name,
              ]}
              contentStyle={{
                background: "var(--popover)",
                borderColor: "var(--border)",
                borderRadius: "var(--radius)",
                color: "var(--popover-foreground)",
              }}
              itemStyle={{
                color: "var(--popover-foreground)",
              }}
            />
            <Legend verticalAlign="bottom" />
          </PieChart>
        )}
      </ResponsiveContainer>

      {/* View Period Selection Buttons */}
      <div className="mt-4 flex flex-col items-center gap-2">
        <div className="grid w-full grid-cols-3 gap-2">
          <Button
            variant={view === "day" ? "secondary" : "ghost"}
            className="w-full justify-center px-1 text-xs sm:px-3 sm:text-sm"
            onClick={() => {
              setView("day");
              setOffset(0);
            }}
          >
            7 Days
          </Button>
          <Button
            variant={view === "30days" ? "secondary" : "ghost"}
            className="w-full justify-center px-1 text-xs sm:px-3 sm:text-sm"
            onClick={() => {
              setView("30days");
              setOffset(0);
            }}
          >
            30 Days
          </Button>
          <Button
            variant={view === "month" ? "secondary" : "ghost"}
            className="w-full justify-center px-1 text-xs sm:px-3 sm:text-sm"
            onClick={() => {
              setView("month");
              setOffset(0);
            }}
          >
            6 Months
          </Button>
        </div>
        <div className="grid w-full grid-cols-3 gap-2">
          <Button
            variant={view === "12months" ? "secondary" : "ghost"}
            className="w-full justify-center px-1 text-xs sm:px-3 sm:text-sm"
            onClick={() => {
              setView("12months");
              setOffset(0);
            }}
          >
            12 Months
          </Button>
          <Button
            variant={view === "yearly" ? "secondary" : "ghost"}
            className="w-full justify-center px-1 text-xs sm:px-3 sm:text-sm"
            onClick={() => {
              setView("yearly");
              setOffset(0);
            }}
          >
            Yearly
          </Button>
          <Button
            variant={view === "3years" ? "secondary" : "ghost"}
            className="w-full justify-center px-1 text-xs sm:px-3 sm:text-sm"
            onClick={() => {
              setView("3years");
              setOffset(0);
            }}
          >
            3 Years
          </Button>
        </div>
      </div>

      {/* Focus Time Data Table — rows double as the chart's tag filter */}
      <div className="mt-6">
        <div className="flex min-h-8 items-center justify-between gap-2 px-2 text-xs text-muted-foreground">
          {filtering ? (
            <>
              <span aria-live="polite">
                Showing {activeSelection.length} of {tags.length} tags
              </span>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs"
                onClick={() => setSelectedTags([])}
              >
                Show all
              </Button>
            </>
          ) : (
            tags.length > 1 && <span>Select tags to show only them in the chart.</span>
          )}
        </div>
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="border-b flex justify-between font-medium w-full px-2">
              <th className="py-2 text-left w-1/2">Tag</th>
              <th className="py-2 text-right w-1/2">Focused Time</th>
            </tr>
          </thead>
          <tbody>
            {tags.map((tag) => {
              const color = getTagColor(savedTags, tag, 0.8)[0];
              const selected = activeSelection.includes(tag);
              const shown = !filtering || selected;
              return (
                <tr key={tag} className="flex w-full">
                  <td colSpan={2} className="w-full p-0">
                    <button
                      type="button"
                      aria-pressed={selected}
                      title={selected ? `Hide ${tag} from the chart` : `Show ${tag} in the chart`}
                      onClick={() => toggleTag(tag)}
                      className={cn(
                        "flex w-full items-center justify-between gap-3 rounded-md px-2 py-1 font-semibold transition-[opacity,background-color] hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        !shown && "opacity-40 hover:opacity-80"
                      )}
                      style={{
                        color,
                        backgroundColor: selected ? `color-mix(in srgb, ${color} 14%, transparent)` : undefined,
                      }}
                    >
                      <span className="flex min-w-0 items-center gap-2 text-left">
                        <span
                          aria-hidden="true"
                          className="size-2 shrink-0 rounded-full transition-colors"
                          style={{
                            backgroundColor: shown ? color : "transparent",
                            boxShadow: `inset 0 0 0 1.5px ${color}`,
                          }}
                        />
                        <span className="truncate">{tag}</span>
                      </span>
                      <span className="shrink-0 tabular-nums">
                        {formatTime(tagTotals[tag], 0, 1)}
                      </span>
                    </button>
                  </td>
                </tr>
              );
            })}
            {/* Total Row */}
            <tr className="border-t font-semibold flex justify-between w-full px-2">
              <td className="py-2 w-1/2 text-left">
                {filtering ? "Selected total" : "Total"}
              </td>
              <td className="py-2 w-1/2 text-right">
                {formatTime(totalTime, 0, 1)}
              </td>
            </tr>
            {/* Average Row */}
            <tr className="flex justify-between w-full px-2 text-sm text-muted-foreground">
              <td className="py-2 w-1/2 text-left">
                Daily Average
                {productiveDaysOnly && " (Productive)"}
              </td>
              <td className="py-2 w-1/2 text-right">
                {formatTime(
                  totalTime / averageDivisor,
                  0,
                  1
                )}
              </td>
            </tr>
          </tbody>
        </table>
        
        <div className="flex items-center space-x-2 mt-4 px-2">
          <Checkbox 
            id="productive-days" 
            checked={productiveDaysOnly}
            onCheckedChange={(checked) => setProductiveDaysOnly(checked as boolean)}
          />
          <Label htmlFor="productive-days" className="text-xs text-muted-foreground">
            Calculate average only for productive days (days with {">"} 0m focus)
          </Label>
        </div>
      </div>
    </div>
  );
};

/**
 * Graph Dialog Wrapper Component
 *
 * Provides a modal dialog interface for displaying the graph component.
 * Acts as a trigger button that opens a full-screen dialog containing
 * the interactive graph and data visualization.
 *
 * The dialog includes a scrollable content area to accommodate the full
 * graph interface including charts, controls, and data tables.
 *
 * @component
 * @returns {JSX.Element} Dialog trigger button and modal containing the graph
 *
 * @example
 * ```tsx
 * // Used in focus session lists or dashboards
 * <GraphDialog trigger={<Button>Details</Button>} />
 * ```
 *
 * @see {@link Graph} for the main graph component
 */
export default function GraphDialog({
  trigger,
}: {
  trigger: ReactElement;
}): JSX.Element {
  const [open, setOpen] = useState(false);

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={setOpen}
      trigger={trigger}
      title="Focus history"
      description="See a summary of your focus time across days, weeks, and months."
      contentClassName="max-h-[94dvh]"
      dialogContentClassName="max-h-[85vh] overflow-auto no-scroll-wheel"
    >
      <Graph />
    </ResponsiveDialog>
  );
}
