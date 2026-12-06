/**
 * Notes - Kanban Column
 *
 * A soft well holding a column's cards. The header names the column, counts
 * its cards against an optional limit, and opens the column menu; clicking
 * the name renames it in place. A collapsed column shrinks to a narrow strip
 * that still accepts dropped cards.
 *
 * @fileoverview Kanban column and its card composer.
 * @since v0.25.4
 */
"use client";

import { Fragment, useRef, useState, type JSX } from "react";
import { MoreHorizontal, Plus } from "lucide-react";
import type { KanbanCard, KanbanColumn } from "@/lib/note-pages/kanban";
import { cn } from "@/lib/utils";
import { useBoard } from "./context";
import { KanbanCardView } from "./KanbanCardView";
import { ColorDot, pointBelow, useLongPress } from "./shared";

export const columnTitle = (column: KanbanColumn) => column.title.trim() || "Untitled column";

/** Split typed or pasted text into one card title per non-empty line. */
export const splitTitles = (text: string) => text.split(/\r?\n/).map((line) => line.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, "").trim()).filter(Boolean);

const QUIET_ICON = "grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary";

function DropLine() {
  return <div aria-hidden className="mx-1 h-0.5 shrink-0 rounded-full bg-primary" />;
}

export function KanbanColumnView({ column, cards, isFirst }: { column: KanbanColumn; cards: KanbanCard[]; isFirst: boolean }): JSX.Element {
  const board = useBoard();
  const section = useRef<HTMLElement>(null);
  const name = columnTitle(column);
  const titleId = `kanban-column-${column.id}`;
  const count = column.cardIds.length;
  const over = !!column.limit && count > column.limit;
  const renaming = board.renamingColumnId === column.id;
  const menuOpen = board.menuTarget?.kind === "column" && board.menuTarget.id === column.id;
  const dropIndex = board.drop?.type === "card" && board.drop.columnId === column.id ? board.drop.index : null;
  const press = useLongPress((point, target) => board.openMenu({ kind: "column", id: column.id }, point, target as Element | null), !board.readOnly);
  const dragHandlers = {
    onDragOver: (event: React.DragEvent<HTMLElement>) => { if (section.current) board.dragOver(event, column.id, section.current); },
    onDrop: board.dropOn,
  };
  const onContextMenu = (event: React.MouseEvent<HTMLElement>) => {
    if (board.readOnly || !event.currentTarget.contains(event.target as Node)) return;
    event.preventDefault();
    board.openMenu({ kind: "column", id: column.id }, { x: event.clientX, y: event.clientY }, event.target as Element);
  };
  const countLabel = column.limit ? `${count} of ${column.limit} cards${over ? ", over the limit" : ""}` : `${count} ${count === 1 ? "card" : "cards"}`;

  if (column.collapsed) return <section
    ref={section}
    aria-labelledby={titleId}
    data-column-id={column.id}
    {...dragHandlers}
    className={cn("flex w-11 shrink-0 flex-col items-center rounded-2xl bg-muted/50 py-1.5", dropIndex != null && "bg-primary/12")}
  >
    <button
      type="button"
      data-column-focus={column.id}
      aria-expanded={false}
      aria-label={`Expand ${name}, ${countLabel}`}
      title="Expand column"
      draggable={board.canDrag && !board.readOnly}
      onDragStart={(event) => board.dragStart(event, { type: "column", id: column.id })}
      onDragEnd={board.dragEnd}
      onClick={() => board.toggleCollapsed(column.id)}
      onKeyDown={(event) => board.columnKeyDown(event, column.id)}
      onContextMenu={onContextMenu}
      {...press}
      className="flex w-9 flex-col items-center gap-2 rounded-lg py-2 transition-colors duration-150 hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary"
    >
      <ColorDot color={column.color} />
      <span id={titleId} className="max-h-60 truncate text-sm font-semibold tracking-tight [writing-mode:vertical-rl]">{name}</span>
      <span className={cn("rounded-md px-1 font-mono text-xs tabular-nums text-muted-foreground", over && "bg-destructive/12 text-destructive")}>{count}</span>
    </button>
  </section>;

  return <section
    ref={section}
    aria-labelledby={titleId}
    data-column-id={column.id}
    {...dragHandlers}
    className={cn(
      "flex w-[min(18rem,calc(100vw-4.5rem))] shrink-0 snap-start flex-col rounded-2xl bg-muted/50 transition-opacity duration-150",
      board.dragging?.type === "column" && board.dragging.id === column.id && "opacity-40",
    )}
  >
    <header
      draggable={board.canDrag && !board.readOnly && !renaming}
      onDragStart={(event) => board.dragStart(event, { type: "column", id: column.id })}
      onDragEnd={board.dragEnd}
      onContextMenu={onContextMenu}
      {...press}
      className={cn("flex h-11 items-center gap-1.5 pl-3 pr-1.5", board.canDrag && !board.readOnly && "cursor-grab active:cursor-grabbing")}
    >
      <ColorDot color={column.color} />
      {renaming
        ? <ColumnTitleInput title={column.title} onDone={(title, refocus) => board.finishRename(column.id, title, refocus)} />
        : board.readOnly
          ? <h3 id={titleId} className="min-w-0 truncate text-sm font-semibold tracking-tight">{name}</h3>
          : <h3 className="min-w-0">
            <button
              type="button"
              data-column-focus={column.id}
              title="Rename column"
              onClick={() => board.startRename(column.id)}
              onKeyDown={(event) => board.columnKeyDown(event, column.id)}
              className="block max-w-full truncate rounded-md px-1 py-0.5 text-left text-sm font-semibold tracking-tight transition-colors duration-150 hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary"
            ><span id={titleId}>{name}</span></button>
          </h3>}
      <span aria-label={countLabel} className={cn(
        "shrink-0 rounded-md px-1.5 font-mono text-xs tabular-nums text-muted-foreground",
        over && "bg-destructive/12 text-destructive",
      )}>{column.limit ? `${count}/${column.limit}` : count}</span>
      <span className="flex-1" />
      {!board.readOnly && !renaming && <>
        <button type="button" aria-label={`Add a card to ${name}`} title="Add card" className={QUIET_ICON}
          onClick={() => board.setComposer(column.id)}>
          <Plus className="size-4" />
        </button>
        <button type="button" aria-label={`Options for ${name}`} title="Column options" aria-haspopup="menu" aria-expanded={menuOpen}
          className={cn(QUIET_ICON, menuOpen && "bg-muted text-foreground")}
          onClick={(event) => board.openMenu({ kind: "column", id: column.id }, pointBelow(event.currentTarget), event.currentTarget)}>
          <MoreHorizontal className="size-4" />
        </button>
      </>}
    </header>

    <div role="list" aria-labelledby={titleId} className="flex min-h-2 flex-col gap-1.5 px-1.5 pb-1.5">
      {cards.map((card, index) => <Fragment key={card.id}>
        {dropIndex === index && <DropLine />}
        <KanbanCardView card={card} />
      </Fragment>)}
      {dropIndex === cards.length && <DropLine />}
    </div>
    {!cards.length && dropIndex == null && board.composerColumnId !== column.id && (
      <p className="mx-1.5 mb-1.5 rounded-lg px-2.5 py-3 text-xs text-muted-foreground">
        {board.readOnly ? "No cards" : isFirst ? "Capture an idea above, or press N." : "Drop or add cards here."}
      </p>
    )}

    {!board.readOnly && (board.composerColumnId === column.id
      ? <CardComposer columnName={name} onAdd={(titles) => board.addCards(column.id, titles)} onClose={(refocus) => board.setComposer(null, refocus)} />
      : <button type="button" onClick={() => board.setComposer(column.id)}
        className="mx-1.5 mb-1.5 flex h-9 items-center gap-2 rounded-lg px-2.5 text-sm text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary">
        <Plus className="size-4" />Add card
      </button>)}
  </section>;
}

