import { create } from "zustand";
import db from "@/lib/db";
import type { TimeBlock, TimeblockTemplate, TimeblockTemplateBlock } from "@/lib/db";
import { createStoreLoader, loadErrorMessage } from "@/lib/store-loader";
import { previewDayShift, templateBlockTimes, type DayShiftPreview, type TimeblockOccurrence } from "@/lib/timeblocks";

export type { TimeBlock, TimeblockTemplate, TimeblockTemplateBlock, TimeblockOccurrence };

/** Which occurrences of a repeating block an edit or delete applies to. */
export type SeriesScope = "this" | "all";
export type UndoTimeblockChange = () => Promise<void>;

export class TimeblockUndoConflict extends Error {}

type DayShiftResult =
  | { status: "changed"; preview: DayShiftPreview }
  | { status: "applied"; undo: UndoTimeblockChange };

/** Fields of a block that can be set when creating it. */
export type TimeblockExtras = Partial<Omit<TimeBlock, "id" | "uid" | "tag" | "startTime" | "endTime" | "title">>;

interface TimeblocksState {
  timeblocks: TimeBlock[];
  templates: TimeblockTemplate[];
  /** True until the first load settles. A later refresh never sets it again. */
  loadingTimeblocks: boolean;
  /** Why the last load failed. Blocks already held stay in place. */
  loadError: string | null;
  addTimeblock: (tag: string, startTime: Date, endTime: Date, title?: string, extras?: TimeblockExtras) => Promise<TimeBlock>;
  loadTimeblocks: () => Promise<void>;
  /** Load when nothing is held yet, or the stored blocks changed. Use this on page visits. */
  ensureLoaded: () => Promise<void>;
  removeTimeblock: (id: number) => Promise<void>;
  editTimeblock: (id: number, updates: Partial<TimeBlock>) => Promise<void>;
  /**
   * Edit one occurrence. For a block that does not repeat, `scope` is ignored.
   * "this" detaches the occurrence from its series; "all" edits the series
   * (a time change moves every occurrence by the same amount).
   */
  editOccurrence: (occ: TimeblockOccurrence, updates: Partial<TimeBlock>, scope: SeriesScope) => Promise<UndoTimeblockChange | null>;
  /** Delete one occurrence, or its whole series with every detached edit. */
  removeOccurrence: (occ: TimeblockOccurrence, scope: SeriesScope) => Promise<UndoTimeblockChange | null>;
  /** Apply the reviewed shifts, or return a new preview if the plan changed. */
  applyDayShift: (preview: DayShiftPreview) => Promise<DayShiftResult>;
  saveTemplate: (name: string, blocks: TimeblockTemplateBlock[]) => Promise<void>;
  renameTemplate: (id: number, name: string) => Promise<void>;
  removeTemplate: (id: number) => Promise<void>;
  /** Add a template's blocks to each day in `days`. Returns how many blocks were made. */
  applyTemplate: (template: TimeblockTemplate, days: Date[]) => Promise<number>;
}

const mintUid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;

/** A stand-alone copy of one series occurrence, before `updates` are applied. */
function detachedCopy(occ: TimeblockOccurrence): TimeBlock {
  const { id: _id, uid: _uid, recurrence: _r, exceptions: _e, ...fields } = occ.block;
  void _id; void _uid; void _r; void _e;
  return { ...fields, uid: mintUid(), startTime: occ.start, endTime: occ.end, seriesUid: occ.block.uid };
}

interface BlockChange {
  before?: TimeBlock;
  after?: TimeBlock;
}

function changedFields(before: TimeBlock, after: TimeBlock) {
  const fields = new Set([...Object.keys(before), ...Object.keys(after)] as (keyof TimeBlock)[]);
  return [...fields].filter((key) => JSON.stringify(before[key]) !== JSON.stringify(after[key]));
}

async function readOccurrenceRow(occ: TimeblockOccurrence) {
  const row = await db.timeblocks.get(occ.block.id!);
  if (!row || row.uid !== occ.block.uid) throw new Error("This block is no longer available.");
  return row;
}

