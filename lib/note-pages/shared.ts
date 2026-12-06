/**
 * Note Pages - Shared Schema Primitives
 *
 * Every structured page kind (journal, timeline, canvas, kanban) stores its
 * body as one JSON object in `Note.content`. These are the building blocks
 * their schemas share: the rich-text document type, tolerant field readers
 * that repair rows instead of throwing, and tiny Tiptap builders for the
 * readable `toDoc` flattening used by export, share, search, and backlinks.
 *
 * Nothing here may import `lib/notes` at runtime: `lib/notes` imports the page
 * registry to read structured bodies, and a cycle would break module init.
 *
 * @fileoverview Shared types and normalizers for structured page bodies.
 * @since v0.25.4
 */

import type { JSONContent } from "@tiptap/core";

/** The page kinds a note can be. `note` is the classic rich-text page. */
export const NOTE_PAGE_KINDS = ["note", "journal", "timeline", "canvas", "kanban"] as const;
export type NotePageKind = (typeof NOTE_PAGE_KINDS)[number];
/** Kinds whose body is a structured JSON envelope rather than a Tiptap doc. */
export type StructuredPageKind = Exclude<NotePageKind, "note">;

/**
 * A full Tiptap document (`{ type: "doc", content: [...] }`) using the same
 * schema as note pages: images (by asset uid), page links, math, tables, etc.
 */
export type RichDoc = JSONContent;

/** Named accent colors. Editors map them to theme tokens; never store raw hex. */
export const PAGE_COLORS = ["default", "gray", "red", "orange", "yellow", "green", "blue", "purple", "pink"] as const;
export type PageColor = (typeof PAGE_COLORS)[number];

/** Fields every structured body carries so a stored string describes itself. */
export interface PageEnvelope<K extends StructuredPageKind> {
  kind: K;
  /** Schema version of this kind's data. Bump and migrate in `normalize`. */
  v: number;
}

/** Pure, framework-free description of one structured kind. */
export interface PageSchema<K extends StructuredPageKind, D extends PageEnvelope<StructuredPageKind>> {
  kind: K;
  /** Current schema version written by `empty` and `normalize`. */
  version: number;
  /** A fresh body for a newly created page. */
  empty(): D;
  /**
   * Repair any parsed JSON into valid data. Never throws and never drops user
   * content it can recognise: unknown extra fields are dropped, broken
   * references are repaired, missing ids are minted.
   */
  normalize(raw: unknown): D;
  /**
   * A readable Tiptap doc of the whole page. Used for PDF export, share links,
   * search, backlinks (include `noteLink` nodes), asset discovery (include
   * `noteImage` nodes for every referenced asset uid), AI context, and history
   * previews. Must be deterministic and must not mutate `data`.
   */
  toDoc(data: D): RichDoc;
}

export const emptyRichDoc = (): RichDoc => ({ type: "doc", content: [{ type: "paragraph" }] });

/** A unique id for an entry, card, node, etc. */
export const newPageId = (): string => crypto.randomUUID();

export const nowIso = (): string => new Date().toISOString();

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function readString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

export function readOptionalString(value: unknown): string | undefined {
  return typeof value === "string" && value ? value : undefined;
}

export function readNumber(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

export function readId(value: unknown): string {
  return typeof value === "string" && value ? value : newPageId();
}

/** An ISO timestamp, or `fallback` when the value is missing or unparsable. */
export function readIso(value: unknown, fallback: string = nowIso()): string {
  return typeof value === "string" && Number.isFinite(new Date(value).getTime()) ? value : fallback;
}

/** A local calendar day `YYYY-MM-DD`, or undefined. */
export function readDay(value: unknown): string | undefined {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(new Date(`${value}T00:00:00`).getTime())
    ? value : undefined;
}

/** Today as a local calendar day `YYYY-MM-DD`. */
export function todayDay(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function readColor(value: unknown): PageColor | undefined {
  return typeof value === "string" && (PAGE_COLORS as readonly string[]).includes(value) ? value as PageColor : undefined;
}

export function readStringList(value: unknown): string[] {
  return Array.isArray(value) ? [...new Set(value.filter((item): item is string => typeof item === "string" && !!item.trim()))] : [];
}

/** A Tiptap doc, or an empty one. Legacy plain strings become paragraphs. */
export function readRichDoc(value: unknown): RichDoc {
  if (isRecord(value) && value.type === "doc") {
    return Array.isArray(value.content) && value.content.length ? value as RichDoc : emptyRichDoc();
  }
  if (typeof value === "string" && value.trim()) return { type: "doc", content: value.split(/\r?\n/).map(paragraph) };
  return emptyRichDoc();
}

/** Drop optional keys whose value is undefined so serialized bodies stay small. */
export function compact<T extends object>(value: T): T {
  return Object.fromEntries(Object.entries(value).filter(([, item]) => item !== undefined)) as T;
}

/* ---- Builders for `toDoc` ---- */

export function paragraph(text?: string): JSONContent {
  return { type: "paragraph", ...(text ? { content: [{ type: "text", text }] } : {}) };
}

export function heading(level: 1 | 2 | 3, text: string): JSONContent {
  return { type: "heading", attrs: { level }, ...(text ? { content: [{ type: "text", text }] } : {}) };
}

/** Block nodes of a rich doc, minus a lone empty paragraph. */
export function docBlocks(doc: RichDoc | undefined): JSONContent[] {
  const blocks = doc?.content ?? [];
  if (blocks.length === 1 && blocks[0].type === "paragraph" && !blocks[0].content?.length) return [];
  return blocks;
}

export function noteLinkNode(uid: string, title?: string): JSONContent {
  return { type: "noteLink", attrs: { uid, title: title ?? "" } };
}

export function noteImageNode(asset: string, alt?: string): JSONContent {
  return { type: "noteImage", attrs: { asset, alt: alt ?? "" } };
}

export function doc(content: JSONContent[]): RichDoc {
  return { type: "doc", content: content.length ? content : [paragraph()] };
}
