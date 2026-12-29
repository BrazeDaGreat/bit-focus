"use client";

import { format, parseISO } from "date-fns";
import { chartCursor, chartTooltipStyle } from "@/lib/statistics";
import type { JSX } from "react";
import {
  BarChart,
  Bar,
  CartesianGrid,
  Cell,
  ReferenceLine,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

export interface TrendDatum {
  date: string;
  tick: string;
  seconds: number;
  duration: string;
}

interface TrendChartProps {
  data: TrendDatum[];
  average: number;
  bestDate: string;
}

/** Use clock intervals so the axis lands on hours or whole minutes. */
function timeTicks(peak: number) {
  const step = [5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600, 7200, 10800, 14400, 21600]
    .find((seconds) => seconds * 4 >= peak) ?? 86400;
  return Array.from({ length: Math.ceil(peak / step) + 1 }, (_, i) => i * step);
}

function tickLabel(seconds: number) {
  if (!seconds) return "0";
  if (seconds < 60) return `${seconds}s`;
  return seconds < 3600 ? `${seconds / 60}m` : `${seconds / 3600}h`;
}

export default function TrendChart({ data, average, bestDate }: TrendChartProps): JSX.Element {
  const ticks = timeTicks(Math.max(...data.map((day) => day.seconds)));
  const tick = { fontSize: 10, fill: "var(--muted-foreground)", fontFamily: "var(--font-mono)" };
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top: 8, right: 6, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--border)" strokeOpacity={0.65} />
        <XAxis
          dataKey="date" tick={tick} tickLine={false} axisLine={false}
          tickFormatter={(date: string) => data.find((day) => day.date === date)?.tick ?? date}
          minTickGap={22} tickMargin={8} height={24}
        />
        <YAxis
          tick={tick} tickLine={false} axisLine={false} width={34}
          ticks={ticks} domain={[0, ticks[ticks.length - 1]]} tickFormatter={tickLabel}
        />
        <Tooltip
          cursor={chartCursor}
          contentStyle={chartTooltipStyle}
          labelStyle={{ color: "var(--muted-foreground)" }}
          labelFormatter={(label) => format(parseISO(String(label)), "EEE, MMM d, yyyy")}
          itemStyle={{ color: "var(--foreground)" }}
          formatter={(_, __, item) => [item.payload.duration, "Focus"]}
        />
        <Bar dataKey="seconds" radius={[3, 3, 0, 0]} maxBarSize={32} isAnimationActive={false}>
          {data.map((day) => (
            <Cell key={day.date} fill="var(--chart-1)" fillOpacity={day.date === bestDate ? 1 : 0.65} />
          ))}
        </Bar>
        <ReferenceLine y={average} stroke="var(--muted-foreground)" strokeDasharray="4 4" isFront />
      </BarChart>
    </ResponsiveContainer>
  );
}
