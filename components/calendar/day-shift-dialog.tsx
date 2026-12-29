"use client";

import { useState } from "react";
import { format } from "date-fns";
import { ArrowDown, TriangleAlert } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useTimeblocks } from "@/hooks/useTimeblocks";
import { saveFailed } from "@/lib/save-error";
import { dayKey, formatBlockInterval, type DayShiftPreview, type TimeblockOccurrence } from "@/lib/timeblocks";
import { durationLabel, PRIMARY, QUIET } from "./calendar-shared";
import { showTimeblockUndo } from "./occurrence-actions";

export function DayShiftDialog({
  initialPreview,
  blockTitle,
  returnFocus,
  onClose,
}: {
  initialPreview: DayShiftPreview;
  blockTitle: (occurrence: TimeblockOccurrence) => string;
  returnFocus?: HTMLElement | null;
  onClose: () => void;
}) {
  const [preview, setPreview] = useState(initialPreview);
  const [updated, setUpdated] = useState(false);
  const [busy, setBusy] = useState(false);
  const { minutes, changes, conflicts } = preview;
  const count = `${changes.length} ${changes.length === 1 ? "block" : "blocks"}`;
  const direction = minutes < 0 ? "earlier" : "later";
  const duration = durationLabel(Math.abs(minutes));

  async function apply() {
    if (busy || !changes.length) return;
    setBusy(true);
    try {
      const result = await useTimeblocks.getState().applyDayShift(preview);
      if (result.status === "changed") {
        setPreview(result.preview);
        setUpdated(true);
        return;
      }
      showTimeblockUndo(`${count} shifted ${direction}`, result.undo, `${duration} · ${format(preview.now, "EEE, MMM d")}`);
      onClose();
    } catch (error) {
      saveFailed("the new times", error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
      <DialogContent
        className="flex max-h-[85dvh] flex-col gap-4"
        onCloseAutoFocus={(event) => {
          if (returnFocus?.isConnected) {
            event.preventDefault();
            returnFocus.focus({ preventScroll: true });
          }
        }}
      >
        <DialogHeader className="pr-8 text-left">
          <DialogTitle>Preview schedule shift</DialogTitle>
          <DialogDescription>
            {changes.length ? `Move ${count} ${duration} ${direction} for ${format(preview.now, "EEEE, MMM d")}.` : "There are no current or upcoming blocks to shift."}
          </DialogDescription>
        </DialogHeader>
        {updated && <p role="status" className="rounded-lg bg-muted px-3 py-2 text-sm">Your schedule changed. Review the updated preview before applying it.</p>}
        {!!changes.length && <div className="min-h-0 space-y-4 overflow-y-auto overscroll-contain pr-1">
          <ol aria-label="Affected blocks" className="divide-y rounded-xl border">
            {changes.map(({ before, after }) => (
              <li key={before.key} className="space-y-1 px-3 py-2.5">
                <p className="break-words text-sm font-medium">{blockTitle(before)}</p>
                <div className="space-y-0.5 font-mono text-xs tabular-nums">
                  <p className="text-muted-foreground"><span className="sr-only">Before </span>{formatBlockInterval(before.start, before.end)}</p>
                  <p className="flex items-start gap-1.5">
                    <ArrowDown aria-hidden="true" className="size-3.5 shrink-0 text-primary" />
                    <span><span className="sr-only">After </span>{before.day !== after.day && after.day === dayKey(after.end) && `${format(after.start, "EEE, MMM d")} · `}{formatBlockInterval(after.start, after.end)}</span>
                  </p>
                </div>
              </li>
            ))}
          </ol>
          {!!conflicts.length && <section aria-label="Potential conflicts" className="rounded-xl border border-amber-600/35 bg-amber-500/10 px-3 py-2.5 text-sm">
            <h3 className="flex items-center gap-2 font-medium">
              <TriangleAlert aria-hidden="true" className="size-4 shrink-0 text-amber-700 dark:text-amber-400" />
              {conflicts.length === 1 ? "1 potential conflict" : `${conflicts.length} potential conflicts`}
            </h3>
            <ul className="mt-1 space-y-1 break-words text-xs">
              {conflicts.map(([first, second]) => (
                <li key={`${first.key}/${second.key}`}>
                  {blockTitle(first)} overlaps {blockTitle(second)}
                  <span className="block font-mono tabular-nums text-muted-foreground">
                    {formatBlockInterval(new Date(Math.max(+first.start, +second.start)), new Date(Math.min(+first.end, +second.end)))}
                  </span>
                </li>
              ))}
            </ul>
          </section>}
        </div>}
        <DialogFooter>
          <button type="button" className={QUIET} disabled={busy} onClick={onClose}>Cancel</button>
          <button type="button" className={PRIMARY} disabled={busy || !changes.length} onClick={() => void apply()}>Apply shift</button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
