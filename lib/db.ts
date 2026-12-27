/**
 * Database Configuration - IndexedDB Schema and Management (Enhanced with Project Management + Quick Links)
 *
 * This module defines the database schema and configuration for the BIT Focus
 * application using Dexie.js as an IndexedDB wrapper. Updated to include
 * project management functionality with projects, milestones, issues, and quick links.
 *
 * Database Schema:
 * - Configuration: User settings including preferred currency
 * - Focus: Focus session tracking and analytics
 * - Notes: Hierarchical pages, trash, and compressed synced image assets
 * - Projects: Project management with markdown notes and quick links
 * - Milestones: Project milestones with budgets and deadlines
 * - Issues: Issue tracking within milestones
 *
 * Features:
 * - Type-safe database operations with TypeScript
 * - Automatic primary key generation
 * - Indexed fields for efficient querying
 * - Structured data models for consistency
 * - Version management for schema evolution
 * - Project management with hierarchical structure
 * - Quick links for project-related URLs
 *
 * Dependencies:
 * - Dexie.js for IndexedDB abstraction
 * - TypeScript for type safety
 *
 * @fileoverview Database schema with project management and quick links capabilities
 * @author BIT Focus Development Team
 * @since v0.1.0-alpha
 * @updated v0.10.2-lts - Added quick links support to projects
 */

import Dexie from "dexie";
import type { Task, TaskFilter } from "./tasks";
import type { Note, NoteAsset, NoteVersion } from "./notes";
import { migrateTasks } from "./task-migration";

/**
 * Globally Unique Row Identity
 *
 * Local primary keys are auto-incrementing numbers, which means two devices
 * independently mint focus session 7 and neither can tell them apart. Every
 * syncable row therefore also carries a `uid`: a UUID minted once, on the
 * device that created the row, and never reused. Sync speaks only in uids.
 *
 * Optional on the type because rows created before v0.21.0 predate it; the
 * database upgrade backfills them, so a row without one exists only inside
 * that migration.
 */
export interface Syncable {
  /** Stable cross-device identity for this row. */
  uid?: string;
}

/** Device-local files. Blob contents never enter cross-device sync. */
export interface TaskAttachment {
  id?: number;
  uid: string;
  taskUid: string;
  name: string;
  type: string;
  size: number;
  blob: Blob;
  createdAt: Date;
}

/**
 * Per-Row Sync Bookkeeping
 *
 * One entry per syncable row, holding the causal stamp of its last known
 * change and whether that change still needs pushing. Kept beside the domain
 * tables rather than inside them so sync metadata never leaks into exports,
 * UI state, or the shape a feature expects to read back.
 */
export interface SyncStateRow {
  /** Registry key of the collection the row belongs to. */
  col: string;
  /** The row's stable identity. */
  uid: string;
  /** Hybrid logical clock stamp of the row's last known change. */
  hlc: string;
  /** 1 when the local version has not been pushed yet. Indexed, so 0/1. */
  dirty: number;
  /** 1 when the row has been deleted locally and awaits a tombstone push. */
  deleted: number;
}

/** Engine bookkeeping that outlives a reload: pull cursor, seed status. */
export interface SyncMetaRow {
  key: string;
  value: string;
}

/** A full pre-migration copy of local data, kept as a recovery net. */
export interface SyncBackupRow {
  id?: number;
  createdAt: Date;
  label: string;
  payload: string;
}

/**
 * How a timeblock repeats. The block's own start and end are the first
 * occurrence; later ones are expanded on read (see `lib/timeblocks.ts`).
 * Weekday numbers follow `Date#getDay`: 0 is Sunday.
 */
export interface TimeblockRecurrence {
  freq: "daily" | "weekdays" | "weekly";
  /** Weekly only: the weekdays it repeats on. */
  days?: number[];
  /** Last day it repeats on (`yyyy-MM-dd`, inclusive). Open-ended when absent. */
  until?: string;
}

