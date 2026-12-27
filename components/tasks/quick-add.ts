import { format } from "date-fns";
import { toast } from "sonner";
import { useTasks } from "@/hooks/useTasks";
import { useTimeblocks } from "@/hooks/useTimeblocks";
import type { Project } from "@/hooks/useProjects";
import { blockTimes, parseTaskInput, parsedToTaskFields } from "@/lib/task-parse";
import { minutesBetween } from "@/lib/timeblocks";

/**
 * Create a task from one typed line, and its calendar block when it names a
 * time range. Throws only when the task itself was not saved.
 *
 * @returns The new task's id.
 */
export async function quickAddTask(
  text: string,
  { projects, ignore, projectId }: { projects: Project[]; ignore: string[]; projectId: number | null },
): Promise<number> {
  const now = new Date();
  const current = parseTaskInput(text, { now, projects, ignore });
  const planned = blockTimes(current, now);
  const fields = {
    projectId,
    ...parsedToTaskFields(current, now),
    ...(planned && current.estimateMinutes === undefined
      ? { estimateMinutes: minutesBetween(planned.start, planned.end) }
      : {}),
  };
  const id = await useTasks.getState().addTask(current.title, fields);
  const destination = projects.find((p) => p.id === fields.projectId);
  if (planned) {
    // addTask mints its own uid and publishes the created row before resolving.
    const newTask = useTasks.getState().tasks.find((task) => task.id === id);
    try {
      if (!newTask?.uid) throw new Error("Created task is unavailable");
      await useTimeblocks.getState().addTimeblock(current.tags[0] || "", planned.start, planned.end, current.title, {
        taskUid: newTask.uid,
        projectUid: destination?.uid,
      });
      toast(`Task added and planned for ${format(planned.start, "EEE")} ${current.tokens.find((token) => token.kind === "block")!.label}`);
    } catch {
      // The task already exists: failing here would invite a retry that duplicates it.
      toast.error("Task added, but its calendar block could not be saved");
    }
  } else if (current.projectId !== undefined && current.projectId !== projectId) {
    if (destination) toast(`Added to ${destination.title}`);
  }
  return id;
}
