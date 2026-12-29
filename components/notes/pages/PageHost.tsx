/**
 * Notes - Structured Page Host
 *
 * Loads a structured page body (journal, timeline, canvas, kanban), hands its
 * editor typed data, and saves what comes back. Saving mirrors `NoteEditor`:
 * serialized writes so a late save never overwrites newer edits, a 600 ms
 * debounce, a localStorage draft replayed after a crash or reload, and a final
 * flush when the tab hides or the page closes. Bodies replaced from outside
 * (sync, history restore) are accepted only while nothing is waiting to save.
 *
 * A body this build cannot read (a newer schema, another kind) is shown as a
 * notice and never written over.
 *
 * @fileoverview Persistence wrapper around structured page editors.
 * @since v0.25.4
 */
"use client";

import { useCallback, useEffect, useRef, useState, type JSX, type MutableRefObject } from "react";
import { toast } from "sonner";
import { useNotes } from "@/hooks/useNotes";
import type { SaveStatus } from "@/components/SaveStatusIndicator";
import type { NoteFindRequest } from "../editor/search-highlight";
import type { Note } from "@/lib/notes";
import {
  readPageContent, serializePage, PAGE_KIND_META,
  type PageData, type PageDataByKind, type StructuredPageKind,
} from "@/lib/note-pages/registry";
import { PAGE_EDITORS } from "./registry";
import type { PageDataUpdate, PageEditorProps } from "./types";

export interface PageHostProps {
  note: Note;
  kind: StructuredPageKind;
  readOnly?: boolean;
  /** Receives a function that saves edits still waiting on autosave. */
  flushRef?: MutableRefObject<(() => Promise<void>) | null>;
  onStatusChange?: (status: SaveStatus) => void;
  find?: NoteFindRequest;
}

const draftKeyFor = (uid?: string) => `bitfocus.notes.bodyDraft.${uid}`;

function readDraft(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}

function clearDraft(key: string, content: string) {
  try { if (localStorage.getItem(key) === content) localStorage.removeItem(key); } catch { /* Private mode. */ }
}

export function PageHost({ note, kind, readOnly = false, flushRef, onStatusChange, find }: PageHostProps): JSX.Element {
  const draftKey = draftKeyFor(note.uid);
  const callbacks = useRef({ onStatusChange });
  callbacks.current = { onStatusChange };
  const currentNote = useRef(note); currentNote.current = note;

  // A draft newer than the stored body wins, if it still reads as this kind.
  const [initial] = useState(() => {
    const stored = readPageContent(kind, note.content);
    if (stored.status === "invalid") return { ...stored, recovered: null };
    const draft = readOnly ? null : readDraft(draftKey);
    const fromDraft = draft != null ? readPageContent(kind, draft) : null;
    if (fromDraft?.status === "ok") return { ...fromDraft, recovered: draft };
    return { ...stored, recovered: null };
  });
  const [data, setData] = useState<PageData>(initial.data);
  const [revision, setRevision] = useState(0);
  const [invalid, setInvalid] = useState(initial.status === "invalid");
  const latest = useRef<PageData>(initial.data);
  const pending = useRef<string | null>(initial.recovered);
  const saved = useRef(note.content || "");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inFlight = useRef<Promise<void> | null>(null);
  const status = useRef<SaveStatus | null>(null);
  const locked = readOnly || invalid;

  const reportStatus = useCallback((next: SaveStatus) => {
    if (status.current === next) return;
    status.current = next; callbacks.current.onStatusChange?.(next);
  }, []);

  const flush = useCallback((): Promise<void> => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (inFlight.current) return inFlight.current;
    if (pending.current === null) return Promise.resolve();
    const save = async () => {
      while (pending.current !== null) {
        const content = pending.current;
        pending.current = null;
        if (content === saved.current) { clearDraft(draftKey, content); continue; }
        // A failed save stays on screen until one succeeds.
        if (status.current !== "error") reportStatus("saving");
        try {
          if (currentNote.current.id == null) throw new Error("Page is not stored yet");
          await useNotes.getState().saveContent(currentNote.current.id, content);
          saved.current = content;
          clearDraft(draftKey, content);
        } catch {
          pending.current ??= content;
          reportStatus("error");
          toast.error("Could not save this page. Your changes are still here.");
          return;
        }
      }
      reportStatus("saved");
    };
    inFlight.current = save().finally(() => { inFlight.current = null; });
    return inFlight.current;
  }, [draftKey, reportStatus]);

  const onChange = useCallback((next: PageDataUpdate<PageData>) => {
    if (locked) return;
    const value = typeof next === "function" ? next(latest.current) : next;
    if (value === latest.current) return;
    latest.current = value;
    setData(value);
    pending.current = serializePage(value);
    try { localStorage.setItem(draftKey, pending.current); } catch { /* Autosave still works when storage is full. */ }
    if (status.current !== "error") reportStatus("saving");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { void flush(); }, 600);
  }, [draftKey, flush, locked, reportStatus]);

  useEffect(() => {
    if (flushRef) flushRef.current = flush;
    return () => { if (flushRef) flushRef.current = null; };
  }, [flush, flushRef]);
  useEffect(() => {
    if (initial.recovered === null) reportStatus("saved");
    else void flush();
  }, [flush, initial.recovered, reportStatus]);

  // Another device or a history restore replaced the body.
  useEffect(() => {
    if (note.content === saved.current || pending.current !== null || inFlight.current) return;
    saved.current = note.content || "";
    const next = readPageContent(kind, note.content);
    setInvalid(next.status === "invalid");
    latest.current = next.data;
    setData(next.data);
    setRevision((current) => current + 1);
  }, [kind, note.content]);

  useEffect(() => {
    const hidden = () => { if (document.visibilityState === "hidden") void flush(); };
    const pagehide = () => { void flush(); };
    document.addEventListener("visibilitychange", hidden); window.addEventListener("pagehide", pagehide);
    return () => {
      document.removeEventListener("visibilitychange", hidden); window.removeEventListener("pagehide", pagehide);
      void flush();
    };
  }, [flush]);

  if (invalid) return <div className="rounded-xl bg-muted/40 p-5">
    <p className="text-sm font-medium">This {PAGE_KIND_META[kind].label.toLowerCase()} can&apos;t be opened here</p>
    <p className="mt-1 text-xs text-muted-foreground">It was saved by a newer version of BIT Focus or its data is damaged. Update the app, or restore an earlier version from History.</p>
  </div>;

  const { Editor } = PAGE_EDITORS[kind] as unknown as { Editor: (props: PageEditorProps<StructuredPageKind>) => JSX.Element };
  return <div
    className="min-w-0"
    onKeyDown={(event) => {
      if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === "s") { event.preventDefault(); void flush(); }
    }}
  >
    <Editor note={note} data={data as PageDataByKind[StructuredPageKind]} onChange={onChange as PageEditorProps<StructuredPageKind>["onChange"]}
      readOnly={locked} flush={flush} revision={revision} find={find} />
  </div>;
}