export interface TimeBlock extends Syncable {
  id?: number;
  tag: string;
  startTime: Date;
  endTime: Date;
  title?: string;
  taskUid?: string;
  projectUid?: string;
  /** Present on the first block of a repeating series. */
  recurrence?: TimeblockRecurrence;
  /** Series only: occurrence days (`yyyy-MM-dd`) removed or edited on their own. */
  exceptions?: string[];
  /** A single occurrence edited apart from its series: the series block's uid. */
  seriesUid?: string;
  /** Timer mode to switch to when the block is started. */
  timerMode?: "standard" | "pomodoro";
}

/** One block in a saved day plan, timed in minutes from midnight. */
export interface TimeblockTemplateBlock {
  tag: string;
  title?: string;
  taskUid?: string;
  projectUid?: string;
  startMinutes: number;
  endMinutes: number;
  timerMode?: "standard" | "pomodoro";
}

/** A reusable day of timeblocks ("Deep work day", "Uni day"). */
export interface TimeblockTemplate extends Syncable {
  id?: number;
  name: string;
  blocks: TimeblockTemplateBlock[];
  createdAt: Date;
  updatedAt: Date;
}

export interface AIChat extends Syncable {
  id: string;
  title: string;
  modelId: string;
  provider: string;
  messages: string;
  createdAt: Date;
  updatedAt: Date;
  /** Pinned chats sort above the rest in the history rail. */
  pinned?: boolean;
  /** JSON array of {@link ContextSourceId} attached to this conversation. */
  contextSources?: string;
}

export interface AIConfig {
  key: string;
  baseUrl?: string;
  apiKey?: string;
  groqApiKey?: string;
  googleApiKey?: string;
  customContextEnabled: boolean;
  customPrompt: string;
  defaultModelId: string;
}

/**
 * Quick Link Interface
 *
 * Defines the structure of a quick link within a project.
 */
export interface QuickLink {
  /** Unique identifier for the quick link */
  id?: string;
  /** Display title for the link */
  title: string;
  /** Target URL */
  url: string;
}

/**
 * Reward Item Interface
 *
 * Defines the structure of items in the rewards shop
 */
export interface RewardItem extends Syncable {
  id?: number;
  title: string;
  description?: string;
  /**
   * Price. In hundredths of a gem once `unit` is "gem"; rows without `unit`
   * predate v0.25.0 and hold focus minutes (converted on load).
   */
  cost: number;
  category?: string;
  /** Legacy icon: an index into the pre-v0.25.0 icon list. Replaced by `icon`. */
  emoji?: string;
  /** Icon id from `REWARD_ICONS`, or a literal emoji. */
  icon?: string;
  /** Set once `cost` is stored in hundredths of a gem. */
  unit?: "gem";
  /** Shown before unpinned items. */
  pinned?: boolean;
  /** Kept but left out of the shop until shown again. */
  hidden?: boolean;
  /** The one item being saved up for. */
  goal?: boolean;
  /** At most `count` redemptions per calendar day or week (Monday start). */
  limit?: { count: number; period: "day" | "week" };
  /** Percent added to the price for each redemption this week. */
  priceStep?: number;
  /** Uids of the items this bundle contains. Present only on bundles. */
  bundle?: string[];
  createdAt: Date;
  updatedAt: Date;
}

/** Kinds of balance change in the rewards ledger. */
export type RewardTxKind =
  | "opening" // Balance carried over from before the ledger existed
  | "earn" // Focus session
  | "redeem" // Shop item or bundle
  | "add" // Added by hand
  | "throw" // Thrown away
  | "loan" // Loan paid out
  | "repay"; // Loan repayment, by hand or taken from earnings

/**
 * One balance change. The balance is the sum of every `amount`.
 *
 * Rows sync individually, so earning on two devices merges rather than one
 * device's balance overwriting the other's.
 */
