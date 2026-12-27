"use client";

import type { SeriesScope } from "@/hooks/useTimeblocks";
import { PRIMARY, QUIET } from "./calendar-shared";

export function SeriesChoice({
  action,
  busy,
  onChoose,
  onCancel,
}: {
  action: string;
  busy?: boolean;
  onChoose: (scope: SeriesScope) => void;
  onCancel: () => void;
}) {
  return (
    <div
      className="space-y-2 rounded-xl bg-muted/60 p-3"
      role="group"
      aria-label="Choose series scope"
    >
      <p className="text-sm font-medium">{action}</p>
      <div className="flex flex-wrap gap-1">
        <button
          type="button"
          disabled={busy}
          className={PRIMARY}
          onClick={() => onChoose("this")}
        >
          Only this one
        </button>
        <button
          type="button"
          disabled={busy}
          className={QUIET}
          onClick={() => onChoose("all")}
        >
          All in series
        </button>
        <button
          type="button"
          disabled={busy}
          className={QUIET}
          onClick={onCancel}
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
