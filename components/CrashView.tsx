/**
 * Crash View
 *
 * What the error boundaries show: what went wrong, a way back, and a way to
 * take the data out. A part that failed to download gets its own wording.
 *
 * @fileoverview Body of the page and app error boundaries
 */

"use client";

import { useEffect, useState, type JSX } from "react";
import ProblemScreen, { PRIMARY_BUTTON, QUIET_BUTTON } from "@/components/ProblemScreen";
import { useOnline } from "@/components/OfflineIndicator";
import { reloadApp } from "@/lib/app-reload";
import { isChunkLoadError } from "@/lib/chunk-error";

const KEPT = "Your data is still in this browser.";

export default function CrashView({
  error,
  reset,
  fullScreen = false,
}: {
  error: Error;
  reset: () => void;
  /** The whole app failed, not just the page inside it. */
  fullScreen?: boolean;
}): JSX.Element {
  const online = useOnline();
  const [backup, setBackup] = useState<"idle" | "busy" | "done" | "failed">("idle");

  useEffect(() => {
    console.error(error);
  }, [error]);

  const missingPart = isChunkLoadError(error);
  const updated = missingPart && online;

  const [title, message] = updated
    ? ["BIT Focus was updated", `Reload to get the new version. ${KEPT}`]
    : missingPart
      ? ["This part isn't available offline yet", `Reconnect, then try again. ${KEPT}`]
      : [
          fullScreen ? "BIT Focus stopped working" : "This page stopped working",
          `${KEPT} Try again, or reload if it keeps happening.`,
        ];

  const exportBackup = async () => {
    setBackup("busy");
    try {
      const { default: SaveManager } = await import("@/lib/SaveManager");
      await SaveManager.exportData();
      setBackup("done");
    } catch (failure) {
      console.error("Backup export failed:", failure);
      setBackup("failed");
    }
  };

  const tryAgain = (
    <button key="retry" type="button" onClick={reset} className={updated ? QUIET_BUTTON : PRIMARY_BUTTON}>
      Try again
    </button>
  );
  const reload = (
    <button key="reload" type="button" onClick={reloadApp} className={updated ? PRIMARY_BUTTON : QUIET_BUTTON}>
      Reload
    </button>
  );

  return (
    <ProblemScreen title={title} message={message} fullScreen={fullScreen}>
      {updated ? [reload, tryAgain] : [tryAgain, reload]}
      <button
        type="button"
        disabled={backup === "busy"}
        onClick={() => void exportBackup()}
        className={QUIET_BUTTON}
      >
        {backup === "busy" ? "Exporting…" : "Export backup"}
      </button>
      {backup === "done" && (
        <p role="status" className="w-full text-xs text-muted-foreground">
          Backup downloaded.
        </p>
      )}
      {backup === "failed" && (
        <p className="w-full text-xs text-destructive">
          Couldn&apos;t export the backup. Reload, then try again.
        </p>
      )}
    </ProblemScreen>
  );
}
