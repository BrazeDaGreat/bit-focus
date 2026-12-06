/**
 * Notes - Kanban Board Operations
 *
 * Pure updaters over `KanbanData`. Each returns a new board (or the same
 * object when nothing changed, so the page host skips the save) and never
 * mutates its input. The editor passes them to `onChange` as updaters so a
 * burst of edits always applies to the latest board.
 *
 * @fileoverview Immutable kanban card and column edits.
 * @since v0.25.4
 */

import {
  newKanbanCard, newKanbanColumn, type KanbanCard, type KanbanColumn, type KanbanData,
} from "@/lib/note-pages/kanban";
import { compact, nowIso } from "@/lib/note-pages/registry";

export interface CardPlace { column: KanbanColumn; columnIndex: number; index: number }

export function findCard(data: KanbanData, cardId: string): CardPlace | null {
  for (let columnIndex = 0; columnIndex < data.columns.length; columnIndex++) {
    const column = data.columns[columnIndex];
    const index = column.cardIds.indexOf(cardId);
    if (index >= 0) return { column, columnIndex, index };
  }
  return null;
}

const clamp = (value: number, max: number) => Math.max(0, Math.min(value, max));

function insertAt<T>(list: T[], index: number, item: T): T[] {
  const next = list.slice();
  next.splice(clamp(index, list.length), 0, item);
  return next;
}

function withColumn(data: KanbanData, columnId: string, update: (column: KanbanColumn) => KanbanColumn): KanbanData {
  return { ...data, columns: data.columns.map((column) => column.id === columnId ? update(column) : column) };
}

/** Add a card to a column at `index` (end when omitted). */
export function addCard(data: KanbanData, columnId: string, title: string, index?: number): { data: KanbanData; card: KanbanCard } {
  const card = newKanbanCard(title);
  const column = data.columns.find((item) => item.id === columnId) ?? data.columns[0];
  if (!column) {
    const created = { ...newKanbanColumn("Inbox"), cardIds: [card.id] };
    return { card, data: { ...data, columns: [created], cards: { ...data.cards, [card.id]: card } } };
  }
  return {
    card,
    data: {
      ...withColumn(data, column.id, (item) => ({ ...item, cardIds: insertAt(item.cardIds, index ?? item.cardIds.length, card.id) })),
      cards: { ...data.cards, [card.id]: card },
    },
  };
}

export type CardPatch = Partial<Omit<KanbanCard, "id" | "createdAt" | "updatedAt">>;

/** Merge fields into a card. `undefined` clears an optional field. */
export function updateCard(data: KanbanData, cardId: string, patch: CardPatch): KanbanData {
  const card = data.cards[cardId];
  if (!card) return data;
  return { ...data, cards: { ...data.cards, [cardId]: compact({ ...card, ...patch, updatedAt: nowIso() }) } };
}

/**
 * Move a card to `toIndex` of a column. The index counts the destination list
 * without the moved card, so "same column, same index" is a no-op.
 */
export function moveCard(data: KanbanData, cardId: string, toColumnId: string, toIndex: number): KanbanData {
  const from = findCard(data, cardId);
  const target = data.columns.find((column) => column.id === toColumnId);
  if (!from || !target) return data;
  const sameColumn = from.column.id === toColumnId;
  const base = target.cardIds.filter((id) => id !== cardId);
  const index = clamp(toIndex, base.length);
  if (sameColumn && index === from.index) return data;
  return {
    ...data,
    columns: data.columns.map((column) => {
      if (column.id === toColumnId) return { ...column, cardIds: insertAt(base, index, cardId) };
      if (column.id === from.column.id) return { ...column, cardIds: column.cardIds.filter((id) => id !== cardId) };
      return column;
    }),
  };
}

export interface RemovedCard { card: KanbanCard; columnId: string; index: number }