function readSeries(row: TimeBlock) {
  const uid = row.recurrence ? row.uid : row.seriesUid;
  return uid
    ? db.timeblocks.filter((block) => block.uid === uid || block.seriesUid === uid).toArray()
    : Promise.resolve([row]);
}

function skipOccurrence(block: TimeBlock, day: string): TimeBlock {
  return { ...block, exceptions: [...new Set([...(block.exceptions ?? []), day])] };
}

/** Apply and capture changes inside the transaction that read the original rows. */
async function writeBlockChanges(changes: BlockChange[]) {
  const written: BlockChange[] = [];
  for (const { before, after } of changes) {
    if (!after) await db.timeblocks.delete(before!.id!);
    else if (!before) {
      const id = await db.timeblocks.add(after);
      written.push({ after: { ...after, id } });
      continue;
    } else {
      if (!changedFields(before, after).length) continue;
      await db.timeblocks.put(after);
    }
    written.push({ before, after });
  }
  return written;
}

/** Revert only fields touched by this write. Abort the entire undo on a conflict. */
async function undoBlockChanges(changes: BlockChange[]) {
  await db.transaction("rw", db.timeblocks, async () => {
    for (const { before, after } of changes) {
      const id = (before ?? after)!.id!;
      const current = await db.timeblocks.get(id);
      if (!after && before) {
        if (current || (before.uid && await db.timeblocks.where("uid").equals(before.uid).first())) {
          throw new TimeblockUndoConflict();
        }
        await db.timeblocks.add(before);
      } else if (!current || current.uid !== after?.uid) {
        throw new TimeblockUndoConflict();
      } else if (!before) {
        if (changedFields(after!, current).length) throw new TimeblockUndoConflict();
        await db.timeblocks.delete(id);
      } else {
        const fields = changedFields(before, after!);
        const laterEdits = changedFields(after!, current);
        if (fields.some((key) => laterEdits.includes(key))) throw new TimeblockUndoConflict();
        const restored = { ...current };
        for (const key of fields) {
          if (Object.hasOwn(before, key)) Object.assign(restored, { [key]: before[key] });
          else delete restored[key];
        }
        await db.timeblocks.put(restored);
      }
    }
  });
}