export interface RewardTransaction extends Syncable {
  id?: number;
  uid: string;
  kind: RewardTxKind;
  /** Signed change in hundredths of a gem. */
  amount: number;
  at: Date;
  /** Rows written by one action share a group; undo removes the group. */
  group?: string;
  note?: string;
  /** Redeemed item (or bundle) uid. */
  itemUid?: string;
  /** Item title at redemption, so history survives deleting the item. */
  itemTitle?: string;
  /** Contents of a redeemed bundle, for limits and stats. */
  bundleItemUids?: string[];
  /** Category at redemption, for stats. */
  category?: string;
  /** Tag and focused seconds of an earning. */
  tag?: string;
  seconds?: number;
  /** For "repay": the loan's uid. For "loan": unset (the row's own uid). */
  loanUid?: string;
  /** For "loan": interest charged on top of the principal, in percent. */
  interestPercent?: number;
  /** For "loan": share of each earning taken to repay it, in percent. */
  repayPercent?: number;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Special Discount Interface
 *
 * Defines discount configurations for the rewards system
 */
export interface SpecialDiscount extends Syncable {
  id?: number;
  title: string;
  percentage: number; // 0-100
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * BIT Focus Database Class with Project Management and Quick Links
 *
 * Extends Dexie to provide a type-safe database interface for the BIT Focus
 * application including comprehensive project management capabilities and quick links.
 *
 * @class
 * @extends {Dexie}
 */
class BitFocusDB extends Dexie {
  /**
   * Configuration Table (Enhanced with Currency)
   */
  configuration: Dexie.Table<
    { name: string; dob: Date | null; webhook: string; currency: string; sendWebhookUpdates?: boolean; featureToggles?: Record<string, boolean> } & Syncable,
    string
  >;

  /**
   * Focus Sessions Table
   */
  focus: Dexie.Table<
    { id?: number; tag: string; startTime: Date; endTime: Date; taskUid?: string; projectUid?: string } & Syncable,
    number
  >;

  /**
   * Notes Table
   */
  notes: Dexie.Table<Note & Syncable, number>;
  /** Compressed images referenced by asset uid from note content. */
  noteAssets: Dexie.Table<NoteAsset, number>;
  /** Earlier bodies of pages, kept on this device only. Never synced or backed up. */
  noteVersions: Dexie.Table<NoteVersion, number>;

  /**
   * Projects Table (Enhanced with Quick Links)
   */
  projects: Dexie.Table<
    {
      id?: number;
      title: string;
      status: "Scheduled" | "Active" | "Closed";
      notes: string;
      icon?: string;
      version: string;
      quickLinks: QuickLink[];
      createdAt: Date;
      updatedAt: Date;
    } & Syncable,
    number
  >;

  /**
   * Milestones Table
   */
  milestones: Dexie.Table<
    {
      id?: number;
      projectId: number;
      title: string;
      status: "Scheduled" | "Active" | "Closed" | "Paid";
      deadline?: Date;
      budget: number;
      createdAt: Date;
      updatedAt: Date;
    } & Syncable,
    number
  >;

  /**
   * Issues Table
   */
  issues: Dexie.Table<
    {
      id?: number;
      milestoneId: number;
      title: string;
      label: string;
      dueDate?: Date;
      status: "Open" | "Close";
      description: string;
      createdAt: Date;
      updatedAt: Date;
    } & Syncable,
    number
  >;

  /**
   * Reward Items Table
   */
  rewards: Dexie.Table<RewardItem, number>;

  /**
   * Special Discounts Table
   */
  discounts: Dexie.Table<SpecialDiscount, number>;

  /** Rewards balance changes; the balance is their sum. */
  rewardLedger: Dexie.Table<RewardTransaction, number>;

  timeblocks: Dexie.Table<TimeBlock, number>;
  timeblockTemplates: Dexie.Table<TimeblockTemplate, number>;
  tasks: Dexie.Table<Task, number>;
  taskAttachments: Dexie.Table<TaskAttachment, number>;
  taskFilters: Dexie.Table<TaskFilter, number>;
  aiChats: Dexie.Table<AIChat, string>;
  aiConfig: Dexie.Table<AIConfig, string>;