export function removeCard(data: KanbanData, cardId: string): { data: KanbanData; removed: RemovedCard | null } {
  const place = findCard(data, cardId);
  const card = data.cards[cardId];
  if (!place || !card) return { data, removed: null };
  const cards = { ...data.cards };
  delete cards[cardId];
  return {
    removed: { card, columnId: place.column.id, index: place.index },
    data: { ...withColumn(data, place.column.id, (column) => ({ ...column, cardIds: column.cardIds.filter((id) => id !== cardId) })), cards },
  };
}

/** Undo a removal. Falls back to the first column if its column is gone. */
export function restoreCard(data: KanbanData, removed: RemovedCard): KanbanData {
  if (data.cards[removed.card.id]) return data;
  const column = data.columns.find((item) => item.id === removed.columnId) ?? data.columns[0];
  const cards = { ...data.cards, [removed.card.id]: removed.card };
  if (!column) return { ...data, cards, columns: [{ ...newKanbanColumn("Inbox"), cardIds: [removed.card.id] }] };
  return { ...withColumn(data, column.id, (item) => ({ ...item, cardIds: insertAt(item.cardIds, removed.index, removed.card.id) })), cards };
}

/** Copy a card, body included, right below the original. */
export function duplicateCard(data: KanbanData, cardId: string): { data: KanbanData; card: KanbanCard | null } {
  const place = findCard(data, cardId);
  const source = data.cards[cardId];
  if (!place || !source) return { data, card: null };
  const fresh = newKanbanCard();
  const card: KanbanCard = {
    ...structuredClone(source), id: fresh.id, title: source.title ? `${source.title} (copy)` : "",
    createdAt: fresh.createdAt, updatedAt: fresh.updatedAt,
  };
  return {
    card,
    data: {
      ...withColumn(data, place.column.id, (column) => ({ ...column, cardIds: insertAt(column.cardIds, place.index + 1, card.id) })),
      cards: { ...data.cards, [card.id]: card },
    },
  };
}

export function addColumn(data: KanbanData, title: string, index = data.columns.length): { data: KanbanData; column: KanbanColumn } {
  const column = newKanbanColumn(title);
  return { column, data: { ...data, columns: insertAt(data.columns, index, column) } };
}

export type ColumnPatch = Partial<Omit<KanbanColumn, "id" | "cardIds">>;

export function updateColumn(data: KanbanData, columnId: string, patch: ColumnPatch): KanbanData {
  if (!data.columns.some((column) => column.id === columnId)) return data;
  return withColumn(data, columnId, (column) => compact({ ...column, ...patch }));
}

/** Move a column to `toIndex`, counted without the moved column. */
export function moveColumn(data: KanbanData, columnId: string, toIndex: number): KanbanData {
  const from = data.columns.findIndex((column) => column.id === columnId);
  if (from < 0) return data;
  const rest = data.columns.filter((column) => column.id !== columnId);
  const index = clamp(toIndex, rest.length);
  if (index === from) return data;
  return { ...data, columns: insertAt(rest, index, data.columns[from]) };
}

export interface RemovedColumn { column: KanbanColumn; index: number; cards: KanbanCard[] }

/** Delete a column and the cards in it. */
export function removeColumn(data: KanbanData, columnId: string): { data: KanbanData; removed: RemovedColumn | null } {
  const index = data.columns.findIndex((column) => column.id === columnId);
  if (index < 0) return { data, removed: null };
  const column = data.columns[index];
  const cards = { ...data.cards };
  const removedCards = column.cardIds.flatMap((id) => {
    const card = cards[id];
    delete cards[id];
    return card ? [card] : [];
  });
  return {
    removed: { column, index, cards: removedCards },
    data: { ...data, columns: data.columns.filter((item) => item.id !== columnId), cards },
  };
}

/** Undo a column removal, skipping cards that came back some other way. */
export function restoreColumn(data: KanbanData, removed: RemovedColumn): KanbanData {
  if (data.columns.some((column) => column.id === removed.column.id)) return data;
  const cards = { ...data.cards };
  const cardIds = removed.cards.filter((card) => !cards[card.id]).map((card) => {
    cards[card.id] = card;
    return card.id;
  });
  return { ...data, cards, columns: insertAt(data.columns, removed.index, { ...removed.column, cardIds }) };
}
