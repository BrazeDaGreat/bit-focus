"use client";

import { Repeat2 } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { DatePicker } from "@/components/ui/date-picker";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { describeTaskRecurrence, type TaskRecurrence } from "@/lib/tasks";

const field = "h-9 rounded-lg bg-muted/50 px-2.5 text-sm focus-visible:outline-2 focus-visible:outline-primary";

export function TaskRepeatPicker({ value, baseDate, onChange }: {
  value?: TaskRecurrence | null;
  baseDate?: Date | null;
  onChange: (rule: TaskRecurrence | null) => void;
}) {
  const base = baseDate ?? new Date();
  return <Popover>
    <PopoverTrigger aria-label="Task repeat" className={`${field} mt-1.5 flex w-full items-center gap-2 text-left`}>
      <Repeat2 className="size-4 shrink-0 text-muted-foreground" />
      <span className={cn("min-w-0 flex-1 truncate", !value && "text-muted-foreground")}>{value ? describeTaskRecurrence(value) : "Does not repeat"}</span>
    </PopoverTrigger>
    <PopoverContent align="start" aria-label="Task repeat" className="w-[min(19rem,calc(100vw-2rem))] space-y-3 rounded-2xl p-3 shadow-xs motion-reduce:animate-none">
      <div className="space-y-1.5 text-xs text-muted-foreground">
        <span>Repeat</span>
        <Select value={value?.freq ?? "none"} onValueChange={(freq) => {
          onChange(freq === "none" ? null : {
            freq: freq as TaskRecurrence["freq"],
            ...(value?.until ? { until: value.until } : {}),
            ...(freq === "weekly" ? { days: [base.getDay()] } : {}),
            ...(freq === "monthly" ? { dayOfMonth: base.getDate() } : {}),
          });
        }}>
          <SelectTrigger aria-label="Repeat frequency" className={`${field} w-full border-0 text-foreground`}><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="none">Does not repeat</SelectItem>
            <SelectItem value="daily">Daily</SelectItem>
            <SelectItem value="weekdays">Weekdays</SelectItem>
            <SelectItem value="weekly">Weekly</SelectItem>
            <SelectItem value="monthly">Monthly</SelectItem>
          </SelectContent>
        </Select>
      </div>
      {value && <>
        {value.freq !== "weekdays" && <label className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          Every
          <Input key={`${value.freq}-${value.interval}`} aria-label="Repeat interval" type="number" min={1} max={10000} defaultValue={value.interval ?? 1}
            className="h-9 w-20 rounded-lg bg-muted/50 font-mono tabular-nums" onBlur={(event) => {
              const interval = Number(event.target.value);
              if (Number.isInteger(interval) && interval >= 1 && interval <= 10000) onChange({ ...value, interval });
              else event.target.value = String(value.interval ?? 1);
            }} />
          {value.freq === "daily" ? "days" : value.freq === "weekly" ? "weeks" : "months"}
        </label>}
        {value.freq === "weekly" && <div role="group" aria-label="Repeat weekdays" className="flex gap-1 rounded-xl bg-muted/40 p-1">
          {[1, 2, 3, 4, 5, 6, 0].map(day => {
            const days = value.days?.length ? value.days : [base.getDay()];
            const selected = days.includes(day);
            return <button key={day} type="button" aria-label={["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][day]} aria-pressed={selected}
              className={cn("h-8 min-w-0 flex-1 rounded-lg text-xs focus-visible:outline-2 focus-visible:outline-primary", selected ? "bg-primary/12 text-primary" : "hover:bg-muted")}
              onClick={() => { if (!selected || days.length > 1) onChange({ ...value, days: selected ? days.filter(d => d !== day) : [...days, day] }); }}>
              {["S", "M", "T", "W", "T", "F", "S"][day]}
            </button>;
          })}
        </div>}
        <div className="space-y-1.5 text-xs text-muted-foreground">
          <span>End date (optional)</span>
          <DatePicker label="Repeat end date" value={value.until} placeholder="No end date"
            className="h-9 bg-muted/50 text-foreground"
            onChange={(until) => onChange({ ...value, until })}
            onClear={() => onChange({ ...value, until: undefined })} />
        </div>
        <p className="text-xs text-muted-foreground">Next task appears on completion, from the previous deadline or completion day. Subtasks are not copied; logged time starts at zero.</p>
        {value.freq === "monthly" && <p className="text-xs text-muted-foreground">Short months use their last day, then return to the original date.</p>}
      </>}
    </PopoverContent>
  </Popover>;
}
