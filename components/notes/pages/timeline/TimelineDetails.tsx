import { useId, useState } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { timelineTime, type TimelineItem } from "@/lib/note-pages/timeline";
import { PageRichText } from "../PageRichText";
import type { NoteFindRequest } from "../../editor/search-highlight";
import { readTimelineInput, timelineDateLabel, timelineInputValue } from "./dates";

interface TimelineDetailsProps {
  item: TimelineItem;
  noteUid?: string;
  readOnly: boolean;
  find?: NoteFindRequest;
  onChange: (changes: Partial<Pick<TimelineItem, "title" | "start" | "end" | "body" | "done">>) => void;
}

export function TimelineDetails({ item, noteUid, readOnly, onChange, find }: TimelineDetailsProps) {
  const id = useId();
  const [dates, setDates] = useState(() => ({
    start: timelineInputValue(item.start),
    end: item.end ? timelineInputValue(item.end) : "",
  }));
  const start = readTimelineInput(dates.start, item.start);
  const end = readTimelineInput(dates.end, item.end);
  const error = !start || (dates.end && !end) ? "Enter a valid time."
    : end && timelineTime(end) < timelineTime(start) ? "End must be on or after the start." : undefined;

  function changeDate(field: "start" | "end", value: string) {
    const next = { ...dates, [field]: value };
    setDates(next);
    const nextStart = readTimelineInput(next.start, item.start);
    const nextEnd = readTimelineInput(next.end, item.end);
    if (!nextStart || (next.end && !nextEnd) || (nextEnd && timelineTime(nextEnd) < timelineTime(nextStart))) return;
    onChange({ start: nextStart, end: nextEnd });
  }

  return (
    <div className="space-y-6">
      {readOnly ? (
        <p className="text-sm text-muted-foreground">
          {timelineDateLabel(item.start)}{item.end && ` – ${timelineDateLabel(item.end)}`}{item.done && " · Complete"}
        </p>
      ) : (
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor={`${id}-title`} className="text-sm font-medium">Title</label>
            <Input id={`${id}-title`} value={item.title} placeholder="Name this item" className="h-10 rounded-lg"
              onChange={(event) => onChange({ title: event.currentTarget.value })} />
          </div>
          <div className="grid gap-3 min-[380px]:grid-cols-2">
            {(["start", "end"] as const).map((field) => {
              const label = field === "start" ? "Start date" : "End date";
              const [day, time] = dates[field].split("T");
              return (
                <div key={field} className="min-w-0 space-y-1.5">
                  <label htmlFor={`${id}-${field}`} className="text-sm font-medium">{label}</label>
                  <DatePicker id={`${id}-${field}`} label={label} value={day || undefined} invalid={!!error}
                    describedBy={error ? `${id}-error` : undefined}
                    minimum={field === "end" ? dates.start.slice(0, 10) : undefined}
                    maximum={field === "start" ? dates.end.slice(0, 10) || undefined : undefined}
                    placeholder={field === "end" ? "No end date" : undefined}
                    onClear={field === "end" ? () => changeDate(field, "") : undefined}
                    onChange={(nextDay) => changeDate(field, time === undefined ? nextDay : `${nextDay}T${time}`)} />
                  {time !== undefined && <Input aria-label={field === "start" ? "Start time" : "End time"}
                    aria-describedby={error ? `${id}-error` : undefined} value={time}
                    placeholder="HH:MM" className="h-9 rounded-lg tabular-nums"
                    onChange={(event) => changeDate(field, `${day}T${event.currentTarget.value}`)} />}
                </div>
              );
            })}
          </div>
          {error && <p id={`${id}-error`} role="status" className="text-sm text-destructive">{error}</p>}
          <label className="flex min-h-10 w-fit cursor-pointer items-center gap-2.5 rounded-lg px-1 text-sm">
            <Checkbox checked={!!item.done} onCheckedChange={(checked) => onChange({ done: checked === true || undefined })} />
            Complete
          </label>
        </div>
      )}
      <div className="space-y-2">
        {!readOnly && <p className="text-sm font-medium">Details</p>}
        <PageRichText value={item.body} noteUid={noteUid} readOnly={readOnly} label="Timeline item details" find={find}
          placeholder="Add details…" className={readOnly ? undefined : "rounded-xl border bg-muted/30 focus-within:border-ring"}
          editorClassName={readOnly ? undefined : "min-h-40 px-3 py-2"} onChange={(body) => onChange({ body })} />
      </div>
    </div>
  );
}
