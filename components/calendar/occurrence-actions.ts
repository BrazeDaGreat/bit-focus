import { toast } from "sonner";
import { TimeblockUndoConflict, useTimeblocks, type SeriesScope, type UndoTimeblockChange } from "@/hooks/useTimeblocks";
import type { TimeBlock } from "@/lib/db";
import { saveFailed } from "@/lib/save-error";
import type { TimeblockOccurrence } from "@/lib/timeblocks";

export function showTimeblockUndo(message: string, undo: UndoTimeblockChange, description?: string) {
  function runUndo() {
    void undo().then(() => toast.success("Calendar change undone")).catch((error) => {
      if (error instanceof TimeblockUndoConflict) {
        toast.error("Couldn't undo the calendar change", {
          description: "One of the blocks changed after this action.",
        });
      } else saveFailed("the undo", error, runUndo);
    });
  }
  toast.success(message, { description, action: { label: "Undo", onClick: runUndo } });
}

export async function editCalendarOccurrence(
  occurrence: TimeblockOccurrence,
  updates: Partial<TimeBlock>,
  scope: SeriesScope,
  action: "edit" | "move" | "resize" = "edit",
) {
  const undo = await useTimeblocks.getState().editOccurrence(occurrence, updates, scope);
  const subject = occurrence.recurring && scope === "all" ? "Series" : "Block";
  const verb = { edit: "updated", move: "moved", resize: "resized" }[action];
  if (undo) showTimeblockUndo(`${subject} ${verb}`, undo);
}

export async function deleteCalendarOccurrence(occurrence: TimeblockOccurrence, scope: SeriesScope) {
  const undo = await useTimeblocks.getState().removeOccurrence(occurrence, scope);
  if (undo) showTimeblockUndo(occurrence.recurring && scope === "all" ? "Series deleted" : "Block deleted", undo);
}
