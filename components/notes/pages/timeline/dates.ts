import { format } from "date-fns";
import { readDay } from "@/lib/note-pages/shared";
import { timelineTime } from "@/lib/note-pages/timeline";

const dayFormatter = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });
const timeFormatter = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

export function timelineDateLabel(value: string): string {
  return (readDay(value) ? dayFormatter : timeFormatter).format(timelineTime(value));
}

export function timelineInputValue(value: string): string {
  if (readDay(value)) return value;
  return format(timelineTime(value), "yyyy-MM-dd'T'HH:mm:ss.SSS")
    .replace(/0+$/, "")
    .replace(/\.$/, "")
    .replace(/:00$/, "");
}

export function readTimelineInput(value: string, stored?: string): string | undefined {
  if (stored && value === timelineInputValue(stored)) return stored;
  if (readDay(value)) return value;
  if (!value.includes("T")) return undefined;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toISOString() : undefined;
}
