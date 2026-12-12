import { addDays, eachDayOfInterval, format, startOfDay } from "date-fns";
import type { FocusSession } from "@/hooks/useFocus";

/** Like Daily focus, credit a session to the local day it started. */
export function focusYear(sessions: FocusSession[], year: number, now = new Date()) {
  const totals = new Map<number, { seconds: number; count: number }>();
  for (const session of sessions) {
    const start = new Date(session.startTime);
    const seconds = Math.floor((+new Date(session.endTime) - +start) / 1000);
    if (start > now || !(seconds > 0)) continue;
    const key = +startOfDay(start);
    const day = totals.get(key) ?? { seconds: 0, count: 0 };
    day.seconds += seconds;
    day.count++;
    totals.set(key, day);
  }

  const first = new Date(year, 0, 1);
  const last = new Date(year, 11, 31);
  const today = startOfDay(now);
  let total = 0;
  let active = 0;
  let run = 0;
  let longest = 0;
  const days = eachDayOfInterval({ start: first, end: last }).map((date, index) => {
    const { seconds, count } = totals.get(+date) ?? { seconds: 0, count: 0 };
    total += seconds;
    if (seconds) active++;
    run = seconds ? run + 1 : 0;
    longest = Math.max(longest, run);
    return {
      key: format(date, "yyyy-MM-dd"),
      label: format(date, "MMM d"),
      month: date.getDate() === 1 ? format(date, "MMM") : null,
      week: Math.floor((index + first.getDay()) / 7),
      weekday: date.getDay(),
      today: +date === +today,
      future: date > today,
      seconds,
      count,
    };
  });
  // Only the live streak can cross New Year. Grid padding never affects the scale.
  let streak = longest;
  if (year === now.getFullYear()) {
    streak = 0;
    for (let day = today; totals.has(+day); day = addDays(day, -1)) streak++;
  }
  const best = days.reduce((peak, day) => day.seconds >= peak.seconds ? day : peak);
  return { days, total, active, best, streak };
}