  /**
   * Per-Row Sync Bookkeeping Table
   *
   * Compound-keyed on `[col+uid]`. Every syncable row that has ever been
   * touched has an entry here recording when it last changed and whether that
   * change still owes the server a push. Deleted rows keep their entry as a
   * tombstone — without one, a delete looks exactly like a row that has not
   * arrived yet, and the next pull would resurrect it.
   */
  syncState: Dexie.Table<SyncStateRow, [string, string]>;

  /** Engine bookkeeping: pull cursor, seed status, last successful sync. */
  syncMeta: Dexie.Table<SyncMetaRow, string>;

  /** Pre-migration copies of local data, kept as a recovery net. */
  syncBackup: Dexie.Table<SyncBackupRow, number>;

  constructor() {
    super("BitFocusDB");

    // Database version 1 schema definition (original)
    this.version(1).stores({
      configuration: "name",
      focus: "++id, tag, startTime, endTime",
      tasks: "++id, task, duedate, tags",
      notes: "++id, title, type, parentId, createdAt, updatedAt",
    });

    // Database version 2 schema definition (add priority to tasks)
    this.version(2)
      .stores({
        configuration: "name",
        focus: "++id, tag, startTime, endTime",
        tasks: "++id, task, duedate, tags, priority",
        notes: "++id, title, type, parentId, createdAt, updatedAt",
      })
      .upgrade((tx) => {
        return tx
          .table("tasks")
          .toCollection()
          .modify((task) => {
            if (task.priority === undefined) {
              task.priority = 1;
            }
          });
      });

    // Database version 3 schema definition (add completion tracking)
    this.version(3)
      .stores({
        configuration: "name",
        focus: "++id, tag, startTime, endTime",
        tasks: "++id, task, duedate, tags, priority, completed",
        notes: "++id, title, type, parentId, createdAt, updatedAt",
      })
      .upgrade((tx) => {
        return tx
          .table("tasks")
          .toCollection()
          .modify((task) => {
            if (task.completed === undefined) {
              task.completed = false;
            }
            if (task.completedSubtasks === undefined) {
              task.completedSubtasks = new Array(
                task.subtasks?.length || 0,
              ).fill(false);
            }
          });
      });

    // Database version 4 schema definition (add project management and currency)
    this.version(4)
      .stores({
        configuration: "name",
        focus: "++id, tag, startTime, endTime",
        tasks: "++id, task, duedate, tags, priority, completed",
        notes: "++id, title, type, parentId, createdAt, updatedAt",
        projects: "++id, title, status, createdAt, updatedAt",
        milestones:
          "++id, projectId, title, status, deadline, createdAt, updatedAt",
        issues:
          "++id, milestoneId, title, label, dueDate, status, createdAt, updatedAt",
      })
      .upgrade((tx) => {
        // Add currency field to existing configurations
        return tx
          .table("configuration")
          .toCollection()
          .modify((config) => {
            if (config.currency === undefined) {
              config.currency = "USD"; // Default currency
            }
          });
      });

    // Database version 5 schema definition (add quick links to projects)
    this.version(5)
      .stores({
        configuration: "name",
        focus: "++id, tag, startTime, endTime",
        tasks: "++id, task, duedate, tags, priority, completed",
        notes: "++id, title, type, parentId, createdAt, updatedAt",
        projects: "++id, title, status, createdAt, updatedAt",
        milestones:
          "++id, projectId, title, status, deadline, createdAt, updatedAt",
        issues:
          "++id, milestoneId, title, label, dueDate, status, createdAt, updatedAt",
      })
      .upgrade((tx) => {
        // Add quickLinks field to existing projects
        return tx
          .table("projects")
          .toCollection()
          .modify((project) => {
            if (project.quickLinks === undefined) {
              project.quickLinks = [];
            }
          });
      });

    // Database version 6 schema definition (add rewards system)
    this.version(6).stores({
      configuration: "name",
      focus: "++id, tag, startTime, endTime",
      tasks: "++id, task, duedate, tags, priority, completed",
      notes: "++id, title, type, parentId, createdAt, updatedAt",
      projects: "++id, title, status, createdAt, updatedAt",
      milestones:
        "++id, projectId, title, status, deadline, createdAt, updatedAt",
      issues:
        "++id, milestoneId, title, label, dueDate, status, createdAt, updatedAt",
      rewards: "++id, title, cost, category, createdAt, updatedAt",
      discounts: "++id, title, percentage, active, createdAt, updatedAt",
    });

    // Database version 7 schema definition (add excalidraw scenes)
    this.version(7).stores({
      configuration: "name",
      focus: "++id, tag, startTime, endTime",
      tasks: "++id, task, duedate, tags, priority, completed",
      notes: "++id, title, type, parentId, createdAt, updatedAt",
      projects: "++id, title, status, createdAt, updatedAt",
      milestones:
        "++id, projectId, title, status, deadline, createdAt, updatedAt",
      issues:
        "++id, milestoneId, title, label, dueDate, status, createdAt, updatedAt",
      rewards: "++id, title, cost, category, createdAt, updatedAt",
      discounts: "++id, title, percentage, active, createdAt, updatedAt",
      excalidraw: "++id, title, createdAt, updatedAt",
    });

    // Database version 8 schema definition (flexible excalidraw IDs)
    // We can't change primary key of 'excalidraw', so we create 'excalidraw_v2'
    this.version(8).stores({
      excalidraw: null, // Delete old table
      excalidraw_v2: "id, title, createdAt, updatedAt",
    });

    // Database version 9 schema definition (AI chat)
    this.version(9).stores({
      ai_chats: "id, createdAt, updatedAt",
      ai_config: "key",
    });

    // Database version 10 schema definition (add sendWebhookUpdates toggle)
    this.version(10)
      .stores({})
      .upgrade((tx) => {
        return tx
          .table("configuration")
          .toCollection()
          .modify((config) => {
            if (config.sendWebhookUpdates === undefined) {
              config.sendWebhookUpdates = true;
            }
          });
      });

    // Database version 11 schema definition (add calendar timeblocks)
    this.version(11).stores({
      timeblocks: "++id, tag, startTime, endTime",
    });

    // Database version 12 schema definition (cross-device sync identity)
    //
    // Auto-incrementing keys are local facts: device A and device B both mint
    // focus session 7 for entirely different sessions. Every syncable table
    // gains a `uid` — unique so the database itself rejects a duplicate rather
    // than quietly forking a record — plus the three tables the sync engine
    // needs to track causality, its pull position, and a recovery copy.
    this.version(12)
      .stores({
        configuration: "name, &uid",
        focus: "++id, tag, startTime, endTime, &uid",
        notes: "++id, title, type, parentId, createdAt, updatedAt, &uid",
        projects: "++id, title, status, createdAt, updatedAt, &uid",
        milestones:
          "++id, projectId, title, status, deadline, createdAt, updatedAt, &uid",
        issues:
          "++id, milestoneId, title, label, dueDate, status, createdAt, updatedAt, &uid",
        rewards: "++id, title, cost, category, createdAt, updatedAt, &uid",
        discounts: "++id, title, percentage, active, createdAt, updatedAt, &uid",
        excalidraw_v2: "id, title, createdAt, updatedAt, &uid",
        timeblocks: "++id, tag, startTime, endTime, &uid",
        sync_state: "[col+uid], col, dirty",
        sync_meta: "key",
        sync_backup: "++id, createdAt",
      })
      .upgrade(async (tx) => {
        // Mint an identity for every row that predates sync. Done inside the
        // upgrade transaction so a row can never be observed without one.
        const mint = () =>
          typeof crypto !== "undefined" && "randomUUID" in crypto
            ? crypto.randomUUID()
            : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;

        const tables = [
          "configuration",
          "focus",
          "notes",
          "projects",
          "milestones",
          "issues",
          "rewards",
          "discounts",
          "excalidraw_v2",
          "timeblocks",
        ];

        for (const name of tables) {
          await tx
            .table(name)
            .toCollection()
            .modify((row: Syncable) => {
              if (!row.uid) row.uid = mint();
            });
        }
      });

    // Keep the deprecated `tasks` table intact; modern task records use a new
    // table so old task data can be converted without changing primary keys.
    this.version(13).stores({
      task_items: "++id, &uid, projectId, dueDate, completedAt, deletedAt, *tags, order",
      task_filters: "++id, &uid, name",
      focus: "++id, tag, startTime, endTime, &uid, taskUid, projectUid",
      timeblocks: "++id, tag, startTime, endTime, &uid, taskUid, projectUid",
    }).upgrade(async (tx) => {
      await tx.table("sync_backup").add({ createdAt: new Date(), label: "Before projects-to-tasks migration",
        payload: JSON.stringify({ projects: await tx.table("projects").toArray(), milestones: await tx.table("milestones").toArray(), issues: await tx.table("issues").toArray(), tasks: await tx.table("tasks").toArray() }) });
      await migrateTasks(tx);
      // Older clients may have skipped unknown task collections while still
      // advancing their cursor. Re-read history once when upgrading.
      await tx.table("sync_meta").delete("cursor");
    });

    // Excalidraw was removed in v0.23.2: drop its table and its sync records.
    this.version(14).stores({
      excalidraw_v2: null,
    }).upgrade(async (tx) => {
      await tx.table("sync_state").where("col").equals("excalidraw").delete();
    });

    this.version(15).stores({
      task_items: "++id, &uid, projectId, parentId, dueDate, completedAt, deletedAt, *tags, order",
      task_attachments: "++id, &uid, taskUid, createdAt",
    });

    this.version(16).stores({
      notes: "++id, title, type, parentId, createdAt, updatedAt, &uid, deletedAt, order",
      note_assets: "++id, &uid, noteUid, createdAt",
    });

    // Repeating timeblocks need no index; templates get their own table.
    this.version(17).stores({
      timeblock_templates: "++id, &uid, name, updatedAt",
    });

    // Rewards ledger (v0.25.0). Item price conversion happens on load, not
    // here, because rows from devices not yet updated keep arriving by sync.
    this.version(18).stores({
      reward_ledger: "++id, &uid, kind, at, itemUid, loanUid, group",
    });

    // Page history (v0.25.2). Device-local, like task-note drafts.
    this.version(19).stores({
      note_versions: "++id, noteUid, at, [noteUid+at]",
    });

    // Table reference assignment
    this.tasks = this.table("task_items");
    this.taskAttachments = this.table("task_attachments");
    this.taskFilters = this.table("task_filters");
    this.timeblocks = this.table("timeblocks");
    this.timeblockTemplates = this.table("timeblock_templates");
    this.configuration = this.table("configuration");
    this.focus = this.table("focus");
    this.notes = this.table("notes");
    this.noteAssets = this.table("note_assets");
    this.noteVersions = this.table("note_versions");
    this.projects = this.table("projects");
    this.milestones = this.table("milestones");
    this.issues = this.table("issues");
    this.rewards = this.table("rewards");
    this.discounts = this.table("discounts");
    this.rewardLedger = this.table("reward_ledger");
    this.aiChats = this.table("ai_chats");
    this.aiConfig = this.table("ai_config");
    this.syncState = this.table("sync_state");
    this.syncMeta = this.table("sync_meta");
    this.syncBackup = this.table("sync_backup");
  }
}

// Export singleton database instance
const db = new BitFocusDB();
export default db;

/**
 * Open the database when it is not open yet. Dexie opens by itself on first
 * use, but after a failed open it rejects every read until told to try again,
 * so anything offering a retry has to go through here.
 */
export async function ensureOpen(): Promise<void> {
  if (!db.isOpen()) await db.open();
}
