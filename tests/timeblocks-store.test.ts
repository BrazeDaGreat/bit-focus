import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import { after, beforeEach, test } from "node:test";
import db from "../lib/db";
import { TimeblockUndoConflict, useTimeblocks } from "../hooks/useTimeblocks";
import { expandTimeblocks, previewDayShift } from "../lib/timeblocks";

const at = (day: number, hour: number, minute = 0) => new Date(2026, 9, day, hour, minute);
const calendar = () => useTimeblocks.getState();
const rows = () => db.timeblocks.toArray();
const occurrences = (day: number) => expandTimeblocks(calendar().timeblocks, at(day, 0), at(day + 1, 0));

beforeEach(async () => {
  await db.timeblocks.clear();
  await calendar().loadTimeblocks();
});
after(() => db.close());

test("undo a move, resize, edit, and delete on a single block", async () => {
  const block = await calendar().addTimeblock("Study", at(27, 9), at(27, 10), "Original");
  const initialRows = await rows();
  const operations = [
    { startTime: at(27, 11), endTime: at(27, 12) },
    { endTime: at(27, 10, 30) },
    { title: "Edited", taskUid: "task", timerMode: "pomodoro" as const },
  ];
  for (const updates of operations) {
    const undo = await calendar().editOccurrence(occurrences(27)[0], updates, "this");
    assert.ok(undo);
    assert.notDeepEqual(await rows(), initialRows);
    await undo();
    assert.deepEqual(await rows(), initialRows);
  }
  const undoDelete = await calendar().removeOccurrence(occurrences(27)[0], "this");
  assert.ok(undoDelete);
  assert.deepEqual(await rows(), []);
  await undoDelete();
  assert.deepEqual(await rows(), initialRows);
  assert.equal(occurrences(27)[0].key, block.uid);
});

test("undo restores repeating exceptions and detached rows for either choice", async () => {
  const series = await calendar().addTimeblock("Study", at(26, 9), at(26, 10), "Series", {
    recurrence: { freq: "daily" },
    exceptions: ["2026-10-29"],
  });
  const sourceRows = await rows();
  const undoDetach = await calendar().editOccurrence(occurrences(27)[0], { startTime: at(27, 10), endTime: at(27, 11) }, "this");
  assert.ok(undoDetach);
  assert.equal(occurrences(27)[0].block.seriesUid, series.uid);
  assert.equal(occurrences(27)[0].block.recurrence, undefined);
  const detachedRows = await rows();

  const undoDeleteOne = await calendar().removeOccurrence(occurrences(28)[0], "this");
  assert.ok(undoDeleteOne);
  assert.deepEqual(occurrences(28), []);
  await undoDeleteOne();
  assert.deepEqual(await rows(), detachedRows);

  const undoDeleteDetached = await calendar().removeOccurrence(occurrences(27)[0], "this");
  assert.ok(undoDeleteDetached);
  assert.deepEqual(occurrences(27), []);
  await undoDeleteDetached();
  assert.deepEqual(await rows(), detachedRows);

  const undoSeriesEdit = await calendar().editOccurrence(occurrences(27)[0], {
    startTime: at(27, 11), endTime: at(27, 12, 30), tag: "New", recurrence: { freq: "weekdays" },
  }, "all");
  assert.ok(undoSeriesEdit);
  const [source, detached] = await rows();
  assert.deepEqual([source.startTime, source.endTime], [at(26, 10), at(26, 11, 30)]);
  assert.deepEqual([detached.startTime, detached.endTime], [at(27, 11), at(27, 12, 30)]);
  assert.deepEqual(source.recurrence, { freq: "weekdays" });
  assert.equal(detached.recurrence, undefined);
  assert.equal(detached.tag, "New");
  await undoSeriesEdit();
  assert.deepEqual(await rows(), detachedRows);

  const undoSeriesDelete = await calendar().removeOccurrence(occurrences(27)[0], "all");
  assert.ok(undoSeriesDelete);
  assert.deepEqual(await rows(), []);
  await undoSeriesDelete();
  assert.deepEqual(await rows(), detachedRows);

  await undoDetach();
  assert.deepEqual(await rows(), sourceRows);
});

test("undo preserves later field edits and rolls back on a conflicting detached edit", async () => {
  const series = await calendar().addTimeblock("Study", at(26, 9), at(26, 10), "Series", {
    recurrence: { freq: "daily" },
  });
  const undoDetails = await calendar().editOccurrence(occurrences(26)[0], { title: "Changed" }, "all");
  assert.ok(undoDetails);
  await calendar().editTimeblock(series.id!, { timerMode: "standard" });
  await undoDetails();
  assert.equal(occurrences(26)[0].block.title, "Series");
  assert.equal(occurrences(26)[0].block.timerMode, "standard");

  const undoDetach = await calendar().editOccurrence(occurrences(27)[0], { startTime: at(27, 8) }, "this");
  assert.ok(undoDetach);
  await calendar().editTimeblock(occurrences(27)[0].block.id!, { tag: "Later edit" });
  const beforeUndo = await rows();
  await assert.rejects(undoDetach(), TimeblockUndoConflict);
  assert.deepEqual(await rows(), beforeUndo);
});

test("apply the previewed shift after rechecking conflicts and undo today's detach", async () => {
  await calendar().addTimeblock("Early", at(27, 8), at(27, 8, 45));
  const series = await calendar().addTimeblock("Study", at(26, 9), at(26, 10), "Series", {
    recurrence: { freq: "daily" },
  });
  await calendar().addTimeblock("Also planned", at(27, 9), at(27, 9, 30));
  const preview = previewDayShift(calendar().timeblocks, -15, at(27, 9, 5));
  assert.equal(preview.changes.length, 2);
  assert.equal(preview.conflicts.length, 1);
  await calendar().addTimeblock("Another meeting", at(27, 8, 30), at(27, 9));
  const baseline = await rows();

  const changed = await calendar().applyDayShift(preview);
  assert.equal(changed.status, "changed");
  assert.deepEqual(await rows(), baseline);
  assert.equal(changed.preview.conflicts.length, 3);
  const applied = await calendar().applyDayShift(changed.preview);
  assert.equal(applied.status, "applied");
  const detached = occurrences(27).find((item) => item.block.seriesUid === series.uid);
  assert.deepEqual([detached?.start, detached?.end], [at(27, 8, 45), at(27, 9, 45)]);
  assert.deepEqual(occurrences(28)[0].start, at(28, 9));
  await applied.undo();
  assert.deepEqual(await rows(), baseline);
});
