/**
 * Kanban page: ordered columns of cards. Each card is note-like: a title, an
 * optional icon and cover image, labels, a due day, and a full rich-text body
 * with the same blocks a note page has (images, page links, math, tables...).
 *
 * Cards live in a map keyed by id; columns own the order. Normalize repairs
 * the two so a card is in exactly one column and never silently lost.
 *
 * @fileoverview Kanban data schema. Owned by the kanban follow-up; changes
 * must stay backward compatible (add optional fields, or bump `v` and migrate
 * in `normalize`).
 * @since v0.25.4
 */

import {
  compact, doc, docBlocks, emptyRichDoc, heading, isRecord, noteImageNode, nowIso, paragraph, readColor,
  readDay, readId, readIso, readNumber, readOptionalString, readRichDoc, readString, readStringList,
  type PageColor, type PageEnvelope, type PageSchema, type RichDoc,
} from "./shared";

export interface KanbanCard {
  id: string;
  title: string;
  /** Lucide icon name, same picker as pages. */
  icon?: string;
  /** Asset uid (in `noteAssets`, owned by this page) shown above the title. */
  cover?: string;
  color?: PageColor;
  labels?: string[];
  /** Local day `YYYY-MM-DD`. */
  due?: string;
  done?: boolean;
  /** Full note-like body. */
  body: RichDoc;
  createdAt: string;
  updatedAt: string;
}

export interface KanbanColumn {
  id: string;
  title: string;
  color?: PageColor;
  /** Card order, top to bottom. Every id resolves in `KanbanData.cards`. */
  cardIds: string[];
  collapsed?: boolean;
  /** Soft work-in-progress limit; display only. */
  limit?: number;
}

export interface KanbanData extends PageEnvelope<"kanban"> {
  v: 1;
  columns: KanbanColumn[];
  cards: Record<string, KanbanCard>;
}

export function newKanbanCard(title = ""): KanbanCard {
  const now = nowIso();
  return { id: crypto.randomUUID(), title, body: emptyRichDoc(), createdAt: now, updatedAt: now };
}

export function newKanbanColumn(title = ""): KanbanColumn {
  return { id: crypto.randomUUID(), title, cardIds: [] };
}

function readCard(id: string, raw: Record<string, unknown>): KanbanCard {
  const createdAt = readIso(raw.createdAt);
  const labels = readStringList(raw.labels);
  return compact({
    id,
    title: readString(raw.title),
    icon: readOptionalString(raw.icon),
    cover: readOptionalString(raw.cover),
    color: readColor(raw.color),
    labels: labels.length ? labels : undefined,
    due: readDay(raw.due),
    done: raw.done === true ? true : undefined,
    body: readRichDoc(raw.body),
    createdAt,
    updatedAt: readIso(raw.updatedAt, createdAt),
  });
}

export const kanbanSchema: PageSchema<"kanban", KanbanData> = {
  kind: "kanban",
  version: 1,
  empty: () => ({
    kind: "kanban", v: 1,
    // An idea pipeline: capture fast into Inbox, then pull work forward.
    columns: [
      newKanbanColumn("Inbox"), newKanbanColumn("Exploring"), newKanbanColumn("Next up"),
      { ...newKanbanColumn("Done"), color: "green" },
    ],
    cards: {},
  }),
  normalize(raw) {
    const record = isRecord(raw) ? raw : {};
    const cards: Record<string, KanbanCard> = {};
    if (isRecord(record.cards)) {
      for (const [key, value] of Object.entries(record.cards)) {
        if (!isRecord(value)) continue;
        const id = typeof value.id === "string" && value.id ? value.id : key;
        if (!cards[id]) cards[id] = readCard(id, value);
      }
    }
    const placed = new Set<string>();
    const columnIds = new Set<string>();
    const columns = (Array.isArray(record.columns) ? record.columns : []).flatMap((column): KanbanColumn[] => {
      if (!isRecord(column)) return [];
      let id = readId(column.id);
      if (columnIds.has(id)) id = crypto.randomUUID();
      columnIds.add(id);
      // A card listed twice stays in the first column that lists it.
      const cardIds = readStringList(column.cardIds).filter((cardId) => cards[cardId] && !placed.has(cardId));
      cardIds.forEach((cardId) => placed.add(cardId));
      const limit = Math.trunc(readNumber(column.limit, 0));
      return [compact({
        id, title: readString(column.title), color: readColor(column.color), cardIds,
        collapsed: column.collapsed === true ? true : undefined, limit: limit > 0 ? limit : undefined,
      })];
    });
    const orphans = Object.keys(cards).filter((id) => !placed.has(id));
    if (orphans.length) {
      if (!columns.length) columns.push(newKanbanColumn("Inbox"));
      columns[0].cardIds.push(...orphans);
    }
    return { kind: "kanban", v: 1, columns, cards };
  },
  toDoc: (data) => doc(data.columns.flatMap((column) => [
    heading(2, column.title || "Untitled column"),
    ...column.cardIds.flatMap((id) => {
      const card = data.cards[id];
      if (!card) return [];
      const meta = [card.due && `Due ${card.due}`, ...(card.labels ?? [])].filter(Boolean).join(" · ");
      return [
        heading(3, `${card.done ? "✓ " : ""}${card.title || "Untitled card"}`),
        ...(card.cover ? [noteImageNode(card.cover)] : []),
        ...(meta ? [paragraph(meta)] : []),
        ...docBlocks(card.body),
      ];
    }),
  ])),
};
