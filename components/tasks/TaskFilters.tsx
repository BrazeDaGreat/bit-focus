"use client";

import { useId, useRef, useState } from "react";
import { Search, SlidersHorizontal } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Task } from "@/lib/tasks";
import { cn } from "@/lib/utils";
import { EMPTY_TASK_FILTERS, hasTaskFilters, taskSearchTags, type TaskSearchFilters } from "@/lib/task-search";

export function TaskFilters({ tasks, value, onChange }: {
  tasks: Task[];
  value: TaskSearchFilters;
  onChange: (filters: TaskSearchFilters) => void;
}) {
  const searchRef = useRef<HTMLInputElement>(null);
  const [expanded, setExpanded] = useState(false);
  const filtersId = useId();
  const count = [value.tag, value.priority, value.overdue].filter(Boolean).length;
  const tags = expanded ? [...new Set(tasks.flatMap(taskSearchTags))].sort((a, b) => a.localeCompare(b)) : [];
  const control = "inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-primary tablet:h-11 tablet:text-base";
  const select = "min-w-24 max-w-full rounded-lg border-0 bg-background shadow-none data-[size=default]:h-10";
  return (
    <div role="search" aria-label="Filter tasks" className="mb-4 space-y-2">
      <div className="flex items-center gap-1 rounded-xl bg-muted/60 p-1">
        <label className="flex h-10 min-w-0 flex-1 cursor-text items-center gap-2 rounded-lg px-2 focus-within:bg-background focus-within:ring-2 focus-within:ring-primary/40 tablet:h-11">
          <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          <input ref={searchRef} aria-label="Search tasks" placeholder="Search tasks…" value={value.text} onChange={(event) => onChange({ ...value, text: event.target.value })} className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground tablet:text-base" />
        </label>
        {hasTaskFilters(value) && <button type="button" onClick={() => { onChange(EMPTY_TASK_FILTERS); searchRef.current?.focus(); }} className={cn(control, "text-muted-foreground hover:bg-muted hover:text-foreground")}>Clear filters</button>}
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={filtersId}
          onClick={() => setExpanded(!expanded)}
          className={cn(control, expanded ? "bg-background shadow-xs" : count ? "bg-primary/12 text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground")}
        >
          <SlidersHorizontal className="size-4" aria-hidden />
          Filters
          {count > 0 && <span className="font-mono text-xs tabular-nums">{count}</span>}
        </button>
      </div>
      <div id={filtersId} hidden={!expanded} className="flex flex-wrap items-center gap-2 rounded-xl bg-muted/60 p-1">
        <Select value={value.tag ? `tag:${value.tag}` : "all"} onValueChange={(tag) => onChange({ ...value, tag: tag === "all" ? "" : tag.slice(4) })}>
          <SelectTrigger aria-label="Filter by tag" className={cn(select, "max-w-48 *:data-[slot=select-value]:truncate")}><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All tags</SelectItem>
            {value.tag && !tags.includes(value.tag) && <SelectItem value={`tag:${value.tag}`}>#{value.tag}</SelectItem>}
            {tags.map((tag) => <SelectItem key={tag} value={`tag:${tag}`}>#{tag}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={value.priority || "all"} onValueChange={(priority) => onChange({ ...value, priority: priority === "all" ? "" : priority })}>
          <SelectTrigger aria-label="Filter by priority" className={select}><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All priorities</SelectItem>
            {["None", "Low", "Medium", "High"].map((label, index) => <SelectItem key={label} value={String(index)}>{label}</SelectItem>)}
          </SelectContent>
        </Select>
        <button type="button" aria-pressed={value.overdue} onClick={() => onChange({ ...value, overdue: !value.overdue })} className={cn(control, value.overdue ? "bg-destructive/12 text-destructive" : "text-muted-foreground hover:bg-muted hover:text-foreground")}>Overdue only</button>
      </div>
    </div>
  );
}
