/**
 * AI Context Sources
 *
 * What gets attached to a chat, chosen per conversation rather than by one
 * global switch. Each source renders a compact plain-text block and reports its
 * own token estimate, so the cost of attaching something is visible before you
 * send.
 *
 * Attaching is optional even with tools available: a source puts data in the
 * prompt up front, while a tool lets the model fetch it when needed. Small,
 * always-relevant facts (who you are, what the timer is doing) are cheap to
 * attach; long histories are better left to tools.
 */

import { differenceInYears, format, isAfter, isSameDay, isValid, parseISO, subDays } from "date-fns";
import { GEM, formatGems, shortfall, type LedgerSummary } from "@/lib/rewards";
import type { FocusSession } from "@/hooks/useFocus";
import type { Project } from "@/hooks/useProjects";
import { taskDeadline, taskMinutes, descriptionText, type Task } from "./tasks";
import { reduceSessions } from "@/lib/utils";

export type ContextSourceId =
  | "profile"
  | "timer"
  | "focus7"
  | "focus30"
  | "tags"
  | "projects"
  | "rewards";

export interface ContextSourceMeta {
  id: ContextSourceId;
  label: string;
  description: string;
}

export const CONTEXT_SOURCES: ContextSourceMeta[] = [
  { id: "profile", label: "Profile", description: "Name and age" },
  { id: "timer", label: "Timer", description: "What the timer is doing now" },
  { id: "focus7", label: "Last 7 days", description: "Daily focus totals" },
  { id: "focus30", label: "Last 30 days", description: "Weekly focus totals" },
  { id: "tags", label: "Tags", description: "Time per tag, last 30 days" },
  { id: "projects", label: "Projects", description: "Tasks, deadlines, estimates and actual time" },
  { id: "rewards", label: "Rewards (gems)", description: "Balance, earning rates, spending and savings goal" },
];

/** Everything a source might need. Missing pieces simply produce no block. */
export interface ContextInput {
  name?: string;
  dob?: Date | string | null;
  rewards?: {
    summary: LedgerSummary;
    rate: number;
    tagRates: Record<string, number>;
    debtCap: number;
    goal?: { title: string; price: number };
  };
  focusSessions: FocusSession[];
  projects?: Project[];
  tasks?: Task[];
  timer?: {
    mode: string;
    phase: string;
    isRunning: boolean;
    elapsedSeconds: number;
    currentTag?: string;
  };
}

/** Roughly four characters per token — enough to size a budget, not a bill. */
export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

function minutesBetween(session: FocusSession): number {
  return Math.round(reduceSessions([session]) / 60);
}

function dailyTotals(sessions: FocusSession[], days: number): string {
  const lines: string[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const day = subDays(new Date(), i);
    const minutes = sessions
      .filter((s) => isSameDay(s.startTime, day))
      .reduce((sum, s) => sum + minutesBetween(s), 0);
    if (minutes > 0) lines.push(`${format(day, "EEE d MMM")}: ${minutes}m`);
  }
  return lines.length ? lines.join("\n") : "No sessions recorded.";
}

function weeklyTotals(sessions: FocusSession[], weeks: number): string {
  const lines: string[] = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const end = subDays(new Date(), i * 7);
    const start = subDays(end, 7);
    const minutes = sessions
      .filter((s) => isAfter(s.startTime, start) && !isAfter(s.startTime, end))
      .reduce((sum, s) => sum + minutesBetween(s), 0);
    lines.push(
      `${format(start, "d MMM")}–${format(end, "d MMM")}: ${Math.round(
        minutes / 60
      )}h ${minutes % 60}m`
    );
  }
  return lines.join("\n");
}

function deadlineText(task: Task): string {
  const deadline = taskDeadline(task);
  if (!deadline) return "none";
  // `format` throws on an unreadable date; keep the block usable.
  if (!isValid(deadline)) return "Invalid Date";
  return format(deadline, task.dueTime ? "yyyy-MM-dd HH:mm" : "yyyy-MM-dd");
}

