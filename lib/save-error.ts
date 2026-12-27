/**
 * Failed Saves
 *
 * One way to say a change was not saved: name what failed, keep what the
 * person typed where it is, and offer to try again.
 *
 * @fileoverview Toast for a write that did not reach the database
 */

import { toast } from "sonner";

/** True when the browser refused a write because storage is full. */
export function isStorageFull(error: unknown): boolean {
  const seen = error as { name?: string; inner?: { name?: string } } | null;
  return seen?.name === "QuotaExceededError" || seen?.inner?.name === "QuotaExceededError";
}

/**
 * @param what - What was not saved, as the end of a sentence: "the task".
 * @param error - The failure. Logged, never shown raw.
 * @param retry - Runs the same save again. Leave out when repeating it is unsafe.
 */
export function saveFailed(what: string, error: unknown, retry?: () => void): void {
  console.error(`Could not save ${what}:`, error);
  toast.error(`Couldn't save ${what}`, {
    // Repeated failures of one save replace each other instead of piling up.
    id: `save-failed:${what}`,
    description: isStorageFull(error)
      ? "This browser is out of storage. Free some space, then try again."
      : "Nothing was changed. Try again, or reload if it keeps happening.",
    action: retry ? { label: "Retry", onClick: retry } : undefined,
  });
}
