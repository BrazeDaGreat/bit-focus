"use client";

import { useOnline } from "@/components/OfflineIndicator";
import { cn } from "@/lib/utils";

export type SaveStatus = "saving" | "saved" | "error";

export function SaveStatusIndicator({ status, className, detail }: {
  status: SaveStatus;
  className?: string;
  detail?: string;
}) {
  const online = useOnline();
  const offline = !online && status === "saved";
  const label = status === "error" ? "Save failed" : status === "saving" ? "Saving…" : offline ? "Offline" : "Saved";
  const description = detail ?? (offline ? "Saved on this device." : undefined);

  return (
    <span role="status" title={description}
      className={cn("shrink-0 text-xs text-muted-foreground", status === "error" && "text-destructive", className)}>
      {label}
      {description && <span className="sr-only">. {description}</span>}
    </span>
  );
}
