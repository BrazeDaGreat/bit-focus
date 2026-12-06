/**
 * Notes - Kanban Board Context
 *
 * The board owns all state (menus, drag, focus, rename, composers) and hands
 * columns and cards one API through context instead of a dozen props each.
 *
 * @fileoverview Board API shared with columns and cards.
 * @since v0.25.4
 */
"use client";

import { createContext, useContext, type DragEvent, type KeyboardEvent } from "react";
import type { MenuPoint } from "./shared";

export type MenuTarget = { kind: "card" | "column"; id: string };
export type DragItem = { type: "card" | "column"; id: string };
export type DropTarget = { type: "card"; columnId: string; index: number } | { type: "column"; index: number };

export interface BoardApi {
  readOnly: boolean;
  /** Native drag and drop is offered only to mouse and pen users. */
  canDrag: boolean;
  /** Id of the hidden keyboard instructions every card points at. */
  hintId: string;
  tabbableCardId: string | null;
  freshCardId: string | null;
  dragging: DragItem | null;
  drop: DropTarget | null;
  menuTarget: MenuTarget | null;
  renamingColumnId: string | null;
  composerColumnId: string | null;

  openCard(id: string): void;
  openMenu(target: MenuTarget, point: MenuPoint, origin: Element | null): void;
  setActiveCard(id: string): void;
  cardKeyDown(event: KeyboardEvent<HTMLElement>, cardId: string): void;
  columnKeyDown(event: KeyboardEvent<HTMLElement>, columnId: string): void;
  dragStart(event: DragEvent<HTMLElement>, item: DragItem): void;
  dragEnd(): void;
  dragOver(event: DragEvent<HTMLElement>, columnId: string, section: HTMLElement): void;
  dropOn(event: DragEvent<HTMLElement>): void;
  startRename(columnId: string): void;
  /** `title` null cancels; `refocus` returns focus to the column name (keyboard exits only). */
  finishRename(columnId: string, title: string | null, refocus: boolean): void;
  setComposer(columnId: string | null, refocus?: boolean): void;
  addCards(columnId: string, titles: string[], options?: { top?: boolean; open?: boolean }): void;
  toggleCollapsed(columnId: string): void;
}

export const BoardContext = createContext<BoardApi | null>(null);

export function useBoard(): BoardApi {
  const board = useContext(BoardContext);
  if (!board) throw new Error("useBoard must be used inside a kanban board");
  return board;
}
