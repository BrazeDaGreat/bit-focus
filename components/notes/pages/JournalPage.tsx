"use client";

import { CalendarPlus, ChevronRight } from "lucide-react";
import { useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { newJournalEntry, sortJournalEntries, type JournalEntry } from "@/lib/note-pages/journal";
import { docBlocks, nowIso } from "@/lib/note-pages/shared";
import { plainText } from "@/lib/notes";
import { PageItemSheet } from "./PageItemSheet";
import { PageRichText } from "./PageRichText";
import { usePageBodyFind } from "./usePageBodyFind";
import type { PageEditorProps } from "./types";

type JournalProps = PageEditorProps<"journal">;

const dateLabel = new Intl.DateTimeFormat(undefined, { dateStyle: "long" });

function formatDate(day: string) {
  return dateLabel.format(new Date(`${day}T00:00:00`));
}

export default function JournalPage(props: JournalProps) {
  return <JournalEntries key={props.revision} {...props} />;
}

function JournalEntries({ data, note, onChange, readOnly, find }: JournalProps) {
  const id = useId();
  const addButton = useRef<HTMLButtonElement>(null);
  const [selectedId, setSelectedId] = useState<string>();
  const [draft, setDraft] = useState<JournalEntry>();
  const entries = sortJournalEntries(data.entries);
  const result = usePageBodyFind(find, entries, (entry) => {
    if (draft) return false;
    setSelectedId(entry.id);
  });
  const selected = draft ?? entries.find((entry) => entry.id === selectedId);
  const rowId = (entryId: string) => `${id}-entry-${entryId}`;

  function closeDetails() {
    setDraft(undefined);
    setSelectedId(undefined);
  }

  function updateEntry(changes: Partial<Pick<JournalEntry, "date" | "title" | "body">>) {
    if (!selected || readOnly) return;
    const updatedAt = nowIso();
    if (draft) {
      setDraft((entry) => entry && { ...entry, ...changes, updatedAt });
      return;
    }
    onChange((current) => ({
      ...current,
      entries: current.entries.map((entry) => entry.id === selected.id ? { ...entry, ...changes, updatedAt } : entry),
    }));
  }

  return (
    <section aria-label="Journal entries" className="min-w-0 space-y-5">
      {!readOnly && (
        <Button ref={addButton} className="h-10 rounded-lg" onClick={() => setDraft(newJournalEntry())}>
          <CalendarPlus aria-hidden="true" /> New entry
        </Button>
      )}
      {entries.length === 0 ? (
        <div className="rounded-xl border border-dashed p-6 text-center">
          <p className="text-sm font-medium">No journal entries yet</p>
          {!readOnly && <p className="mt-1 text-sm text-muted-foreground">Start with an entry for today.</p>}
        </div>
      ) : (
        <ol className="divide-y divide-border border-y">
          {entries.map((entry) => {
            const preview = plainText(entry.body).replace(/\s+/g, " ").trim();
            const title = entry.title?.trim();
            return (
              <li key={entry.id} className="min-w-0">
                <button id={rowId(entry.id)} type="button" aria-haspopup="dialog" onClick={() => setSelectedId(entry.id)}
                  className="group flex w-full items-center justify-between gap-4 rounded-md px-3 py-4 text-left transition-colors hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-ring sm:px-4">
                  <span className="min-w-0">
                    <time dateTime={entry.date} className="block text-xs font-medium text-muted-foreground">{formatDate(entry.date)}</time>
                    {title && <span className="mt-1 block wrap-anywhere text-base font-semibold">{title}</span>}
                    {preview && <span className="mt-1 line-clamp-2 text-sm wrap-anywhere text-muted-foreground">{preview}</span>}
                    {!title && !preview && <span className="mt-1 block text-sm font-medium">Untitled entry</span>}
                  </span>
                  <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground group-hover:text-foreground" />
                </button>
              </li>
            );
          })}
        </ol>
      )}
      {selected && (
        <PageItemSheet key={selected.id} itemName="entry"
          title={draft ? "New journal entry" : readOnly ? selected.title?.trim() || "Journal entry" : "Edit journal entry"}
          description={readOnly ? formatDate(selected.date) : undefined}
          onClose={closeDetails}
          onRestoreFocus={() => (document.getElementById(rowId(selected.id)) ?? addButton.current)?.focus()}
          onRemove={!readOnly && !draft ? () => {
            onChange((current) => ({ ...current, entries: current.entries.filter((entry) => entry.id !== selected.id) }));
            closeDetails();
          } : undefined}
          addDisabled={!!draft && !draft.title?.trim() && !docBlocks(draft.body).length}
          onAdd={draft ? () => {
            onChange((current) => ({ ...current, entries: [...current.entries, { ...draft, title: draft.title?.trim() || undefined }] }));
            closeDetails();
          } : undefined}>
          {!readOnly && (
            <div className="mb-5 space-y-3">
              <Input aria-label="Entry title" value={selected.title ?? ""} placeholder="Entry title"
                className="h-11 rounded-lg text-base font-semibold" onChange={(event) => updateEntry({ title: event.currentTarget.value || undefined })} />
              <DatePicker label="Entry date" value={selected.date} onChange={(date) => updateEntry({ date })} className="w-fit min-w-40" />
            </div>
          )}
          <PageRichText value={selected.body} noteUid={note.uid} readOnly={readOnly} label="Journal entry"
            find={result?.id === selected.id ? result.find : undefined}
            placeholder="Write about your day…" className={readOnly ? undefined : "rounded-xl border bg-muted/30 focus-within:border-ring"}
            editorClassName={readOnly ? undefined : "min-h-48 px-3 py-2"} onChange={(body) => updateEntry({ body })} />
        </PageItemSheet>
      )}
    </section>
  );
}
