import { test } from "node:test";
import assert from "node:assert/strict";
import { significantTagChanges } from "../lib/statistics";

test("finds the largest absolute tag increases and decreases, including missing tags", () => {
  assert.deepEqual(significantTagChanges(new Map([["work", 300], ["new", 200]]), new Map([["work", 100], ["old", 400]])), {
    improvement: { tag: "new", delta: 200 }, decline: { tag: "old", delta: -400 },
  });
});

test("omits unchanged directions and orders ties deterministically", () => {
  assert.deepEqual(significantTagChanges(new Map([["b", 10], ["a", 10]]), new Map()), {
    improvement: { tag: "a", delta: 10 }, decline: null,
  });
  assert.deepEqual(significantTagChanges(new Map([["a", 10]]), new Map([["a", 10]])), { improvement: null, decline: null });
});
