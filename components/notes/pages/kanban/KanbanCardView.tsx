/**
 * Notes - Kanban Card Tile
 *
 * One card on the board: icon, color, title, and a quiet meta line (done,
 * due day, labels, whether it has a body). Click or Enter opens it as a full
 * note; right-click, long-press, the Menu key, or the "more" button opens its
 * actions. Mouse and pen users can drag it; everyone else moves it from the
 * menu or with Alt+arrow keys.
 *
 * @fileoverview Kanban card tile.
 * @since v0.25.4
 */
"use client";

import type { JSX } from "react";
import { AlignLeft, CalendarDays, Check, MoreHorizontal } from "lucide-react";
import { ProjectIcon } from "@/components/tasks/ProjectIcon";
import type { KanbanCard } from "@/lib/note-pages/kanban";
import { docBlocks } from "@/lib/note-pages/registry";
import { cn } from "@/lib/utils";
import { useBoard } from "./context";
import { ColorDot, describeDue, isOverdue, pointBelow, useLongPress } from "./shared";

export const cardTitle = (card: KanbanCard) => card.title.trim() || "Untitled card";

export function KanbanCardView({ card }: { card: KanbanCard }): JSX.Element {
  const board = useBoard();
  const press = useLongPress((point, target) => board.openMenu({ kind: "card", id: card.id }, point, target as Element | null), !board.readOnly);
  const title = cardTitle(card);
  const labels = card.labels ?? [];
  const hasBody = docBlocks(card.body).length > 0;
  const overdue = isOverdue(card.due, card.done);
  const menuOpen = board.menuTarget?.kind === "card" && board.menuTarget.id === card.id;
  const name = [
    title, card.done && "done", card.due && `due ${describeDue(card.due)}${overdue ? ", overdue" : ""}`,
    labels.length && `labels ${labels.join(", ")}`, hasBody && "has notes",
  ].filter(Boolean).join(", ");

  return <div role="listitem" className={cn(
    "group/card relative [@media(hover:none)]:select-none",
    board.freshCardId === card.id && "motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-1 motion-safe:duration-200",
  )}>
    <div
      role="button"
      tabIndex={board.tabbableCardId === card.id ? 0 : -1}
      data-card-id={card.id}
      aria-label={name}
      aria-roledescription="card"
      aria-describedby={board.hintId}
      draggable={board.canDrag && !board.readOnly}
      onClick={() => board.openCard(card.id)}
      onFocus={(event) => { if (event.target === event.currentTarget) board.setActiveCard(card.id); }}
      onKeyDown={(event) => board.cardKeyDown(event, card.id)}
      onContextMenu={(event) => {
        event.preventDefault();
        board.openMenu({ kind: "card", id: card.id }, { x: event.clientX, y: event.clientY }, event.currentTarget);
      }}
      onDragStart={(event) => board.dragStart(event, { type: "card", id: card.id })}
      onDragEnd={board.dragEnd}
      {...press}
      className={cn(
        "block w-full cursor-pointer rounded-lg bg-background px-3 py-2.5 text-sm shadow-xs outline-none transition-[opacity,box-shadow] duration-150",
        "hover:ring-1 hover:ring-primary/25 focus-visible:ring-2 focus-visible:ring-primary/60",
        menuOpen && "ring-2 ring-primary/40",
        board.dragging?.type === "card" && board.dragging.id === card.id && "opacity-40",
      )}
    >
      <span className={cn("flex items-start gap-2", !board.readOnly && "pr-6")}>
        {card.color && <ColorDot color={card.color} className="mt-1.5" />}
        {card.icon && <ProjectIcon name={card.icon} className="mt-0.5 size-4 shrink-0 text-muted-foreground" />}
        <span className={cn(
          "min-w-0 flex-1 break-words leading-snug",
          !card.title.trim() && "text-muted-foreground",
          card.done && "text-muted-foreground line-through decoration-muted-foreground/60",
        )}>{title}</span>
      </span>
      {(card.done || card.due || labels.length > 0 || hasBody) && (
        <span className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
          {card.done && <span className="inline-flex h-5 items-center gap-1 rounded-md bg-emerald-600/12 px-1.5 text-emerald-600">
            <Check className="size-3" aria-hidden />Done
          </span>}
          {card.due && <span className={cn(
            "inline-flex h-5 items-center gap-1 rounded-md px-1.5 font-mono tabular-nums",
            overdue ? "bg-destructive/12 text-destructive" : "bg-muted",
          )}>
            <CalendarDays className="size-3" aria-hidden />{describeDue(card.due)}
          </span>}
          {labels.map((label) => <span key={label} className="inline-flex h-5 max-w-full items-center truncate rounded-md bg-muted px-1.5">{label}</span>)}
          {hasBody && <AlignLeft className="size-3.5" aria-hidden />}
        </span>
      )}
    </div>
    {!board.readOnly && <button
      type="button"
      tabIndex={-1}
      aria-label={`Actions for ${title}`}
      title="Card actions"
      onClick={(event) => board.openMenu({ kind: "card", id: card.id }, pointBelow(event.currentTarget), event.currentTarget)}
      className={cn(
        "absolute right-1.5 top-1.5 grid size-7 place-items-center rounded-md text-muted-foreground opacity-0 transition-opacity duration-150 hover:bg-muted hover:text-foreground",
        "group-hover/card:opacity-100 group-focus-within/card:opacity-100 [@media(hover:none)]:opacity-100",
        menuOpen && "opacity-100",
      )}
    >
      <MoreHorizontal className="size-4" />
    </button>}
  </div>;
}
