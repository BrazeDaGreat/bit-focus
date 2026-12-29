import { z } from "zod";
import type { Project } from "@/hooks/useProjects";
import { dateInput, formatMinutes, plainTaskNotesHTML } from "./tasks";

export const MAX_DUMP_LENGTH = 24_000;
export const localDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((day) => dateInput(new Date(`${day}T00:00:00`)) === day);

// Keep calendar arithmetic on the app side, including year and month boundaries.
function resolveDay(value: unknown, today: string) {
  if (typeof value !== "string") return value;
  const day = value.trim().toLowerCase();
  if (day === "today") return today;
  const start = new Date(`${today}T12:00:00`);
  if (["tomorrow", "tmr", "tmrw"].includes(day)) {
    start.setDate(start.getDate() + 1);
    return dateInput(start);
  }
  const ordinal = day.match(/^(\d{1,2})(?:st|nd|rd|th)?$/);
  if (!ordinal) return day;
  const target = Number(ordinal[1]);
  for (let offset = 0; offset < 3; offset++) {
    const date = new Date(start.getFullYear(), start.getMonth() + offset, target, 12);
    if (date.getDate() === target && date >= start) return dateInput(date);
  }
  return day;
}

// The model can supply project and tag names, never local ids or other store fields.
export function draftBatchFor(today: string, availableTags: readonly string[] = []) {
  const savedTags = new Set(availableTags);
  const tagsByKey = new Map<string, string | null>();
  for (const tag of savedTags) {
    const key = nameKey(tag);
    tagsByKey.set(key, tagsByKey.has(key) ? null : tag);
  }
  const draft = z.object({
    project: z.string().trim().max(300).nullish().transform((value) => value?.replace(/:\s*$/, "").trim() ?? ""),
    estimateMinutes: z.number().int().nonnegative().safe().nullish().transform((value) => value ?? 0),
    title: z.string().trim().min(1).max(300).transform((value) => value.replace(/\s+/g, " ")),
    notes: z.string().trim().max(6000).nullish().transform((value) => value ?? ""),
    tags: z.array(z.string()).nullish().transform((value) => {
      const tags = new Set<string>();
      for (const name of value ?? []) {
        const tag = savedTags.has(name) ? name : tagsByKey.get(nameKey(name));
        if (tag) tags.add(tag);
      }
      return [...tags];
    }),
    day: z.preprocess((value) => resolveDay(value, today), localDay.or(z.literal("")).nullish()).transform((value) => value || ""),
    time: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/).or(z.literal("")).nullish().transform((value) => value || ""),
  }).refine((task) => !task.time || !!task.day);
  return z.object({ tasks: z.array(draft).max(100) });
}

export type TaskDraft = z.infer<ReturnType<typeof draftBatchFor>>["tasks"][number];

export interface ReviewTask extends TaskDraft {
  included: boolean;
  estimate: string;
  number: number;
}

export interface DraftGroup {
  label: string;
  projectId: number | null | undefined;
  tasks: ReviewTask[];
}

function nameKey(name: string) {
  return name.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
}

export const projectKey = nameKey;

export function groupDrafts(tasks: TaskDraft[], projects: Project[], fallback: number | null) {
  const groups = new Map<string, DraftGroup>();
  tasks.forEach((task, index) => {
    const key = projectKey(task.project);
    let group = groups.get(key);
    if (!group) {
      const matches = projects.filter((p) => p.status !== "Closed" && projectKey(p.title) === key);
      // An explicit, ambiguous or missing name requires a choice, never a silent fallback.
      const projectId = !key ? fallback : matches.length === 1 ? matches[0].id : undefined;
      group = { label: task.project, projectId, tasks: [] };
      groups.set(key, group);
    }
    group.tasks.push({
      ...task, number: index + 1, included: true,
      estimate: task.estimateMinutes ? formatMinutes(task.estimateMinutes) : "",
    });
  });
  return [...groups.values()];
}

export function draftFields({ title, notes, day, time }: TaskDraft) {
  const dueDate = day ? new Date(`${day}T${time || "00:00"}:00`) : null;
  if (dueDate && (dateInput(dueDate) !== day ||
      (time && dueDate.toTimeString().slice(0, 5) !== time))) {
    throw new Error("Invalid local deadline");
  }
  return {
    title: title.trim(),
    description: notes.trim() ? plainTaskNotesHTML(notes.trim()) : "",
    dueDate,
    dueDay: day || null,
    dueTime: !!day && !!time,
  };
}