function ColumnTitleInput({ title, onDone }: { title: string; onDone: (title: string | null, refocus: boolean) => void }) {
  const done = useRef(false);
  const finish = (value: string | null, refocus = true) => { if (done.current) return; done.current = true; onDone(value, refocus); };
  return <input
    autoFocus
    defaultValue={title}
    aria-label="Column name"
    placeholder="Column name"
    maxLength={80}
    onFocus={(event) => event.currentTarget.select()}
    onBlur={(event) => finish(event.currentTarget.value.trim(), false)}
    onKeyDown={(event) => {
      if (event.key === "Enter") { event.preventDefault(); finish(event.currentTarget.value.trim()); }
      if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); finish(null); }
    }}
    className="h-8 min-w-0 flex-1 rounded-md bg-background px-2 text-sm font-semibold tracking-tight shadow-xs outline-none ring-2 ring-primary/40"
  />;
}

function CardComposer({ columnName, onAdd, onClose }: { columnName: string; onAdd: (titles: string[]) => void; onClose: (refocus: boolean) => void }) {
  const [text, setText] = useState("");
  const submit = () => {
    const titles = splitTitles(text);
    if (titles.length) onAdd(titles);
    setText("");
  };
  return <div className="mx-1.5 mb-1.5 rounded-lg bg-background p-1.5 shadow-xs ring-2 ring-primary/30">
    <textarea
      autoFocus
      rows={2}
      value={text}
      aria-label={`New card in ${columnName}`}
      placeholder="Card title"
      onChange={(event) => setText(event.target.value)}
      onBlur={(event) => {
        if (text.trim() || event.currentTarget.parentElement?.contains(event.relatedTarget as Node)) return;
        onClose(false);
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); submit(); }
        if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); onClose(true); }
      }}
      className="block max-h-40 min-h-12 w-full resize-none bg-transparent px-1.5 py-1 text-sm outline-none [field-sizing:content] placeholder:text-muted-foreground"
    />
    <div className="flex items-center gap-1.5 pt-1">
      <span className="hidden flex-1 px-1.5 text-[11px] text-muted-foreground sm:block">Enter adds · each line is a card</span>
      <span className="flex-1 sm:hidden" />
      <button type="button" onClick={() => onClose(true)}
        className="h-8 rounded-lg px-2.5 text-xs font-medium text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary">Done</button>
      <button type="button" disabled={!text.trim()} onClick={submit}
        className="h-8 rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground transition-opacity duration-150 focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50">Add card</button>
    </div>
  </div>;
}
