/**
 * Journal page: dated entries, each a full rich-text body.
 *
 * @fileoverview Journal data schema. Owned by the journal follow-up; changes
 * must stay backward compatible (add optional fields, or bump `v` and migrate
 * in `normalize`).
 * @since v0.25.4
 */

import {
  compact, doc, docBlocks, emptyRichDoc, heading, isRecord, nowIso, readDay, readId, readIso, readNumber,
  readOptionalString, readRichDoc, readStringList, todayDay,
  type PageEnvelope, type PageSchema, type RichDoc,
} from "./shared";

export interface JournalEntry {
  id: string;
  /** Local calendar day the entry belongs to, `YYYY-MM-DD`. Several entries may share a day. */
  date: string;
  /** Optional heading shown beside the date. */
  title?: string;
  /** 1 (low) to 5 (high), when the writer rates the day. */
  mood?: 1 | 2 | 3 | 4 | 5;
  tags?: string[];
  body: RichDoc;
  /** ISO timestamps. */
  createdAt: string;
  updatedAt: string;
}

export interface JournalData extends PageEnvelope<"journal"> {
  v: 1;
  /** Stored in any order; display sorts with `sortJournalEntries`. */
  entries: JournalEntry[];
}

/** Newest day first, then newest entry first within a day. */
export function sortJournalEntries(entries: readonly JournalEntry[]): JournalEntry[] {
  return [...entries].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
}

export function newJournalEntry(date = todayDay()): JournalEntry {
  const now = nowIso();
  return { id: crypto.randomUUID(), date, body: emptyRichDoc(), createdAt: now, updatedAt: now };
}

function readEntry(raw: unknown): JournalEntry | null {
  if (!isRecord(raw)) return null;
  const createdAt = readIso(raw.createdAt);
  const mood = Math.round(readNumber(raw.mood, 0));
  const tags = readStringList(raw.tags);
  return compact({
    id: readId(raw.id),
    date: readDay(raw.date) ?? todayDay(new Date(createdAt)),
    title: readOptionalString(raw.title),
    mood: mood >= 1 && mood <= 5 ? mood as JournalEntry["mood"] : undefined,
    tags: tags.length ? tags : undefined,
    body: readRichDoc(raw.body),
    createdAt,
    updatedAt: readIso(raw.updatedAt, createdAt),
  });
}

export const journalSchema: PageSchema<"journal", JournalData> = {
  kind: "journal",
  version: 1,
  empty: () => ({ kind: "journal", v: 1, entries: [] }),
  normalize(raw) {
    const source = isRecord(raw) && Array.isArray(raw.entries) ? raw.entries : [];
    const seen = new Set<string>();
    const entries = source.flatMap((item) => {
      const entry = readEntry(item);
      if (!entry) return [];
      if (seen.has(entry.id)) entry.id = crypto.randomUUID();
      seen.add(entry.id);
      return [entry];
    });
    return { kind: "journal", v: 1, entries };
  },
  toDoc: (data) => doc(sortJournalEntries(data.entries).flatMap((entry) => [
    heading(2, entry.title ? `${entry.date} · ${entry.title}` : entry.date),
    ...docBlocks(entry.body),
  ])),
};
