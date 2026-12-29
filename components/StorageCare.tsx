/**
 * Storage Care
 *
 * Invisible component that looks after data kept only in this browser. After
 * the first saved session it asks the browser not to evict it, and it now and
 * then suggests a backup to someone without a sync account. At most one of
 * the two speaks per visit. The rules live in `lib/storage-care.ts`.
 *
 * @fileoverview Storage protection request and backup reminder
 */

"use client";

import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { usePomoStatus } from "@/hooks/PomoContext";
import { useQuietFocus } from "@/hooks/useQuietFocus";
import { useAuth } from "@/hooks/useAuth";
import { useFocus } from "@/hooks/useFocus";
import { usePreferences } from "@/hooks/usePreferences";
import db from "@/lib/db";
import {
  BACKUP_REMINDED_KEY,
  STORAGE_EXPLAINED_KEY,
  backupReminderDue,
  protectionStep,
} from "@/lib/storage-care";
import { BACKUP_HEALTH_EVENT, lastCompleteBackupAt, readStorageHealth } from "@/lib/storage-health";

/** Let the "session saved" toast land first. */
const PROTECT_DELAY_MS = 2_000;
const REMINDER_DELAY_MS = 8_000;
const REMINDER_TOAST_ID = "backup-reminder";

function readDevice(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** False when it can't be remembered, so the caller stays quiet instead of repeating itself. */
function rememberOnDevice(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

async function persistPermission(): Promise<PermissionState | null> {
  try {
    return (await navigator.permissions.query({ name: "persistent-storage" })).state;
  } catch {
    return null;
  }
}

/** The button was pressed, so the outcome is worth saying. */
async function protectStorage(): Promise<void> {
  try {
    const granted = await navigator.storage.persist();
    toast[granted ? "success" : "info"](
      granted ? "Browser storage protection enabled." : "Your browser did not enable storage protection. Keep a backup file too."
    );
    window.dispatchEvent(new Event(BACKUP_HEALTH_EVENT));
  } catch {
    toast.error("Storage protection is unavailable. Keep a backup file too.");
  }
}

async function downloadBackup(): Promise<void> {
  try {
    const { default: SaveManager } = await import("@/lib/SaveManager");
    await SaveManager.exportData({ includeAttachments: true });
    toast.success("Complete backup download started. Check your downloads.", { id: "backup-export" });
  } catch (error) {
    console.error("Backup export failed:", error);
    toast.error("Export failed. Try again.");
  }
}

export default function StorageCare(): null {
  // Only a signal to look again: sessions may not be loaded on this page.
  const sessionsHeld = useFocus((s) => s.focusSessions.length);
  const authReady = useAuth((s) => s.ready);
  const signedIn = useAuth((s) => s.user !== null);
  const { getTimer } = usePomoStatus();
  const quiet = useQuietFocus();
  const spoke = useRef(false);

  useEffect(() => {
    if (quiet) return;
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const [sessions, health, permission] = await Promise.all([
          db.focus.count(),
          readStorageHealth(),
          persistPermission(),
        ]);
        if (!active) return;
        const step = protectionStep({
          sessions,
          persisted: health.persisted,
          canPersist: health.canPersist,
          permission,
          neverPrompts: "userAgentData" in navigator,
          explained: readDevice(STORAGE_EXPLAINED_KEY) !== null,
        });
        if (step === "persist") await navigator.storage.persist();
        if (step !== "explain" || spoke.current || !rememberOnDevice(STORAGE_EXPLAINED_KEY, "1")) return;
        spoke.current = true;
        toast("Keep your focus history safe", {
          id: "storage-protection",
          description: "Your browser can clear this app's data when space runs low. Protection asks it not to.",
          duration: Infinity,
          closeButton: true,
          action: { label: "Protect my data", onClick: () => void protectStorage() },
        });
      } catch {
        // Protection is a bonus: a browser that refuses changes nothing here.
      }
    }, PROTECT_DELAY_MS);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [sessionsHeld, quiet]);

  useEffect(() => {
    if (!authReady || signedIn || quiet) return;
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const sessions = await db.focus.count();
        if (!active || spoke.current) return;
        const due = backupReminderDue({
          authReady,
          signedIn,
          autoBackup: usePreferences.getState().autoBackup,
          timerRunning: getTimer().isRunning,
          sessions,
          lastBackupAt: lastCompleteBackupAt(),
          lastRemindedAt: Number(readDevice(BACKUP_REMINDED_KEY)) || null,
        });
        if (!due || !rememberOnDevice(BACKUP_REMINDED_KEY, String(Date.now()))) return;
        spoke.current = true;
        toast("Back up your focus history", {
          id: REMINDER_TOAST_ID,
          description: "It is stored only in this browser. A backup file keeps a copy somewhere else.",
          duration: Infinity,
          action: { label: "Download backup", onClick: () => void downloadBackup() },
          cancel: { label: "Not now", onClick: () => {} },
        });
      } catch {
        // An unreadable database is reported where its data is shown.
      }
    }, REMINDER_DELAY_MS);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [authReady, signedIn, getTimer, quiet]);

  // Nothing about backups belongs on top of a running session.
  useEffect(() => {
    if (quiet) {
      toast.dismiss(REMINDER_TOAST_ID);
      toast.dismiss("storage-protection");
    }
  }, [quiet]);

  return null;
}
