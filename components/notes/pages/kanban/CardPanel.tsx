/**
 * Notes - Kanban Card Panel
 *
 * Opens a card as a full note: icon, serif title, column, done state, due
 * day, labels, color, and a rich body using the same editor as note pages.
 * It slides over the board from the right on wide screens and fills the
 * screen on phones. The panel is not a modal dialog, so the editor's portalled
 * menus stay usable; the board behind it is made inert instead.
 *
 * Every field writes straight through `onChange`; the page host debounces the
 * save, and closing the panel flushes it.
 *
 * @fileoverview Full-note view of a kanban card.
 * @since v0.25.4
 */
"use client";

import { useEffect, useRef, useState, type JSX, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { addDays, format, nextMonday } from "date-fns";
import {
  CalendarDays, Check, ChevronDown, ChevronUp, Copy, ImagePlus, MoreHorizontal, Smile, Trash2, X,
} from "lucide-react";
import { Calendar } from "@/components/ui/calendar";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ProjectIcon } from "@/components/tasks/ProjectIcon";
import { ProjectIconPicker } from "@/components/tasks/ProjectIconPicker";
import type { KanbanCard, KanbanData } from "@/lib/note-pages/kanban";
import { todayDay, type PageColor } from "@/lib/note-pages/registry";
import { cn } from "@/lib/utils";
import { NoteSelect } from "../../editor/NoteSelect";
import { PageRichText } from "../PageRichText";
import type { NoteFindRequest } from "../../editor/search-highlight";
import type { PageDataUpdate } from "../types";
import { columnTitle } from "./KanbanColumnView";
import { findCard, updateCard, type CardPatch } from "./ops";
import { COLORS, COLOR_LABEL, ColorDot, dayDate, describeDue, isOverdue, storedColor } from "./shared";

const QUIET = "flex h-9 shrink-0 items-center gap-2 rounded-lg px-2.5 text-sm font-medium text-muted-foreground transition-colors duration-150 hover:bg-muted/60 hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary disabled:pointer-events-none disabled:opacity-50";
const QUIET_ICON = "grid size-9 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors duration-150 hover:bg-muted/60 hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary disabled:pointer-events-none disabled:opacity-40";
const FIELD_LABEL = "w-20 shrink-0 pt-2 text-xs text-muted-foreground";

export interface CardPanelProps {
  data: KanbanData;
  cardId: string;
  noteUid?: string;
  readOnly: boolean;
  revision: number;
  find?: NoteFindRequest;
  onChange: (next: PageDataUpdate<KanbanData>) => void;
  onClose: () => void;
  onNavigate: (cardId: string) => void;
  onMove: (cardId: string, columnId: string) => void;
  onDuplicate: (cardId: string) => void;
  onDelete: (cardId: string) => void;
}

export function CardPanel(props: CardPanelProps): JSX.Element | null {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const card = props.data.cards[props.cardId];
  if (!mounted || !card) return null;
  return createPortal(<PanelBody {...props} card={card} />, document.body);
}

