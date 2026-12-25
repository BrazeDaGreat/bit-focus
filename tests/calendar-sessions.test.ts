import assert from "node:assert/strict";
import { test } from "node:test";
import { groupCalendarSessions } from "../components/calendar/calendar-shared";

function session(minute: number, tag = "Luminate", taskUid?: string) {
  return {
    tag,
    taskUid,
    startTime: new Date(2026, 9, 26, 0, minute),
    endTime: new Date(2026, 9, 26, 0, minute + 3),
  };
}

test("groups consecutive sessions from each previous end, up to exactly 30 minutes", () => {
  const first = session(0);
  const second = session(3);
  const third = session(36);
  const fourth = session(69);
  fourth.startTime.setMilliseconds(1);
  const newestFirst = [fourth, third, second, first];
  assert.deepEqual(groupCalendarSessions(newestFirst), [[first, second, third], [fourth]]);
  assert.deepEqual(newestFirst, [fourth, third, second, first]);
});

test("a different tag, task, overlap or calendar day starts a new group", () => {
  const sessions = [
    session(0),
    session(2),
    session(5, "Code"),
    session(8),
    session(11, "Luminate", "one"),
    session(14, "Luminate", "two"),
    session(1435),
    session(1440),
  ];
  assert.deepEqual(groupCalendarSessions(sessions), sessions.map((item) => [item]));
});
