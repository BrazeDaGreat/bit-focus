/**
 * Note Pages - Kind Registry
 *
 * A page's kind lives on the row (`Note.kind`; absent means `note`). Classic
 * notes keep a Tiptap doc in `content`. Every other kind keeps one JSON object
 * there whose `kind` and `v` fields describe it, so page history, sync
 * conflict snapshots, templates, and copies all keep working on a plain string.
 *
 * Readers that only understand documents (export, share, search, backlinks,
 * AI, backup checks) go through `parseNoteContent`, which flattens structured
 * bodies with the kind's `toDoc`.
 *
 * Adding a kind: add it to `NOTE_PAGE_KINDS`, write `lib/note-pages/<kind>.ts`
 * with a `PageSchema`, register it in `PAGE_SCHEMAS` and `PAGE_KIND_META`,
 * then register its editor in `components/notes/pages/registry.tsx`.
 *
 * @fileoverview Page kind metadata, envelope detection, and (de)serialization.
 * @since v0.25.4
 */

import type { JSONContent } from "@tiptap/core";
import { canvasSchema, type CanvasData } from "./canvas";
import { journalSchema, type JournalData } from "./journal";
import { kanbanSchema, type KanbanData } from "./kanban";
import { NOTE_PAGE_KINDS, isRecord, type NotePageKind, type PageSchema, type StructuredPageKind } from "./shared";
import { timelineSchema, type TimelineData } from "./timeline";

export * from "./shared";

/** Data type stored in `content` for each structured kind. */
export interface PageDataByKind {
  journal: JournalData;
  timeline: TimelineData;
  canvas: CanvasData;
  kanban: KanbanData;
}
export type PageData = PageDataByKind[StructuredPageKind];

export const PAGE_SCHEMAS: { [K in StructuredPageKind]: PageSchema<K, PageDataByKind[K]> } = {
  journal: journalSchema,
  timeline: timelineSchema,
  canvas: canvasSchema,
  kanban: kanbanSchema,
};

export interface PageKindMeta {
  label: string;
  /** One line for the creation menu. */
  description: string;
  /** Lucide icon name used when a page has not picked its own icon. */
  icon: string;
}

export const PAGE_KIND_META: Record<NotePageKind, PageKindMeta> = {
  note: { label: "Note", description: "Free-form writing with rich blocks", icon: "FileText" },
  journal: { label: "Journal", description: "Dated entries, newest first", icon: "NotebookPen" },
  timeline: { label: "Timeline", description: "Events and spans along dates", icon: "ChartGantt" },
  canvas: { label: "Canvas", description: "Cards and links on an open board", icon: "Workflow" },
  kanban: { label: "Kanban", description: "Cards moving through columns", icon: "SquareKanban" },
};

export function isNotePageKind(value: unknown): value is NotePageKind {
  return typeof value === "string" && (NOTE_PAGE_KINDS as readonly string[]).includes(value);
}

export function isStructuredKind(kind: NotePageKind): kind is StructuredPageKind {
  return kind !== "note";
}

/**
 * The kind of a page row. Rows without a kind are notes. Returns null for a
 * kind this build does not know (written by a newer version), which callers
 * must open read-only so it is never overwritten.
 */
export function resolveNoteKind(note: { kind?: unknown }): NotePageKind | null {
  if (note.kind == null || note.kind === "") return "note";
  return isNotePageKind(note.kind) ? note.kind : null;
}

/** The structured envelope in a stored body, or null when it is not one. */
export function detectPageEnvelope(content: string | null | undefined): { kind: StructuredPageKind; raw: Record<string, unknown> } | null {
  const text = (content ?? "").trim();
  if (!text.startsWith("{")) return null;
  try {
    const raw: unknown = JSON.parse(text);
    if (isRecord(raw) && raw.type !== "doc" && typeof raw.v === "number" && isNotePageKind(raw.kind) && isStructuredKind(raw.kind))
      return { kind: raw.kind, raw };
  } catch { /* Not JSON. */ }
  return null;
}

export type PageReadStatus = "ok" | "empty" | "invalid";

/**
 * Read a stored body as `kind`. Empty bodies give the kind's starter data.
 * `invalid` means the string holds something else (another kind, a Tiptap
 * doc, malformed JSON, or a newer schema version); the host shows it
 * read-only instead of overwriting it.
 */
export function readPageContent<K extends StructuredPageKind>(kind: K, content: string | null | undefined): { data: PageDataByKind[K]; status: PageReadStatus } {
  const schema = PAGE_SCHEMAS[kind] as PageSchema<K, PageDataByKind[K]>;
  if (!(content ?? "").trim()) return { data: schema.empty(), status: "empty" };
  const envelope = detectPageEnvelope(content);
  if (!envelope || envelope.kind !== kind || (envelope.raw.v as number) > schema.version)
    return { data: schema.empty(), status: "invalid" };
  return { data: schema.normalize(envelope.raw), status: "ok" };
}

export function serializePage(data: PageData): string {
  return JSON.stringify(data);
}

/** Initial `content` for a new page of `kind`. Notes start empty, as before. */
export function emptyPageContent(kind: NotePageKind): string {
  return isStructuredKind(kind) ? serializePage(PAGE_SCHEMAS[kind].empty()) : "";
}

/** Readable Tiptap doc for a structured body, or null if `content` is not one. */
export function pageEnvelopeDoc(content: string | null | undefined): JSONContent | null {
  const envelope = detectPageEnvelope(content);
  if (!envelope) return null;
  const schema = PAGE_SCHEMAS[envelope.kind] as PageSchema<StructuredPageKind, PageData>;
  return schema.toDoc(schema.normalize(envelope.raw));
}
