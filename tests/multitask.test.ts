import { test } from "node:test";
import assert from "node:assert/strict";
import { multitaskSegments } from "../hooks/useMultitask";

test("multitask time starts when the second tag was added", () => {
  const segments = [
    { start: 0, end: 10_000 },
    { start: 20_000, end: 30_000 },
    { start: 40_000, end: 50_000 },
  ];
  assert.deepEqual(multitaskSegments(segments, 25_000), [
    { start: 25_000, end: 30_000 },
    { start: 40_000, end: 50_000 },
  ]);
});

test("a tag added before the session covers all of it", () => {
  const segments = [{ start: 1_000, end: 5_000 }];
  assert.deepEqual(multitaskSegments(segments, 0), segments);
});

test("a tag added after the last stretch covers nothing", () => {
  assert.deepEqual(multitaskSegments([{ start: 0, end: 5_000 }], 5_000), []);
});
