import { CalendarRange, Check, ChevronRight, Milestone } from "lucide-react";
import type { TimelineItem, TimelineLane } from "@/lib/note-pages/timeline";
import { timelineDateLabel } from "./dates";

interface TimelineItemListProps {
  items: TimelineItem[];
  lanes: TimelineLane[];
  rowId: (itemId: string) => string;
  onSelect: (id: string) => void;
}

export function TimelineItemList({ items, lanes, rowId, onSelect }: TimelineItemListProps) {
  const laneTitles = new Map(lanes.map((lane) => [lane.id, lane.title]));

  return (
    <ol className="divide-y divide-border rounded-xl border bg-card">
      {items.map((item) => {
        const lane = item.laneId ? laneTitles.get(item.laneId) : undefined;
        const Icon = item.done ? Check : item.end ? CalendarRange : Milestone;

        return (
          <li key={item.id} className="min-w-0">
            <button
              id={rowId(item.id)}
              type="button"
              aria-haspopup="dialog"
              onClick={() => onSelect(item.id)}
              className="flex w-full min-w-0 items-center gap-3 rounded-lg px-3 py-3 text-left transition-colors hover:bg-muted/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:px-4"
            >
              <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-muted text-primary">
                <Icon aria-hidden="true" className="size-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block wrap-anywhere text-sm font-medium">{item.title.trim() || "Untitled item"}</span>
                <span className="mt-0.5 block text-xs tabular-nums text-muted-foreground">
                  <time dateTime={item.start}>{timelineDateLabel(item.start)}</time>
                  {item.end && <> – <time dateTime={item.end}>{timelineDateLabel(item.end)}</time></>}
                </span>
                {lane && <span className="mt-1 block wrap-anywhere text-xs text-muted-foreground">{lane}</span>}
                {item.done && <span className="sr-only">Complete</span>}
              </span>
              <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
            </button>
          </li>
        );
      })}
    </ol>
  );
}
