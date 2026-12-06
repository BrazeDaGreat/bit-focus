/**
 * Notes - Kanban Quick Capture
 *
 * The board's lead control: one line that turns a thought into a card
 * without leaving the keyboard. Enter files it at the top of the chosen
 * column and keeps the field ready for the next one; Shift+Enter files it and
 * opens it as a note; pasting a list makes one card per line. `N` anywhere on
 * the board jumps here.
 *
 * @fileoverview Fast idea capture for kanban pages.
 * @since v0.25.4
 */
"use client";

import { useId, useState, type JSX, type RefObject } from "react";
import { CornerDownLeft, Lightbulb } from "lucide-react";
import type { KanbanColumn } from "@/lib/note-pages/kanban";
import { NoteSelect } from "../../editor/NoteSelect";
import { columnTitle, splitTitles } from "./KanbanColumnView";
import { ColorDot } from "./shared";

export function QuickCapture({ columns, targetId, onTarget, onCapture, inputRef }: {
  columns: KanbanColumn[];
  targetId: string;
  onTarget: (columnId: string) => void;
  onCapture: (titles: string[], open: boolean) => void;
  inputRef: RefObject<HTMLInputElement | null>;
}): JSX.Element {
  const [text, setText] = useState("");
  const hintId = useId();
  const capture = (open: boolean) => {
    const titles = splitTitles(text);
    if (!titles.length) return;
    onCapture(titles, open);
    setText("");
  };
  return <form
    onSubmit={(event) => { event.preventDefault(); capture(false); }}
    className="flex flex-wrap items-center gap-1.5 rounded-xl bg-muted/60 p-1.5 sm:flex-nowrap"
  >
    <label className="flex h-10 min-w-0 flex-1 basis-full items-center gap-2.5 rounded-lg bg-background px-3 shadow-xs transition-shadow duration-150 focus-within:ring-2 focus-within:ring-primary/40 sm:basis-auto">
      <Lightbulb className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      <input
        ref={inputRef}
        value={text}
        aria-label="Capture an idea"
        aria-describedby={hintId}
        placeholder="Capture an idea…"
        enterKeyHint="done"
        maxLength={500}
        onChange={(event) => setText(event.target.value)}
        onPaste={(event) => {
          const pasted = event.clipboardData.getData("text/plain");
          if (splitTitles(pasted).length < 2) return;
          event.preventDefault();
          onCapture(splitTitles(`${text}${pasted}`), false);
          setText("");
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter" && event.shiftKey) { event.preventDefault(); capture(true); }
          if (event.key === "Escape" && text) { event.preventDefault(); setText(""); }
        }}
        className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
      />
      {!text && <kbd aria-hidden className="hidden h-5 min-w-5 items-center justify-center rounded-md bg-muted px-1.5 font-mono text-[11px] text-muted-foreground sm:inline-flex">N</kbd>}
    </label>
    <span className="flex flex-1 items-center gap-1.5 sm:flex-none">
      <span className="hidden pl-1.5 text-xs text-muted-foreground sm:inline">into</span>
      <NoteSelect
        label="Capture into column"
        value={targetId}
        className="h-10 min-w-0 flex-1 px-2.5 text-sm text-foreground sm:max-w-44 sm:flex-none"
        options={columns.map((column) => ({ value: column.id, label: columnTitle(column), icon: <ColorDot color={column.color} /> }))}
        onChange={onTarget}
      />
      <button type="submit" disabled={!text.trim()}
        className="flex h-10 shrink-0 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition-opacity duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50">
        <CornerDownLeft className="size-4" aria-hidden />Add
      </button>
    </span>
    <span id={hintId} className="sr-only">Enter adds the card to the top of the column. Shift+Enter adds it and opens it. Paste a list to add one card per line.</span>
  </form>;
}