function PanelBody({
  data, card, noteUid, readOnly, revision, find, onChange, onClose, onNavigate, onMove, onDuplicate, onDelete,
}: CardPanelProps & { card: KanbanCard }) {
  const panel = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLTextAreaElement>(null);
  const place = findCard(data, card.id);
  const siblings = place?.column.cardIds ?? [];
  const previous = place && place.index > 0 ? siblings[place.index - 1] : null;
  const next = place && place.index < siblings.length - 1 ? siblings[place.index + 1] : null;
  const patch = (fields: CardPatch) => onChange((current) => updateCard(current, card.id, fields));
  const headingId = `kanban-card-title-${card.id}`;

  // Land on the title for a fresh card, otherwise on the panel itself.
  useEffect(() => {
    if (!readOnly && !card.title.trim()) titleRef.current?.focus();
    else panel.current?.focus({ preventScroll: true });
    // Only when a different card opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [card.id]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Escape" || event.defaultPrevented || !event.currentTarget.contains(event.target as Node)) return;
    // Fields inside the editor's floating bars (link URL) close themselves first.
    if (event.target instanceof HTMLInputElement && event.target.closest(".note-prose")) return;
    event.preventDefault();
    onClose();
  };

  return <>
    <div aria-hidden className="fixed inset-0 z-40 hidden bg-background/50 motion-safe:animate-in motion-safe:fade-in motion-safe:duration-200 sm:block" onClick={onClose} />
    <div
      ref={panel}
      role="dialog"
      aria-labelledby={headingId}
      tabIndex={-1}
      onKeyDown={onKeyDown}
      className="fixed inset-0 z-40 flex flex-col bg-background outline-none motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-right-4 motion-safe:duration-200 sm:left-auto sm:w-[min(46rem,calc(100vw-3rem))] sm:border-l sm:shadow-xs"
    >
      <div className="flex h-14 shrink-0 items-center gap-1 px-2 sm:px-3">
        <button type="button" onClick={onClose} aria-label="Close card" title="Close (Esc)" className={QUIET_ICON}><X className="size-4" /></button>
        <button type="button" disabled={!previous} onClick={() => previous && onNavigate(previous)} aria-label="Previous card in column" title="Previous card" className={QUIET_ICON}><ChevronUp className="size-4" /></button>
        <button type="button" disabled={!next} onClick={() => next && onNavigate(next)} aria-label="Next card in column" title="Next card" className={QUIET_ICON}><ChevronDown className="size-4" /></button>
        <span className="flex-1" />
        {readOnly
          ? place && <span className="flex h-9 items-center gap-2 px-2.5 text-sm text-muted-foreground"><ColorDot color={place.column.color} />{columnTitle(place.column)}</span>
          : place && <NoteSelect
            label="Column"
            value={place.column.id}
            className="h-9 px-2.5 text-sm font-medium"
            options={data.columns.map((column) => ({ value: column.id, label: columnTitle(column), icon: <ColorDot color={column.color} /> }))}
            onChange={(columnId) => onMove(card.id, columnId)}
          />}
        <button type="button" disabled={readOnly} aria-label="Mark card done" aria-pressed={!!card.done} onClick={() => patch({ done: card.done ? undefined : true })}
          className={cn(QUIET, card.done && "bg-emerald-600/12 text-emerald-600 hover:bg-emerald-600/12 hover:text-emerald-600")}>
          <Check className="size-4" /><span className="hidden sm:inline">{card.done ? "Done" : "Mark done"}</span>
        </button>
        {!readOnly && <DropdownMenu modal={false}>
          <DropdownMenuTrigger aria-label="Card actions" title="Card actions" className={QUIET_ICON}><MoreHorizontal className="size-4" /></DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-44 rounded-xl shadow-xs">
            <DropdownMenuItem onSelect={() => onDuplicate(card.id)}><Copy className="size-4" />Duplicate</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => onDelete(card.id)}><Trash2 className="size-4" />Delete card</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto w-full max-w-3xl px-5 pb-16 pt-4 sm:px-10 sm:pt-6">
          {readOnly
            ? card.icon && <span className="grid size-12 place-items-center rounded-xl bg-muted text-muted-foreground"><ProjectIcon name={card.icon} className="size-6" /></span>
            : <ProjectIconPicker value={card.icon} onChange={(icon) => patch({ icon })} label={card.icon ? "Change card icon" : "Add card icon"}
              className={cn(!card.icon && "size-9 bg-transparent hover:bg-muted/60")}>
              {card.icon ? <ProjectIcon name={card.icon} className="size-6" /> : <Smile className="size-4" />}
            </ProjectIconPicker>}
          <h2 id={headingId} className="sr-only">{card.title.trim() || "Untitled card"}</h2>
          <textarea
            ref={titleRef}
            value={card.title}
            readOnly={readOnly}
            rows={1}
            aria-label="Card title"
            placeholder="Untitled card"
            onChange={(event) => patch({ title: event.target.value.replace(/\r?\n/g, " ") })}
            onKeyDown={(event) => {
              if (event.key !== "Enter") return;
              event.preventDefault();
              panel.current?.querySelector<HTMLElement>("[contenteditable=true]")?.focus();
            }}
            className={cn(
              "mt-3 block w-full resize-none overflow-hidden rounded-lg bg-transparent font-serif text-2xl font-semibold leading-tight tracking-tight outline-none [field-sizing:content] placeholder:text-muted-foreground/50 focus-visible:ring-2 focus-visible:ring-ring/35 focus-visible:ring-offset-4 focus-visible:ring-offset-background sm:text-3xl",
              card.done && "text-muted-foreground",
            )}
          />

          <dl className="mt-5 space-y-1 text-sm">
            <div className="flex items-start gap-2">
              <dt className={FIELD_LABEL}>Due</dt>
              <dd className="min-w-0 flex-1"><DuePicker card={card} readOnly={readOnly} onChange={(due) => patch({ due })} /></dd>
            </div>
            <div className="flex items-start gap-2">
              <dt className={FIELD_LABEL}>Labels</dt>
              <dd className="min-w-0 flex-1"><LabelEditor labels={card.labels ?? []} suggestions={boardLabels(data)} readOnly={readOnly}
                onChange={(labels) => patch({ labels: labels.length ? labels : undefined })} /></dd>
            </div>
            <div className="flex items-start gap-2">
              <dt className={FIELD_LABEL}>Color</dt>
              <dd className="min-w-0 flex-1">
                {readOnly
                  ? <span className="flex h-9 items-center gap-2 px-2.5"><ColorDot color={card.color} />{COLOR_LABEL[card.color ?? "default"]}</span>
                  : <NoteSelect label="Card color" value={card.color ?? "default"} className="h-9 px-2.5 text-sm"
                    options={COLORS.map((color) => ({ value: color, label: COLOR_LABEL[color], icon: <ColorDot color={color} /> }))}
                    onChange={(color) => patch({ color: storedColor(color as PageColor) })} />}
              </dd>
            </div>
          </dl>

          <div className="my-6 h-px bg-border" />

          <PageRichText
            key={`${card.id}:${revision}`}
            value={card.body}
            onChange={(body) => patch({ body })}
            noteUid={noteUid}
            readOnly={readOnly}
            label="Card notes"
            find={find}
            placeholder="Write it out. Type / for blocks, [[ to link a page."
            editorClassName="min-h-[40vh]"
          />
          {!readOnly && <p className="mt-6 flex items-center gap-1.5 text-xs text-muted-foreground">
            <ImagePlus className="size-3.5" aria-hidden />Paste or drop images straight into the notes.
          </p>}
          <p className="mt-2 font-mono text-[11px] tabular-nums text-muted-foreground">
            Created {format(new Date(card.createdAt), "MMM d, yyyy")} · Edited {format(new Date(card.updatedAt), "MMM d, HH:mm")}
          </p>
        </div>
      </div>
    </div>
  </>;
}

function boardLabels(data: KanbanData): string[] {
  const all = new Set<string>();
  for (const card of Object.values(data.cards)) for (const label of card.labels ?? []) all.add(label);
  return [...all].sort((a, b) => a.localeCompare(b));
}

function DuePicker({ card, readOnly, onChange }: { card: KanbanCard; readOnly: boolean; onChange: (day: string | undefined) => void }) {
  const [open, setOpen] = useState(false);
  const overdue = isOverdue(card.due, card.done);
  const label = card.due ? describeDue(card.due) : "No due date";
  const choose = (day: string | undefined) => { onChange(day); setOpen(false); };
  const today = new Date();
  const quick = [
    { label: "Today", date: today },
    { label: "Tomorrow", date: addDays(today, 1) },
    { label: "Next week", date: nextMonday(today) },
  ];
  const trigger = <>
    <CalendarDays className={cn("size-4", overdue ? "text-destructive" : "text-muted-foreground")} aria-hidden />
    <span className={cn(card.due && "font-mono tabular-nums", !card.due && "text-muted-foreground", overdue && "text-destructive")}>{label}</span>
    {card.due && <span className="text-xs text-muted-foreground">{format(dayDate(card.due), "EEEE")}</span>}
  </>;
  if (readOnly) return <span className="flex h-9 items-center gap-2 px-2.5">{trigger}</span>;
  return <Popover open={open} onOpenChange={setOpen}>
    <PopoverTrigger aria-label={`Due date: ${label}`} className="flex h-9 max-w-full items-center gap-2 rounded-lg px-2.5 transition-colors duration-150 hover:bg-muted/60 focus-visible:outline-2 focus-visible:outline-primary">
      {trigger}
    </PopoverTrigger>
    <PopoverContent align="start" className="w-auto rounded-xl p-0 shadow-xs">
      <div className="grid grid-cols-3 gap-1 p-2 pb-0">
        {quick.map(({ label: name, date }) => {
          const day = todayDay(date);
          return <button key={name} type="button" aria-pressed={card.due === day} onClick={() => choose(day)}
            className={cn("flex flex-col items-start rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors focus-visible:outline-2 focus-visible:outline-primary",
              card.due === day ? "bg-primary/12 text-primary" : "bg-muted/50 hover:bg-muted")}>
            <span className="font-medium">{name}</span>
            <span className="font-mono text-[10px] opacity-70">{format(date, "EEE d")}</span>
          </button>;
        })}
      </div>
      <Calendar mode="single" selected={card.due ? dayDate(card.due) : undefined} defaultMonth={card.due ? dayDate(card.due) : today}
        onSelect={(date) => date ? choose(todayDay(date)) : setOpen(false)} className="bg-transparent" />
      {card.due && <div className="border-t p-1">
        <button type="button" onClick={() => choose(undefined)}
          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary">
          <X className="size-3.5" />Clear due date
        </button>
      </div>}
    </PopoverContent>
  </Popover>;
}

function LabelEditor({ labels, suggestions, readOnly, onChange }: {
  labels: string[]; suggestions: string[]; readOnly: boolean; onChange: (labels: string[]) => void;
}) {
  const [text, setText] = useState("");
  const [focused, setFocused] = useState(false);
  const add = (value: string) => {
    const label = value.trim().replace(/,+$/, "").trim();
    if (label && !labels.includes(label)) onChange([...labels, label]);
    setText("");
  };
  const query = text.trim().toLowerCase();
  const offered = suggestions.filter((label) => !labels.includes(label) && (!query || label.toLowerCase().includes(query))).slice(0, 6);
  if (readOnly) return <div className="flex min-h-9 flex-wrap items-center gap-1.5 px-2.5">
    {labels.length ? labels.map((label) => <span key={label} className="inline-flex h-6 items-center rounded-md bg-muted px-2 text-xs">{label}</span>)
      : <span className="text-muted-foreground">None</span>}
  </div>;
  return <div
    onFocus={() => setFocused(true)}
    onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setFocused(false); }}
  >
    <div className="flex min-h-9 flex-wrap items-center gap-1.5 rounded-lg px-1.5 py-1 focus-within:bg-muted/40">
      {labels.map((label) => <span key={label} className="inline-flex h-6 items-center gap-0.5 rounded-md bg-muted pl-2 pr-0.5 text-xs">
        {label}
        <button type="button" aria-label={`Remove label ${label}`} onClick={() => onChange(labels.filter((item) => item !== label))}
          className="grid size-5 place-items-center rounded text-muted-foreground hover:bg-background hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary">
          <X className="size-3" />
        </button>
      </span>)}
      <input
        value={text}
        aria-label="Add a label"
        placeholder={labels.length ? "Add label" : "Add a label"}
        maxLength={40}
        onChange={(event) => {
          const value = event.target.value;
          if (value.endsWith(",")) add(value); else setText(value);
        }}
        onBlur={() => { if (text.trim()) add(text); }}
        onKeyDown={(event) => {
          if (event.key === "Enter") { event.preventDefault(); add(text); }
          if (event.key === "Backspace" && !text && labels.length) onChange(labels.slice(0, -1));
          if (event.key === "Escape" && text) { event.preventDefault(); setText(""); }
        }}
        className="h-7 min-w-24 flex-1 bg-transparent px-1 text-sm outline-none placeholder:text-muted-foreground"
      />
    </div>
    {focused && offered.length > 0 && <div className="flex flex-wrap gap-1 px-1.5 pb-1 pt-0.5">
      {offered.map((label) => <button key={label} type="button"
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => add(label)}
        className="inline-flex h-6 items-center rounded-md px-2 text-xs text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary">
        + {label}
      </button>)}
    </div>}
  </div>;
}
