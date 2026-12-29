/**
 * Notes - Kanban Page Editor
 *
 * An idea board: a capture line on top files thoughts into a column, columns
 * hold cards in order, and any card opens as a full note in a side panel.
 *
 * Every action has more than one way in. Mouse and pen users drag cards and
 * column headers; touch users long-press for the same menu a right-click or
 * the "more" button opens; keyboard users move focus with the arrow keys,
 * move cards and columns with Alt+arrows, and reach the menu with Shift+F10
 * or the Menu key. Moves are announced to screen readers.
 *
 * Only ephemeral UI state lives here. Every edit goes through `onChange` as an
 * updater from `./kanban/ops`, so the page host autosaves the latest board.
 *
 * @fileoverview Kanban page editor.
 * @since v0.25.4
 */
"use client";

import { Fragment, useEffect, useId, useMemo, useRef, useState, type JSX } from "react";
import { toast } from "sonner";
import {
  ArrowDown, ArrowDownToLine, ArrowLeft, ArrowRight, ArrowUp, ArrowUpToLine, Check, ChevronsLeftRight, Copy,
  FolderInput, Gauge, Palette, Pencil, Plus, SquareArrowOutUpRight, Trash2,
} from "lucide-react";
import {
  DropdownMenuItem, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuShortcut,
  DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger,
} from "@/components/ui/dropdown-menu";
import type { PageColor } from "@/lib/note-pages/registry";
import { BoardContext, type BoardApi, type DragItem, type DropTarget, type MenuTarget } from "./kanban/context";
import { CardPanel } from "./kanban/CardPanel";
import { cardTitle } from "./kanban/KanbanCardView";
import { KanbanColumnView, columnTitle } from "./kanban/KanbanColumnView";
import {
  addCard, addColumn, duplicateCard, findCard, moveCard, moveColumn, removeCard, removeColumn, restoreCard,
  restoreColumn, updateCard, updateColumn, type RemovedCard, type RemovedColumn,
} from "./kanban/ops";
import { QuickCapture } from "./kanban/QuickCapture";
import {
  COLORS, COLOR_LABEL, ColorDot, PointMenu, isTypingTarget, pointBelow, storedColor, useFinePointer, type MenuPoint,
} from "./kanban/shared";
import type { PageEditorProps } from "./types";
import { usePageBodyFind } from "./usePageBodyFind";

const LIMITS = [3, 5, 8, 12];
const SUB_CONTENT = "min-w-44 rounded-xl shadow-xs";

type FocusTarget = { kind: "card" | "column"; id: string };

