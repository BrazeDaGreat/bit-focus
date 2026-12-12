import { test } from "node:test";
import assert from "node:assert/strict";
import { focusYear } from "../lib/focus-year";

function session(day: string, minutes: number) {
  const startTime = new Date(`${day}T09:00:00`);
  return { tag: "", startTime, endTime: new Date(+startTime + minutes * 60_000) };
}

test("only the current streak crosses the year boundary", () => {
  const year = focusYear([
    session("2025-12-31", 150),
    session("2026-01-01", 20),
    session("2026-01-01", 25),
    session("2026-01-02", 30),
    session("2026-01-03", 120),
  ], 2026, new Date(2026, 0, 2, 12));
  assert.equal(year.total, 75 * 60);
  assert.equal(year.active, 2);
  assert.equal(year.best.key, "2026-01-01");
  assert.equal(year.best.count, 2);
  assert.equal(year.best.seconds, 45 * 60);
  assert.equal(year.streak, 3);
  assert.equal(year.days.length, 365);
});

test("past years include leap day and show the longest streak within that year", () => {
  const year = focusYear([
    session("2024-02-28", 10),
    session("2024-02-29", 30),
    session("2024-03-01", 15),
    session("2024-12-31", 5),
    session("2025-01-01", 100),
  ], 2024, new Date(2026, 0, 1));
  assert.equal(year.streak, 3);
  assert.equal(year.best.key, "2024-02-29");
  assert.equal(year.days.length, 366);
  assert.equal(year.days.at(-1)?.key, "2024-12-31");
  assert.equal(year.days.at(-1)?.weekday, 2);
});

test("an empty 54-week grid keeps December 31 in its own column", () => {
  const year = focusYear([], 2028, new Date(2029, 0, 1));
  assert.equal(year.days.at(-1)?.week, 53);
  assert.equal(year.active, 0);
  assert.equal(year.streak, 0);
  assert.equal(year.total, 0);
});