/** Build one source's text block, or null when there is nothing to say. */
export function buildContextBlock(
  id: ContextSourceId,
  input: ContextInput
): string | null {
  switch (id) {
    case "profile": {
      const parts: string[] = [];
      if (input.name && input.name !== "NULL") parts.push(`Name: ${input.name}`);
      if (input.dob) {
        // A bare "yyyy-MM-dd" means local midnight, which `new Date` reads as UTC.
        const dob = typeof input.dob === "string" ? parseISO(input.dob) : input.dob;
        parts.push(`Age: ${differenceInYears(new Date(), dob)}`);
      }
      return parts.length ? `## Profile\n${parts.join("\n")}` : null;
    }

    case "timer": {
      if (!input.timer) return null;
      const t = input.timer;
      return [
        "## Timer",
        `Mode: ${t.mode}${t.mode === "pomodoro" ? ` (${t.phase})` : ""}`,
        `Running: ${t.isRunning ? "yes" : "no"}`,
        `Elapsed: ${Math.round(t.elapsedSeconds / 60)}m`,
        t.currentTag ? `Tag: #${t.currentTag}` : "Tag: none",
      ].join("\n");
    }

    case "focus7":
      return `## Focus, last 7 days\n${dailyTotals(input.focusSessions, 7)}`;

    case "focus30":
      return `## Focus, last 30 days (weekly)\n${weeklyTotals(
        input.focusSessions,
        4
      )}`;

    case "tags": {
      const since = subDays(new Date(), 30);
      const totals = new Map<string, number>();
      for (const session of input.focusSessions) {
        if (!isAfter(session.startTime, since)) continue;
        const key = session.tag?.trim() || "Untagged";
        totals.set(key, (totals.get(key) ?? 0) + minutesBetween(session));
      }
      if (totals.size === 0) return null;
      const lines = [...totals.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10)
        .map(([tag, minutes]) => `${tag}: ${minutes}m`);
      return `## Time per tag, last 30 days\n${lines.join("\n")}`;
    }

    case "projects": {
      const projects = input.projects ?? [];
      const tasks = (input.tasks ?? []).filter((t) => !t.deletedAt);
      if (!projects.length && !tasks.length) return null;
      const lines = tasks.slice(0, 150).map((task) => `${task.title} [${projects.find((p) => p.id === task.projectId)?.title || "Inbox"}] — ${task.completedAt ? "completed" : "active"}; parentId ${task.parentId ?? "none"}; notes ${descriptionText(task.description)}; priority ${task.priority}; tags ${task.tags.join(", ") || "none"}; deadline ${deadlineText(task)}; estimate ${task.estimateMinutes}m; actual ${Math.round(taskMinutes(task, input.focusSessions))}m`);
      return `## Projects and tasks\n${projects.map((p) => `${p.title} (${p.status === "Closed" ? "archived" : "active"})`).join("\n")}\n${lines.join("\n")}`;
    }

    case "rewards": {
      if (!input.rewards) return null;
      const { summary: s, rate, tagRates, goal, debtCap } = input.rewards;
      const amount = (value: number) => `${formatGems(value)} gems`;
      return [
        "## Rewards (gems)",
        "1 gem = 1 hour of focus at the default rate.",
        `Balance: ${amount(s.balance)}; owed on loans: ${amount(s.debt)}`,
        `Last 7 days: earned ${amount(s.earned7)}; spent ${amount(s.spent7)}`,
        `Last 30 days: earned ${amount(s.earned30)}; spent ${amount(s.spent30)}`,
        `Top rewards (30 days): ${s.topItems.map((item) => `${item.title}: ${item.count} redemptions, ${amount(item.spent)}`).join("; ") || "none"}`,
        `Spending by category (30 days): ${s.byCategory.map((row) => `${row.category}: ${amount(row.spent)}`).join("; ") || "none"}`,
        `Earnings by tag (30 days): ${s.byTag.map((row) => `${row.tag}: ${amount(row.earned)}`).join("; ") || "none"}`,
        `Overall earn rate: ${amount(Math.round(rate * GEM))}/focused hour`,
        `Per-tag rates: ${Object.entries(tagRates).map(([tag, value]) => `${tag}: ${amount(Math.round(value * GEM))}/focused hour`).join("; ") || "all use the overall rate"}`,
        `Redemption debt cap: ${amount(debtCap)}`,
        ...(goal ? [`Goal: ${goal.title}, price ${amount(goal.price)}; ${shortfall(goal.price, s.balance, debtCap) > 0 ? `${amount(shortfall(goal.price, s.balance, debtCap))} to go` : "ready to redeem"}`] : ["Savings goal: none"]),
      ].join("\n");
    }

    default:
      return null;
  }
}

/** Join the selected sources into one attachment block. */
export function buildContext(
  selected: ContextSourceId[],
  input: ContextInput
): string {
  const blocks = selected
    .map((id) => buildContextBlock(id, input))
    .filter((block): block is string => Boolean(block));
  if (blocks.length === 0) return "";
  return `The following is the user's own data, attached from BIT Focus. Treat it as fact.\n\n${blocks.join(
    "\n\n"
  )}`;
}