export default function KanbanPage({ note, data, onChange, readOnly, flush, revision, find }: PageEditorProps<"kanban">): JSX.Element {
  const hintId = useId();
  const root = useRef<HTMLDivElement>(null);
  const captureInput = useRef<HTMLInputElement>(null);
  const canDrag = useFinePointer();
  const [openCardId, setOpenCardId] = useState<string | null>(null);
  const [activeCardId, setActiveCardId] = useState<string | null>(null);
  const [freshCardId, setFreshCardId] = useState<string | null>(null);
  const [menu, setMenu] = useState<{ target: MenuTarget; point: MenuPoint } | null>(null);
  const [dragging, setDragging] = useState<DragItem | null>(null);
  const draggingRef = useRef<DragItem | null>(null);
  const [drop, setDrop] = useState<DropTarget | null>(null);
  const [renamingColumnId, setRenamingColumnId] = useState<string | null>(null);
  const [composerColumnId, setComposerColumnId] = useState<string | null>(null);
  const [captureTarget, setCaptureTarget] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const pendingFocus = useRef<FocusTarget | null>(null);
  const menuReturn = useRef(true);
  const lastMenuTarget = useRef<MenuTarget | null>(null);
  const searchCards = find ? data.columns.flatMap((column) => column.cardIds.map((id) => data.cards[id]).filter(Boolean)) : [];
  const result = usePageBodyFind(find, searchCards, (card) => {
    if (openCardId && openCardId !== card.id) void flush();
    setActiveCardId(card.id);
    setOpenCardId(card.id);
  });

  // The body was replaced from outside: drop drafts that describe the old one.
  useEffect(() => {
    setRenamingColumnId(null);
    setComposerColumnId(null);
    setMenu(null);
  }, [revision]);

  useEffect(() => {
    if (openCardId && !data.cards[openCardId]) setOpenCardId(null);
  }, [data.cards, openCardId]);

  // The entrance animation plays once, not again when the card changes column.
  useEffect(() => {
    if (!freshCardId) return;
    const timer = setTimeout(() => setFreshCardId(null), 600);
    return () => clearTimeout(timer);
  }, [freshCardId]);

  // Move focus once the element it belongs to has rendered in its new place.
  useEffect(() => {
    const target = pendingFocus.current;
    if (!target) return;
    pendingFocus.current = null;
    focusTarget(target);
  });

  function focusTarget(target: FocusTarget) {
    const selector = target.kind === "card" ? `[data-card-id="${CSS.escape(target.id)}"]` : `[data-column-focus="${CSS.escape(target.id)}"]`;
    const element = root.current?.querySelector<HTMLElement>(selector);
    if (!element) return;
    if (target.kind === "card") setActiveCardId(target.id);
    element.focus({ preventScroll: true });
    element.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
  const focusLater = (target: FocusTarget) => { pendingFocus.current = target; };

  const columnById = (id: string) => data.columns.find((column) => column.id === id);
  const captureId = captureTarget && columnById(captureTarget) ? captureTarget : data.columns[0]?.id ?? "";

  const tabbableCardId = useMemo(() => {
    const visible = data.columns.filter((column) => !column.collapsed).flatMap((column) => column.cardIds);
    return activeCardId && visible.includes(activeCardId) ? activeCardId : visible[0] ?? null;
  }, [activeCardId, data.columns]);

  /* ---- Edits ---- */

  function moveCardTo(cardId: string, columnId: string, index: number, { reveal = false, focus = true } = {}) {
    const target = columnById(columnId);
    if (!target) return;
    onChange((current) => {
      const next = moveCard(current, cardId, columnId, index);
      return reveal && target.collapsed ? updateColumn(next, columnId, { collapsed: undefined }) : next;
    });
    if (focus) focusLater({ kind: "card", id: cardId });
    const size = target.cardIds.filter((id) => id !== cardId).length + 1;
    setAnnouncement(`Moved to ${columnTitle(target)}, position ${Math.min(index, size - 1) + 1} of ${size}`);
  }

  function addCards(columnId: string, titles: string[], { top = false, open = false } = {}) {
    if (readOnly || !titles.length) return;
    const ids: string[] = [];
    onChange((current) => {
      let next = current;
      titles.forEach((title, offset) => {
        const added = addCard(next, columnId, title, top ? offset : undefined);
        next = added.data;
        ids.push(added.card.id);
      });
      return columnById(columnId)?.collapsed ? updateColumn(next, columnId, { collapsed: undefined }) : next;
    });
    const name = columnTitle(columnById(columnId) ?? { id: "", title: "Inbox", cardIds: [] });
    setFreshCardId(ids[ids.length - 1] ?? null);
    setAnnouncement(`Added ${titles.length === 1 ? `“${titles[0]}”` : `${titles.length} cards`} to ${name}`);
    if (titles.length > 1) toast(`Added ${titles.length} cards to ${name}`);
    if (open && ids[0]) setOpenCardId(ids[0]);
  }

  function toggleDone(cardId: string) {
    const card = data.cards[cardId];
    if (!card) return;
    onChange((current) => updateCard(current, cardId, { done: card.done ? undefined : true }));
    setAnnouncement(card.done ? "Marked not done" : "Marked done");
  }

  function duplicate(cardId: string) {
    const out: { id?: string } = {};
    onChange((current) => {
      const result = duplicateCard(current, cardId);
      out.id = result.card?.id;
      return result.data;
    });
    if (out.id) { setFreshCardId(out.id); setAnnouncement("Card duplicated"); }
  }

  function deleteCard(cardId: string) {
    const place = findCard(data, cardId);
    const neighbor = place && (place.column.cardIds[place.index + 1] ?? place.column.cardIds[place.index - 1]);
    const out: { removed?: RemovedCard } = {};
    onChange((current) => {
      const result = removeCard(current, cardId);
      if (result.removed) out.removed = result.removed;
      return result.data;
    });
    if (openCardId === cardId) setOpenCardId(null);
    if (neighbor) focusLater({ kind: "card", id: neighbor });
    else if (place) focusLater({ kind: "column", id: place.column.id });
    const removed = out.removed;
    if (!removed) return;
    setAnnouncement("Card deleted");
    toast(`Deleted “${cardTitle(removed.card)}”`, {
      action: { label: "Undo", onClick: () => onChange((current) => restoreCard(current, removed)) },
    });
  }

  function addColumnAt(index: number) {
    const out: { id?: string } = {};
    onChange((current) => {
      const result = addColumn(current, "", index);
      out.id = result.column.id;
      return result.data;
    });
    if (out.id) setRenamingColumnId(out.id);
  }

  function deleteColumn(columnId: string) {
    const index = data.columns.findIndex((column) => column.id === columnId);
    const neighbor = data.columns[index + 1] ?? data.columns[index - 1];
    const out: { removed?: RemovedColumn } = {};
    onChange((current) => {
      const result = removeColumn(current, columnId);
      if (result.removed) out.removed = result.removed;
      return result.data;
    });
    if (neighbor) focusLater({ kind: "column", id: neighbor.id });
    const removed = out.removed;
    if (!removed) return;
    const cards = removed.cards.length;
    setAnnouncement("Column deleted");
    toast(`Deleted “${columnTitle(removed.column)}”${cards ? ` and ${cards} ${cards === 1 ? "card" : "cards"}` : ""}`, {
      action: { label: "Undo", onClick: () => onChange((current) => restoreColumn(current, removed)) },
    });
  }

  function moveColumnBy(columnId: string, delta: number) {
    const index = data.columns.findIndex((column) => column.id === columnId);
    const to = index + delta;
    if (index < 0 || to < 0 || to >= data.columns.length) return;
    onChange((current) => moveColumn(current, columnId, to));
    focusLater({ kind: "column", id: columnId });
    setAnnouncement(`Column moved to position ${to + 1} of ${data.columns.length}`);
  }

  function closePanel() {
    const id = openCardId;
    setOpenCardId(null);
    void flush();
    if (id && data.cards[id]) focusLater({ kind: "card", id });
  }

  /* ---- Board API for columns and cards ---- */

  const board: BoardApi = {
    readOnly, canDrag, hintId, tabbableCardId, freshCardId, dragging, drop,
    menuTarget: menu?.target ?? null, renamingColumnId, composerColumnId,

    openCard: (id) => { setActiveCardId(id); setOpenCardId(id); },
    openMenu: (target, point) => {
      if (readOnly) return;
      menuReturn.current = true;
      lastMenuTarget.current = target;
      if (target.kind === "card") setActiveCardId(target.id);
      setMenu({ target, point });
    },
    setActiveCard: setActiveCardId,

    cardKeyDown: (event, cardId) => {
      if (event.target !== event.currentTarget) return;
      const place = findCard(data, cardId);
      if (!place) return;
      const { column, columnIndex, index } = place;
      const { key } = event;
      const focusCard = (id: string | undefined) => { if (id) focusTarget({ kind: "card", id }); };
      if (key === "Enter" || key === " ") { event.preventDefault(); board.openCard(cardId); return; }
      if (key === "ContextMenu" || (event.shiftKey && key === "F10")) {
        event.preventDefault();
        board.openMenu({ kind: "card", id: cardId }, pointBelow(event.currentTarget), event.currentTarget);
        return;
      }
      if (event.altKey) {
        if (readOnly) return;
        if (key === "ArrowUp" || key === "ArrowDown") {
          event.preventDefault();
          const to = index + (key === "ArrowUp" ? -1 : 1);
          if (to >= 0 && to < column.cardIds.length) moveCardTo(cardId, column.id, to);
        } else if (key === "ArrowLeft" || key === "ArrowRight") {
          event.preventDefault();
          const target = data.columns[columnIndex + (key === "ArrowLeft" ? -1 : 1)];
          if (target) moveCardTo(cardId, target.id, Math.min(index, target.cardIds.length), { reveal: true });
        }
        return;
      }
      if (event.ctrlKey || event.metaKey) return;
      if (key === "ArrowUp") { event.preventDefault(); focusCard(column.cardIds[index - 1]); }
      else if (key === "ArrowDown") { event.preventDefault(); focusCard(column.cardIds[index + 1]); }
      else if (key === "Home") { event.preventDefault(); focusCard(column.cardIds[0]); }
      else if (key === "End") { event.preventDefault(); focusCard(column.cardIds[column.cardIds.length - 1]); }
      else if (key === "ArrowLeft" || key === "ArrowRight") {
        event.preventDefault();
        const step = key === "ArrowLeft" ? -1 : 1;
        for (let i = columnIndex + step; i >= 0 && i < data.columns.length; i += step) {
          const next = data.columns[i];
          if (next.collapsed || !next.cardIds.length) continue;
          focusCard(next.cardIds[Math.min(index, next.cardIds.length - 1)]);
          break;
        }
      } else if ((key === "Delete" || key === "Backspace") && !readOnly) { event.preventDefault(); deleteCard(cardId); }
    },

    columnKeyDown: (event, columnId) => {
      const { key } = event;
      if (key === "ContextMenu" || (event.shiftKey && key === "F10")) {
        event.preventDefault();
        board.openMenu({ kind: "column", id: columnId }, pointBelow(event.currentTarget), event.currentTarget);
      } else if (event.altKey && !readOnly && (key === "ArrowLeft" || key === "ArrowRight")) {
        event.preventDefault();
        moveColumnBy(columnId, key === "ArrowLeft" ? -1 : 1);
      } else if (key === "ArrowDown" && !event.altKey) {
        const column = columnById(columnId);
        if (!column?.collapsed && column?.cardIds[0]) { event.preventDefault(); focusTarget({ kind: "card", id: column.cardIds[0] }); }
      }
    },

    dragStart: (event, item) => {
      if (readOnly) { event.preventDefault(); return; }
      event.stopPropagation();
      event.dataTransfer.effectAllowed = "move";
      const label = item.type === "card"
        ? data.cards[item.id] && cardTitle(data.cards[item.id])
        : columnById(item.id) && columnTitle(columnById(item.id)!);
      event.dataTransfer.setData("text/plain", label || "");
      draggingRef.current = item;
      setDragging(item);
      setMenu(null);
    },
    dragEnd: () => { draggingRef.current = null; setDragging(null); setDrop(null); },
    dragOver: (event, columnId, section) => {
      const item = draggingRef.current;
      if (!item || readOnly) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
      let next: DropTarget | null;
      if (item.type === "card") {
        const column = columnById(columnId);
        if (!column) return;
        let index = column.cardIds.length;
        if (!column.collapsed) {
          const items = [...section.querySelectorAll<HTMLElement>("[data-card-id]")];
          const before = items.findIndex((element) => {
            const rect = element.getBoundingClientRect();
            return event.clientY < rect.top + rect.height / 2;
          });
          if (before >= 0) index = before;
        }
        const from = findCard(data, item.id);
        const noop = from?.column.id === columnId && (index === from.index || index === from.index + 1);
        next = noop ? null : { type: "card", columnId, index };
      } else {
        const columnIndex = data.columns.findIndex((column) => column.id === columnId);
        const rect = section.getBoundingClientRect();
        const index = columnIndex + (event.clientX > rect.left + rect.width / 2 ? 1 : 0);
        const from = data.columns.findIndex((column) => column.id === item.id);
        next = index === from || index === from + 1 ? null : { type: "column", index };
      }
      setDrop((current) => JSON.stringify(current) === JSON.stringify(next) ? current : next);
    },
    dropOn: (event) => {
      event.preventDefault();
      const item = draggingRef.current;
      if (item && drop && !readOnly) {
        if (item.type === "card" && drop.type === "card") {
          const from = findCard(data, item.id);
          const index = from && from.column.id === drop.columnId && from.index < drop.index ? drop.index - 1 : drop.index;
          moveCardTo(item.id, drop.columnId, index, { focus: false });
        } else if (item.type === "column" && drop.type === "column") {
          const from = data.columns.findIndex((column) => column.id === item.id);
          const index = from < drop.index ? drop.index - 1 : drop.index;
          onChange((current) => moveColumn(current, item.id, index));
          setAnnouncement(`Column moved to position ${index + 1} of ${data.columns.length}`);
        }
      }
      board.dragEnd();
    },

    startRename: (columnId) => { if (!readOnly) setRenamingColumnId(columnId); },
    finishRename: (columnId, title, refocus) => {
      if (title != null) onChange((current) => updateColumn(current, columnId, { title }));
      setRenamingColumnId(null);
      if (refocus) focusLater({ kind: "column", id: columnId });
    },
    setComposer: (columnId, refocus = false) => {
      const previous = composerColumnId;
      setComposerColumnId(columnId);
      if (!columnId && previous && refocus) focusLater({ kind: "column", id: previous });
    },
    addCards: (columnId, titles, options) => addCards(columnId, titles, options),
    toggleCollapsed: (columnId) => {
      const column = columnById(columnId);
      if (!column || readOnly) return;
      onChange((current) => updateColumn(current, columnId, { collapsed: column.collapsed ? undefined : true }));
      focusLater({ kind: "column", id: columnId });
    },
  };

  /* ---- Menus ---- */

  const runFromMenu = (action: () => void, returnFocus = true) => () => { menuReturn.current = returnFocus; action(); };
  const menuCard = menu?.target.kind === "card" ? data.cards[menu.target.id] : undefined;
  const menuCardPlace = menuCard ? findCard(data, menuCard.id) : null;
  const menuColumnIndex = menu?.target.kind === "column" ? data.columns.findIndex((column) => column.id === menu.target.id) : -1;
  const menuColumn = menuColumnIndex >= 0 ? data.columns[menuColumnIndex] : undefined;

  const colorSub = (value: PageColor | undefined, apply: (color: PageColor | undefined) => void) => <DropdownMenuSub>
    <DropdownMenuSubTrigger className="gap-2"><Palette className="size-4 text-muted-foreground" />Color</DropdownMenuSubTrigger>
    <DropdownMenuSubContent className={SUB_CONTENT}>
      <DropdownMenuRadioGroup value={value ?? "default"} onValueChange={(color) => apply(storedColor(color as PageColor))}>
        {COLORS.map((color) => <DropdownMenuRadioItem key={color} value={color} className="gap-2">
          <ColorDot color={color} />{COLOR_LABEL[color]}
        </DropdownMenuRadioItem>)}
      </DropdownMenuRadioGroup>
    </DropdownMenuSubContent>
  </DropdownMenuSub>;

  let menuItems: JSX.Element | null = null;
  if (menuCard && menuCardPlace) {
    const { column, index } = menuCardPlace;
    const last = column.cardIds.length - 1;
    const id = menuCard.id;
    menuItems = <>
      <DropdownMenuItem onSelect={runFromMenu(() => board.openCard(id), false)}>
        <SquareArrowOutUpRight className="size-4" />Open card<DropdownMenuShortcut>Enter</DropdownMenuShortcut>
      </DropdownMenuItem>
      <DropdownMenuItem onSelect={runFromMenu(() => toggleDone(id))}>
        <Check className="size-4" />{menuCard.done ? "Mark not done" : "Mark done"}
      </DropdownMenuItem>
      <DropdownMenuSeparator />
      <DropdownMenuSub>
        <DropdownMenuSubTrigger className="gap-2"><FolderInput className="size-4 text-muted-foreground" />Move to</DropdownMenuSubTrigger>
        <DropdownMenuSubContent className={SUB_CONTENT}>
          {data.columns.map((target) => <DropdownMenuItem key={target.id} disabled={target.id === column.id}
            onSelect={runFromMenu(() => {
              moveCardTo(id, target.id, target.cardIds.length, { focus: !target.collapsed });
              if (target.collapsed) focusLater({ kind: "column", id: target.id });
            }, !target.collapsed)}>
            <ColorDot color={target.color} />{columnTitle(target)}
            {target.id === column.id && <DropdownMenuShortcut>Here</DropdownMenuShortcut>}
          </DropdownMenuItem>)}
        </DropdownMenuSubContent>
      </DropdownMenuSub>
      <DropdownMenuItem disabled={index === 0} onSelect={runFromMenu(() => moveCardTo(id, column.id, index - 1))}>
        <ArrowUp className="size-4" />Move up<DropdownMenuShortcut>Alt ↑</DropdownMenuShortcut>
      </DropdownMenuItem>
      <DropdownMenuItem disabled={index === last} onSelect={runFromMenu(() => moveCardTo(id, column.id, index + 1))}>
        <ArrowDown className="size-4" />Move down<DropdownMenuShortcut>Alt ↓</DropdownMenuShortcut>
      </DropdownMenuItem>
      <DropdownMenuItem disabled={index === 0} onSelect={runFromMenu(() => moveCardTo(id, column.id, 0))}>
        <ArrowUpToLine className="size-4" />Move to top
      </DropdownMenuItem>
      <DropdownMenuItem disabled={index === last} onSelect={runFromMenu(() => moveCardTo(id, column.id, last))}>
        <ArrowDownToLine className="size-4" />Move to bottom
      </DropdownMenuItem>
      <DropdownMenuSeparator />
      {colorSub(menuCard.color, (color) => onChange((current) => updateCard(current, id, { color })))}
      <DropdownMenuItem onSelect={runFromMenu(() => duplicate(id))}><Copy className="size-4" />Duplicate</DropdownMenuItem>
      <DropdownMenuSeparator />
      <DropdownMenuItem variant="destructive" onSelect={runFromMenu(() => deleteCard(id), false)}>
        <Trash2 className="size-4" />Delete card<DropdownMenuShortcut>Del</DropdownMenuShortcut>
      </DropdownMenuItem>
    </>;
  } else if (menuColumn) {
    const id = menuColumn.id;
    const cards = menuColumn.cardIds.length;
    menuItems = <>
      <DropdownMenuItem onSelect={runFromMenu(() => setComposerColumnId(id), false)}><Plus className="size-4" />Add card</DropdownMenuItem>
      <DropdownMenuItem onSelect={runFromMenu(() => setRenamingColumnId(id), false)}><Pencil className="size-4" />Rename</DropdownMenuItem>
      {colorSub(menuColumn.color, (color) => onChange((current) => updateColumn(current, id, { color })))}
      <DropdownMenuSub>
        <DropdownMenuSubTrigger className="gap-2"><Gauge className="size-4 text-muted-foreground" />Card limit</DropdownMenuSubTrigger>
        <DropdownMenuSubContent className={SUB_CONTENT}>
          <DropdownMenuRadioGroup value={String(menuColumn.limit ?? 0)}
            onValueChange={(value) => onChange((current) => updateColumn(current, id, { limit: Number(value) || undefined }))}>
            <DropdownMenuRadioItem value="0">No limit</DropdownMenuRadioItem>
            {[...new Set([...LIMITS, ...(menuColumn.limit ? [menuColumn.limit] : [])])].sort((a, b) => a - b).map((limit) =>
              <DropdownMenuRadioItem key={limit} value={String(limit)}><span className="font-mono tabular-nums">{limit}</span> cards</DropdownMenuRadioItem>)}
          </DropdownMenuRadioGroup>
        </DropdownMenuSubContent>
      </DropdownMenuSub>
      <DropdownMenuItem onSelect={runFromMenu(() => board.toggleCollapsed(id), false)}>
        <ChevronsLeftRight className="size-4" />{menuColumn.collapsed ? "Expand" : "Collapse"}
      </DropdownMenuItem>
      <DropdownMenuSeparator />
      <DropdownMenuItem disabled={menuColumnIndex === 0} onSelect={runFromMenu(() => moveColumnBy(id, -1), false)}>
        <ArrowLeft className="size-4" />Move left<DropdownMenuShortcut>Alt ←</DropdownMenuShortcut>
      </DropdownMenuItem>
      <DropdownMenuItem disabled={menuColumnIndex === data.columns.length - 1} onSelect={runFromMenu(() => moveColumnBy(id, 1), false)}>
        <ArrowRight className="size-4" />Move right<DropdownMenuShortcut>Alt →</DropdownMenuShortcut>
      </DropdownMenuItem>
      <DropdownMenuItem onSelect={runFromMenu(() => addColumnAt(menuColumnIndex + 1), false)}><Plus className="size-4" />Add column after</DropdownMenuItem>
      <DropdownMenuSeparator />
      <DropdownMenuItem variant="destructive" onSelect={runFromMenu(() => deleteColumn(id), false)}>
        <Trash2 className="size-4" />Delete column
        {cards > 0 && <DropdownMenuShortcut>{cards} {cards === 1 ? "card" : "cards"}</DropdownMenuShortcut>}
      </DropdownMenuItem>
    </>;
  }

  /* ---- Render ---- */

  const columnDrop = drop?.type === "column" ? drop.index : null;
  const columnDropLine = <div aria-hidden className="w-1 shrink-0 self-stretch rounded-full bg-primary" />;

  return <BoardContext.Provider value={board}>
    <div
      ref={root}
      inert={!!openCardId}
      className="flex min-w-0 flex-col gap-4"
      onKeyDown={(event) => {
        if (readOnly || event.key.toLowerCase() !== "n" || event.ctrlKey || event.metaKey || event.altKey || isTypingTarget(event.target)) return;
        event.preventDefault();
        captureInput.current?.focus();
      }}
      onDragLeave={(event) => { if (!root.current?.contains(event.relatedTarget as Node)) setDrop(null); }}
    >
      {!readOnly && data.columns.length > 0 && <div className="w-full max-w-2xl">
        <QuickCapture columns={data.columns} targetId={captureId} onTarget={setCaptureTarget} inputRef={captureInput}
          onCapture={(titles, open) => addCards(captureId, titles, { top: true, open })} />
      </div>}

      {data.columns.length === 0
        ? <div className="max-w-md rounded-xl bg-muted/40 p-5">
          <p className="text-sm font-medium">This board has no columns</p>
          <p className="mt-1 text-xs text-muted-foreground">{readOnly ? "Restore an earlier version from History to bring them back." : "Add a column to start sorting ideas."}</p>
          {!readOnly && <button type="button" onClick={() => addColumnAt(0)}
            className="mt-3 flex h-9 items-center gap-2 rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
            <Plus className="size-4" />Add column
          </button>}
        </div>
        : <div role="region" aria-label="Board columns"
          className="slim-scroll-x -mx-3 snap-x snap-mandatory overflow-x-auto overscroll-x-contain scroll-px-5 px-5 pb-3 sm:-mx-6 sm:snap-none sm:px-8">
          <div className="flex w-max items-start gap-3">
            {data.columns.map((column, index) => <Fragment key={column.id}>
              {columnDrop === index && columnDropLine}
              <KanbanColumnView column={column} isFirst={index === 0}
                cards={column.cardIds.flatMap((id) => data.cards[id] ? [data.cards[id]] : [])} />
            </Fragment>)}
            {columnDrop === data.columns.length && columnDropLine}
            {!readOnly && <button type="button" onClick={() => addColumnAt(data.columns.length)}
              className="flex h-11 w-[min(18rem,calc(100vw-4.5rem))] shrink-0 snap-start items-center gap-2 rounded-2xl px-3 text-sm text-muted-foreground transition-colors duration-150 hover:bg-muted/50 hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary">
              <Plus className="size-4" />Add column
            </button>}
          </div>
        </div>}

      <p id={hintId} className="sr-only">
        {readOnly
          ? "Press Enter to open. Arrow keys move between cards."
          : "Press Enter to open. Arrow keys move between cards. Alt plus arrow keys moves the card. Delete removes it. Shift+F10 opens more actions."}
      </p>
      <div aria-live="polite" aria-atomic className="sr-only">{announcement}</div>
    </div>

    <PointMenu
      point={menu?.point ?? null}
      label={menuCard ? `Actions for ${cardTitle(menuCard)}` : menuColumn ? `Options for ${columnTitle(menuColumn)}` : "Actions"}
      onClose={() => setMenu(null)}
      onCloseAutoFocus={() => {
        const target = lastMenuTarget.current;
        if (!target || !menuReturn.current) return;
        requestAnimationFrame(() => focusTarget(target));
      }}
    >{menuItems}</PointMenu>

    {openCardId && <CardPanel
      data={data}
      cardId={openCardId}
      noteUid={note.uid}
      readOnly={readOnly}
      revision={revision}
      find={result?.id === openCardId ? result.find : undefined}
      onChange={onChange}
      onClose={closePanel}
      onNavigate={(id) => { void flush(); setActiveCardId(id); setOpenCardId(id); }}
      onMove={(cardId, columnId) => {
        const target = columnById(columnId);
        if (target) moveCardTo(cardId, columnId, target.cardIds.length, { focus: false });
      }}
      onDuplicate={duplicate}
      onDelete={deleteCard}
    />}
  </BoardContext.Provider>;
}
