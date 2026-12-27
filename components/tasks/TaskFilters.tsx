"use client";

import { useRef } from "react";
import { Search } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Task } from "@/lib/tasks";
import { EMPTY_TASK_FILTERS, hasTaskFilters, taskSearchTags, type TaskSearchFilters } from "@/lib/task-search";

export function TaskFilters({ tasks, value, onChange }: {
  tasks: Task[];
  value: TaskSearchFilters;
  onChange: (filters: TaskSearchFilters) => void;
}) {
  const searchRef = useRef<HTMLInputElement>(null);
  const tags = [...new Set(tasks.flatMap(taskSearchTags))].sort((a, b) => a.localeCompare(b));
  const control = "h-10 rounded-lg border bg-background px-2.5 text-sm focus-visible:outline-2 focus-visible:outline-primary";
  return (
    <div role="search" aria-label="Filter tasks" className="mb-4 space-y-2">
      <div className="flex h-10 items-center gap-2 rounded-lg border bg-background px-3 focus-within:ring-2 focus-within:ring-primary/40">
        <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        <input ref={searchRef} aria-label="Search tasks" placeholder="Search tasks…" value={value.text} onChange={(event) => onChange({ ...value, text: event.target.value })} className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground sm:text-sm" />
        {hasTaskFilters(value) && <button type="button" onClick={() => { onChange(EMPTY_TASK_FILTERS); searchRef.current?.focus(); }} className="h-8 shrink-0 rounded-md px-2 text-xs text-muted-foreground hover:bg-muted/60 focus-visible:outline-2 focus-visible:outline-primary">Clear filters</button>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Select value={value.tag ? `tag:${value.tag}` : "all"} onValueChange={(tag) => onChange({ ...value, tag: tag === "all" ? "" : tag.slice(4) })}>
          <SelectTrigger aria-label="Filter by tag" className="h-10 min-w-24 max-w-full flex-1 rounded-lg bg-background sm:flex-none sm:max-w-48"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All tags</SelectItem>
            {value.tag && !tags.includes(value.tag) && <SelectItem value={`tag:${value.tag}`}>#{value.tag}</SelectItem>}
            {tags.map((tag) => <SelectItem key={tag} value={`tag:${tag}`}>#{tag}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={value.priority || "all"} onValueChange={(priority) => onChange({ ...value, priority: priority === "all" ? "" : priority })}>
          <SelectTrigger aria-label="Filter by priority" className="h-10 min-w-24 flex-1 rounded-lg bg-background sm:flex-none"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All priorities</SelectItem>
            {["None", "Low", "Medium", "High"].map((label, index) => <SelectItem key={label} value={String(index)}>{label}</SelectItem>)}
          </SelectContent>
        </Select>
        <button type="button" aria-pressed={value.overdue} onClick={() => onChange({ ...value, overdue: !value.overdue })} className={`${control} ${value.overdue ? "border-destructive/40 bg-destructive/10 text-destructive" : "text-muted-foreground hover:bg-muted/60"}`}>Overdue only</button>
      </div>
    </div>
  );
}
