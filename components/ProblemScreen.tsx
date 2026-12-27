/**
 * Problem Screen
 *
 * The panel shown when part of the app cannot run. Plain markup with no
 * providers, so it also works when the root layout itself has failed.
 *
 * @fileoverview Shared frame for crash and recovery views
 */

import type { JSX, ReactNode } from "react";
import { cn } from "@/lib/utils";

const BUTTON =
  "h-10 rounded-lg px-3 text-sm font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60";

export const PRIMARY_BUTTON = cn(BUTTON, "bg-primary text-primary-foreground hover:bg-primary/90");
export const QUIET_BUTTON = cn(BUTTON, "text-muted-foreground hover:bg-muted/60 hover:text-foreground");

export default function ProblemScreen({
  title,
  message,
  fullScreen = false,
  children,
}: {
  title: string;
  message: string;
  /** Nothing else is on screen: fill it and say which app this is. */
  fullScreen?: boolean;
  /** The actions. */
  children: ReactNode;
}): JSX.Element {
  return (
    <div
      className={cn(
        "flex w-full flex-1 flex-col items-center justify-center gap-4 p-4 sm:p-6",
        fullScreen && "min-h-screen bg-background text-foreground"
      )}
    >
      {fullScreen && (
        <span className="font-mono text-sm tracking-[0.3em] text-muted-foreground">BIT·FOCUS</span>
      )}
      <div role="alert" className="w-full max-w-md rounded-2xl border bg-card p-5 shadow-xs">
        <h1 className="text-base font-semibold tracking-tight">{title}</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">{message}</p>
        <div className="mt-4 flex flex-wrap gap-2">{children}</div>
      </div>
    </div>
  );
}
