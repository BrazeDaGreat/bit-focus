"use client";

import { Plus } from "lucide-react";
import { useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { nowIso, todayDay } from "@/lib/note-pages/shared";
import { newTimelineItem, sortTimelineItems, type TimelineItem } from "@/lib/note-pages/timeline";
import { PageItemSheet } from "./PageItemSheet";
import { TimelineCalendar, timelineDay, timelineEventColor, timelineIncludesDay } from "./timeline/TimelineCalendar";
import { TimelineDetails } from "./timeline/TimelineDetails";
import { TimelineItemList } from "./timeline/TimelineItemList";
import { timelineDateLabel } from "./timeline/dates";
import type { PageEditorProps } from "./types";
import { usePageBodyFind } from "./usePageBodyFind";

type TimelineProps = PageEditorProps<"timeline">;

export default function TimelinePage(props: TimelineProps) {
  return <TimelineItems key={props.revision} {...props} />;
}

function TimelineItems({ data, note, onChange, readOnly, find }: TimelineProps) {
  const id = useId();
  const addButton = useRef<HTMLButtonElement>(null);
  const itemTrigger = useRef<HTMLButtonElement>(null);
  const [month, setMonth] = useState(() => new Date());
  const [day, setDay] = useState<string>();
  const [selectedId, setSelectedId] = useState<string>();
  const [draft, setDraft] = useState<TimelineItem>();
  const items = sortTimelineItems(data.items);
  const result = usePageBodyFind(find, items, (item) => {
    if (draft) return false;
    openItem(item.id);
  });
  const today = todayDay();
  const todayItems = items.filter((item) => !item.done && timelineIncludesDay(item, today));
  const visibleItems = day ? items.filter((item) => timelineIncludesDay(item, day)) : items;
  const selected = draft ?? items.find((item) => item.id === selectedId);
  const rowId = (itemId: string) => `${id}-item-${itemId}`;

  function openItem(itemId: string, trigger?: HTMLButtonElement) {
    itemTrigger.current = trigger ?? null;
    setSelectedId(itemId);
  }

  function closeDetails() {
    setDraft(undefined);
    setSelectedId(undefined);
  }

  function updateItem(changes: Partial<Pick<TimelineItem, "title" | "start" | "end" | "body" | "done">>) {
    if (!selected || readOnly) return;
    const updatedAt = nowIso();
    if (draft) {
      setDraft((item) => item && { ...item, ...changes, updatedAt });
      return;
    }
    onChange((current) => {
      if (!current.items.some((item) => item.id === selected.id)) return current;
      return {
        ...current,
        items: current.items.map((item) => item.id === selected.id ? { ...item, ...changes, updatedAt } : item),
      };
    });
  }

  function removeItem() {
    if (!selected) return;
    closeDetails();
    onChange((current) => ({ ...current, items: current.items.filter((item) => item.id !== selected.id) }));
  }

  return (
    <section aria-label="Timeline" className="min-w-0 max-w-2xl space-y-5">
      {!readOnly && (
        <Button ref={addButton} type="button" className="h-10 rounded-lg" onClick={() => {
          itemTrigger.current = null;
          setDraft(newTimelineItem(day ?? today));
        }}>
          <Plus aria-hidden="true" />
          Add item
        </Button>
      )}
      <TimelineCalendar items={items} month={month} selectedDay={day} onSelect={setDay} onOpen={openItem}
        onMonthChange={(next) => { setMonth(next); setDay(undefined); }} />
      {!!todayItems.length && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border bg-card px-3 py-2">
          <span className="text-sm font-semibold">Today</span>
          {todayItems.map((item) => (
            <button key={item.id} type="button" aria-haspopup="dialog"
              onClick={(event) => openItem(item.id, event.currentTarget)}
              className="flex min-h-8 min-w-0 items-center gap-1.5 rounded-lg bg-muted px-2.5 text-left text-sm hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring">
              <span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ backgroundColor: timelineEventColor(item) }} />
              <span className="wrap-anywhere">{item.title.trim() || "Untitled item"}</span>
            </button>
          ))}
        </div>
      )}
      <section aria-labelledby={`${id}-items`} className="space-y-2">
        <div className="flex min-h-9 items-center justify-between gap-2">
          <h2 id={`${id}-items`} className="text-sm font-semibold">
            {day ? `Items for ${timelineDateLabel(day)}` : "All items"}
          </h2>
          {day && <Button type="button" variant="ghost" size="sm" onClick={() => setDay(undefined)}>Show all items</Button>}
        </div>
        {visibleItems.length ? (
          <TimelineItemList items={visibleItems} lanes={data.lanes} rowId={rowId} onSelect={openItem} />
        ) : (
          <div className="rounded-xl border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
            {day ? "No items on this date." : "No timeline items yet."}
          </div>
        )}
      </section>
      {selected && (
        <PageItemSheet key={selected.id} id={`${id}-details`}
          title={draft ? "New timeline item" : readOnly ? selected.title.trim() || "Untitled item" : "Edit timeline item"}
          itemName="item" onClose={closeDetails}
          onRemove={!readOnly && !draft ? removeItem : undefined}
          onRestoreFocus={() => {
            const trigger = itemTrigger.current;
            requestAnimationFrame(() => {
              (trigger?.isConnected ? trigger : document.getElementById(rowId(selected.id)) ?? addButton.current)?.focus();
            });
          }}
          addDisabled={!!draft && !draft.title.trim()}
          onAdd={draft ? () => {
            onChange((current) => ({ ...current, items: [...current.items, { ...draft, title: draft.title.trim() }] }));
            const start = timelineDay(draft.start);
            if (!day || !timelineIncludesDay(draft, day)) {
              setMonth(start);
              if (day) setDay(todayDay(start));
            }
            closeDetails();
          } : undefined}>
          <TimelineDetails item={selected} noteUid={note.uid} readOnly={readOnly} onChange={updateItem}
            find={result?.id === selected.id ? result.find : undefined} />
        </PageItemSheet>
      )}
    </section>
  );
}
