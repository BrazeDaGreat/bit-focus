/**
 * Load Error
 *
 * Shown in place of content that could not be read from the browser database,
 * so a failed read never looks like an empty list.
 *
 * @fileoverview Inline "couldn't load" well with a retry
 */

"use client";

import { useState, type JSX } from "react";
import { cn } from "@/lib/utils";

export default function LoadError({
  what,
  retry,
  className,
}: {
  /** What could not be loaded, as the end of a sentence: "your tasks". */
  what: string;
  /** Loads again. The button waits for it. */
  retry: () => Promise<unknown>;
  className?: string;
}): JSX.Element {
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    try {
      await retry();
    } catch {
      // The store keeps the failure, so this stays on screen.
    } finally {
      setBusy(false);
    }
  };

  return (
    <div role="alert" className={cn("rounded-xl bg-muted/40 p-4", className)}>
      <p className="text-sm font-medium">Couldn&apos;t load {what}</p>
      <p className="mt-1 text-xs text-muted-foreground">
        Your data is still in this browser. Close other BIT Focus tabs, then try again.
      </p>
      <button
        type="button"
        disabled={busy}
        onClick={() => void run()}
        className="mt-3 h-10 rounded-lg bg-muted px-3 text-sm font-medium transition-colors duration-150 hover:bg-muted/60 focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-60"
      >
        {busy ? "Loading…" : "Try again"}
      </button>
    </div>
  );
}
