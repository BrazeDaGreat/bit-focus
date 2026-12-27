/**
 * Storage Care
 *
 * When to ask the browser to keep this app's data, and when to suggest a
 * backup to someone whose history lives only here. The decisions are pure;
 * `components/StorageCare.tsx` gathers the facts and shows the toasts.
 *
 * @fileoverview Decisions behind storage protection and the backup reminder
 */

/** Device-local: this browser has already explained storage protection. */
export const STORAGE_EXPLAINED_KEY = "bitfocus.storageProtectionExplained";
/** Device-local: when the backup reminder was last shown here. */
export const BACKUP_REMINDED_KEY = "bitfocus.lastBackupReminder";

export const BACKUP_REMINDER_MIN_SESSIONS = 10;
/** How recent a backup, or a reminder, keeps the next one quiet. */
export const BACKUP_QUIET_MS = 14 * 24 * 60 * 60 * 1000;

/** `persist` asks quietly; `explain` says why first, because the browser will prompt. */
export type ProtectionStep = "none" | "persist" | "explain";

export interface ProtectionFacts {
  sessions: number;
  /** null when the browser can't say. */
  persisted: boolean | null;
  canPersist: boolean;
  /** The `persistent-storage` permission, or null when the browser can't say. */
  permission: PermissionState | null;
  /** Chromium decides on its own, even while the permission reads "prompt". */
  neverPrompts: boolean;
  explained: boolean;
}

export function protectionStep(facts: ProtectionFacts): ProtectionStep {
  if (facts.sessions < 1 || !facts.canPersist || facts.persisted !== false) return "none";
  if (facts.neverPrompts || (facts.permission !== null && facts.permission !== "prompt")) return "persist";
  return facts.explained ? "none" : "explain";
}

export interface ReminderFacts {
  authReady: boolean;
  signedIn: boolean;
  autoBackup: boolean;
  timerRunning: boolean;
  sessions: number;
  lastBackupAt: number | null;
  lastRemindedAt: number | null;
}

export function backupReminderDue(facts: ReminderFacts, now: number = Date.now()): boolean {
  const recent = (at: number | null) => at !== null && now - at < BACKUP_QUIET_MS;
  return (
    facts.authReady &&
    !facts.signedIn &&
    !facts.autoBackup &&
    !facts.timerRunning &&
    facts.sessions >= BACKUP_REMINDER_MIN_SESSIONS &&
    !recent(facts.lastBackupAt) &&
    !recent(facts.lastRemindedAt)
  );
}
