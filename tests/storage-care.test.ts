import test from "node:test";
import assert from "node:assert/strict";
import {
  BACKUP_QUIET_MS,
  backupReminderDue,
  protectionStep,
  type ProtectionFacts,
  type ReminderFacts,
} from "../lib/storage-care";

const protection: ProtectionFacts = {
  sessions: 1,
  persisted: false,
  canPersist: true,
  permission: "prompt",
  neverPrompts: false,
  explained: false,
};

const reminder: ReminderFacts = {
  authReady: true,
  signedIn: false,
  autoBackup: false,
  timerRunning: false,
  sessions: 10,
  lastBackupAt: null,
  lastRemindedAt: null,
};

test("protection waits for a saved session and unprotected storage", () => {
  assert.equal(protectionStep({ ...protection, sessions: 0 }), "none");
  assert.equal(protectionStep({ ...protection, persisted: true }), "none");
  assert.equal(protectionStep({ ...protection, persisted: null }), "none");
  assert.equal(protectionStep({ ...protection, canPersist: false }), "none");
});

test("protection asks quietly when the browser will not prompt", () => {
  assert.equal(protectionStep({ ...protection, permission: "granted" }), "persist");
  assert.equal(protectionStep({ ...protection, permission: "denied" }), "persist");
  assert.equal(protectionStep({ ...protection, neverPrompts: true }), "persist");
  assert.equal(protectionStep({ ...protection, neverPrompts: true, permission: null, explained: true }), "persist");
});

test("protection explains itself once when a prompt is possible", () => {
  assert.equal(protectionStep(protection), "explain");
  assert.equal(protectionStep({ ...protection, permission: null }), "explain");
  assert.equal(protectionStep({ ...protection, explained: true }), "none");
});

test("the backup reminder needs history that lives only here", () => {
  assert.equal(backupReminderDue(reminder), true);
  assert.equal(backupReminderDue({ ...reminder, sessions: 9 }), false);
  assert.equal(backupReminderDue({ ...reminder, authReady: false }), false);
  assert.equal(backupReminderDue({ ...reminder, signedIn: true }), false);
  assert.equal(backupReminderDue({ ...reminder, autoBackup: true }), false);
  assert.equal(backupReminderDue({ ...reminder, timerRunning: true }), false);
});

test("a recent backup or reminder keeps it quiet for 14 days", () => {
  const now = 1_800_000_000_000;
  const recent = now - BACKUP_QUIET_MS + 1;
  const old = now - BACKUP_QUIET_MS;
  assert.equal(backupReminderDue({ ...reminder, lastBackupAt: recent }, now), false);
  assert.equal(backupReminderDue({ ...reminder, lastRemindedAt: recent }, now), false);
  assert.equal(backupReminderDue({ ...reminder, lastBackupAt: old, lastRemindedAt: old }, now), true);
});
