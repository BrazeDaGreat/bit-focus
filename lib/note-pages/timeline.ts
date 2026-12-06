/**
 * Timeline page: dated items (points or spans) on optional swimlanes.
 *
 * @fileoverview Timeline data schema. Owned by the timeline follow-up; changes
 * must stay backward compatible (add optional fields, or bump `v` and migrate
 * in `normalize`).
 * @since v0.25.4
 */

import {
  compact, doc, docBlocks, emptyRichDoc, heading, isRecord, nowIso, paragraph, readColor, readId, readIso,
  readOptionalString, readRichDoc, readString, todayDay,
  type PageColor, type PageEnvelope, type PageSchema, type RichDoc,
} from "./shared";

export interface TimelineLane {
  id: string;
  title: string;
  color?: PageColor;
}

export interface TimelineItem {
  id: string;
  title: string;
  /**
   * Start of the item: a local day `YYYY-MM-DD` for all-day items, or a full
   * ISO timestamp for timed ones.
   */
  start: string;
  /** Same format as `start`. Omitted for a single point in time. Never before `start`. */
  end?: string;
  /** Lane id; omitted or unknown ids fall into the default (unlaned) row. */
  laneId?: string;
  color?: PageColor;
  done?: boolean;
  /** Optional details, a full rich-text body. */
  body: RichDoc;
  createdAt: string;
  updatedAt: string;
}

export type TimelineScale = "day" | "week" | "month" | "quarter" | "year";

export interface TimelineData extends PageEnvelope<"timeline"> {
  v: 1;
  lanes: TimelineLane[];
  /** Stored in any order; display sorts by `start`. */
  items: TimelineItem[];
  /** Preferred zoom. Shared across devices because it is part of the page's meaning. */
  scale?: TimelineScale;
}

const SCALES: readonly TimelineScale[] = ["day", "week", "month", "quarter", "year"];
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Accepts `YYYY-MM-DD` or any parsable ISO timestamp. */
export function isTimelineDate(value: unknown): value is string {
  return typeof value === "string" && (DAY.test(value) ? Number.isFinite(new Date(`${value}T00:00:00`).getTime()) : Number.isFinite(new Date(value).getTime()));
}

/** Milliseconds for sorting; day-only values sort at local midnight. */
export function timelineTime(value: string): number {
  return new Date(DAY.test(value) ? `${value}T00:00:00` : value).getTime();
}

export function sortTimelineItems(items: readonly TimelineItem[]): TimelineItem[] {
  return [...items].sort((a, b) => timelineTime(a.start) - timelineTime(b.start) || a.createdAt.localeCompare(b.createdAt));
}

export function newTimelineItem(start: string, title = ""): TimelineItem {
  const now = nowIso();
  return { id: crypto.randomUUID(), title, start, body: emptyRichDoc(), createdAt: now, updatedAt: now };
}

function readItem(raw: unknown, lanes: Set<string>): TimelineItem | null {
  if (!isRecord(raw)) return null;
  const createdAt = readIso(raw.createdAt);
  // A broken start keeps the item, pinned to the day it was created.
  const start = isTimelineDate(raw.start) ? raw.start : todayDay(new Date(createdAt));
  const end = isTimelineDate(raw.end) && timelineTime(raw.end) >= timelineTime(start) ? raw.end : undefined;
  const laneId = readOptionalString(raw.laneId);
  return compact({
    id: readId(raw.id),
    title: readString(raw.title),
    start,
    end,
    laneId: laneId && lanes.has(laneId) ? laneId : undefined,
    color: readColor(raw.color),
    done: raw.done === true ? true : undefined,
    body: readRichDoc(raw.body),
    createdAt,
    updatedAt: readIso(raw.updatedAt, createdAt),
  });
}

export const timelineSchema: PageSchema<"timeline", TimelineData> = {
  kind: "timeline",
  version: 1,
  empty: () => ({ kind: "timeline", v: 1, lanes: [], items: [], scale: "month" }),
  normalize(raw) {
    const record = isRecord(raw) ? raw : {};
    const laneIds = new Set<string>();
    const lanes = (Array.isArray(record.lanes) ? record.lanes : []).flatMap((lane): TimelineLane[] => {
      if (!isRecord(lane)) return [];
      let id = readId(lane.id);
      if (laneIds.has(id)) id = crypto.randomUUID();
      laneIds.add(id);
      return [compact({ id, title: readString(lane.title), color: readColor(lane.color) })];
    });
    const seen = new Set<string>();
    const items = (Array.isArray(record.items) ? record.items : []).flatMap((item) => {
      const next = readItem(item, laneIds);
      if (!next) return [];
      if (seen.has(next.id)) next.id = crypto.randomUUID();
      seen.add(next.id);
      return [next];
    });
    const scale = SCALES.includes(record.scale as TimelineScale) ? record.scale as TimelineScale : undefined;
    return compact({ kind: "timeline" as const, v: 1 as const, lanes, items, scale });
  },
  toDoc(data) {
    const lanes = new Map(data.lanes.map((lane) => [lane.id, lane.title]));
    return doc(sortTimelineItems(data.items).flatMap((item) => {
      const when = item.end ? `${item.start} → ${item.end}` : item.start;
      const lane = item.laneId ? lanes.get(item.laneId) : undefined;
      return [
        heading(3, `${item.done ? "✓ " : ""}${item.title || "Untitled"}`),
        paragraph(lane ? `${when} · ${lane}` : when),
        ...docBlocks(item.body),
      ];
    }));
  },
};