export const useTimeblocks = create<TimeblocksState>((set) => {
  const loader = createStoreLoader(
    ["timeblocks", "timeblock_templates"],
    () => Promise.all([db.timeblocks.toArray(), db.timeblockTemplates.toArray()]),
    ([blocks, templates]) => set({
      timeblocks: blocks.reverse(),
      templates: templates.sort((a, b) => a.name.localeCompare(b.name)),
      loadingTimeblocks: false,
      loadError: null,
    }),
    (error) => {
      console.error("Failed to load timeblocks:", error);
      set({ loadingTimeblocks: false, loadError: loadErrorMessage(error) });
    }
  );
  /** Re-read both tables after a multi-row change, so the store matches the database. */
  const reload = loader.load;

  function undoFor(changes: BlockChange[]): UndoTimeblockChange {
    return async () => {
      await undoBlockChanges(changes);
      await reload();
    };
  }

  return {
    timeblocks: [],
    templates: [],
    loadingTimeblocks: true,
    loadError: null,

    addTimeblock: async (tag, startTime, endTime, title, extras = {}) => {
      const row: TimeBlock = { ...extras, uid: mintUid(), tag, startTime, endTime, title };
      const id = await db.timeblocks.add(row);
      const block = { ...row, id };
      set((state) => ({ timeblocks: [block, ...state.timeblocks] }));
      return block;
    },

    loadTimeblocks: () => loader.load(),

    ensureLoaded: () => loader.ensure(),

    removeTimeblock: async (id) => {
      await db.timeblocks.delete(id);
      set((state) => ({
        timeblocks: state.timeblocks.filter((b) => b.id !== id),
      }));
    },

    editTimeblock: async (id, updates) => {
      await db.timeblocks.update(id, updates);
      set((state) => ({
        timeblocks: state.timeblocks.map((b) =>
          b.id === id ? { ...b, ...updates } : b
        ),
      }));
    },

    editOccurrence: async (occ, updates, scope) => {
      const changes = await db.transaction("rw", db.timeblocks, async () => {
        const row = await readOccurrenceRow(occ);
        const { startTime, endTime, recurrence, ...details } = updates;
        if (scope === "this" && row.recurrence) {
          if (row.exceptions?.includes(occ.day)) throw new Error("This occurrence was already changed.");
          return writeBlockChanges([
            { before: row, after: skipOccurrence(row, occ.day) },
            { after: { ...detachedCopy({ ...occ, block: row }), ...details, startTime: startTime ?? occ.start, endTime: endTime ?? occ.end } },
          ]);
        }
        if (scope === "this" || !occ.recurring) {
          return writeBlockChanges([{ before: row, after: { ...row, ...updates } }]);
        }

        const series = await readSeries(row);
        const source = series.find((block) => block.recurrence);
        const start = startTime ?? occ.start;
        const end = endTime ?? occ.end;
        const delta = +start - +occ.start;
        const duration = +end - +start;
        const timeChanged = delta !== 0 || +end !== +occ.end;
        return writeBlockChanges(series.map((before) => {
          const after = { ...before, ...details };
          if (timeChanged && (source || before.id === row.id)) {
            after.startTime = new Date(+new Date(before.startTime) + delta);
            after.endTime = new Date(+after.startTime + duration);
          }
          if (before === source && Object.hasOwn(updates, "recurrence")) after.recurrence = recurrence;
          return { before, after };
        }));
      });
      if (!changes.length) return null;
      await reload();
      return undoFor(changes);
    },

    removeOccurrence: async (occ, scope) => {
      const changes = await db.transaction("rw", db.timeblocks, async () => {
        const row = await readOccurrenceRow(occ);
        if (scope === "all") {
          const series = await readSeries(row);
          return writeBlockChanges(series.map((before) => ({ before })));
        }
        return writeBlockChanges([{ before: row, after: row.recurrence ? skipOccurrence(row, occ.day) : undefined }]);
      });
      if (!changes.length) return null;
      await reload();
      return undoFor(changes);
    },

    applyDayShift: async (preview) => {
      const result = await db.transaction("rw", db.timeblocks, async () => {
        const latest = previewDayShift(await db.timeblocks.toArray(), preview.minutes, preview.now);
        if (JSON.stringify(latest) !== JSON.stringify(preview)) {
          return { status: "changed", preview: latest } as const;
        }
        const changes: BlockChange[] = [];
        for (const { before, after } of latest.changes) {
          const row = before.block;
          const times = { startTime: after.start, endTime: after.end };
          if (row.recurrence) {
            changes.push({ before: row, after: skipOccurrence(row, before.day) });
            changes.push({ after: { ...detachedCopy(before), ...times } });
          } else changes.push({ before: row, after: { ...row, ...times } });
        }
        return { status: "applied", undo: undoFor(await writeBlockChanges(changes)) } as const;
      });
      await reload();
      return result;
    },

    saveTemplate: async (name, blocks) => {
      const now = new Date();
      await db.timeblockTemplates.add({ uid: mintUid(), name: name.trim(), blocks, createdAt: now, updatedAt: now });
      await reload();
    },

    renameTemplate: async (id, name) => {
      await db.timeblockTemplates.update(id, { name: name.trim(), updatedAt: new Date() });
      await reload();
    },

    removeTemplate: async (id) => {
      await db.timeblockTemplates.delete(id);
      set((state) => ({ templates: state.templates.filter((t) => t.id !== id) }));
    },

    applyTemplate: async (template, days) => {
      const rows: TimeBlock[] = days.flatMap((day) =>
        template.blocks.map((row) => {
          const { start, end } = templateBlockTimes(row, day);
          const { startMinutes: _s, endMinutes: _e, ...fields } = row;
          void _s; void _e;
          return { ...fields, uid: mintUid(), startTime: start, endTime: end };
        })
      );
      if (rows.length) await db.timeblocks.bulkAdd(rows);
      await reload();
      return rows.length;
    },
  };
});
