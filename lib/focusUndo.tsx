/**
 * Undoable Focus Session Actions
 *
 * Adds, edits, deletes and bulk re-tags that show a toast with an Undo button.
 * The store returns what each action replaced, and Undo writes it straight
 * back. Undoing a manual add with gems also reverses the earnings.
 *
 * A failed write is reported here; each action resolves false so the caller
 * keeps its dialog or selection.
 *
 * @fileoverview Focus session actions with undo toasts
 * @author BIT Focus Development Team
 * @since v0.23.0-beta
 */

import { toast } from "sonner";
import { FaTrash, FaTag, FaPencil, FaPlus } from "react-icons/fa6";
import { useFocus, type FocusSession, type SessionAttribution } from "@/hooks/useFocus";
import { formatGems } from "@/lib/rewards";
import { saveFailed } from "@/lib/save-error";

const UNDO_WINDOW_MS = 8000;

function plural(count: number): string {
  return count === 1 ? "session" : "sessions";
}

/** Run an Undo write, offering another try when it fails. */
function runUndo(write: () => Promise<unknown>, done: string): void {
  write()
    .then(() => toast(done))
    .catch((error) => saveFailed("the change", error, () => runUndo(write, done)));
}

/**
 * Delete focus sessions and offer to undo.
 *
 * @param ids - Session ids to delete.
 * @param onDone - Runs once the delete is stored, also after a Retry.
 */
export async function deleteSessionsWithUndo(
  ids: number[],
  onDone?: () => void
): Promise<boolean> {
  const store = useFocus.getState();
  let removed: FocusSession[];
  try {
    removed =
      ids.length === 1
        ? [await store.removeFocusSession(ids[0])].filter((s) => !!s)
        : await store.bulkRemoveFocusSessions(ids);
  } catch (error) {
    saveFailed("the change", error, () => void deleteSessionsWithUndo(ids, onDone));
    return false;
  }

  onDone?.();
  if (removed.length === 0) return true;

  toast(`Deleted ${removed.length} ${plural(removed.length)}`, {
    icon: <FaTrash />,
    duration: UNDO_WINDOW_MS,
    action: {
      label: "Undo",
      onClick: () =>
        runUndo(
          () => useFocus.getState().restoreFocusSessions(removed),
          `Restored ${removed.length} ${plural(removed.length)}`
        ),
    },
  });
  return true;
}

/**
 * Re-tag focus sessions and offer to undo.
 *
 * @param ids - Session ids to re-tag.
 * @param tag - New tag.
 * @param onDone - Runs once the re-tag is stored, also after a Retry.
 */
export async function retagSessionsWithUndo(
  ids: number[],
  tag: string,
  onDone?: () => void
): Promise<boolean> {
  let previous: Map<number, string>;
  try {
    previous = await useFocus.getState().bulkUpdateTag(ids, tag);
  } catch (error) {
    saveFailed("the new tag", error, () => void retagSessionsWithUndo(ids, tag, onDone));
    return false;
  }

  onDone?.();
  toast(`Tagged ${ids.length} ${plural(ids.length)} #${tag}`, {
    icon: <FaTag />,
    duration: UNDO_WINDOW_MS,
    action: {
      label: "Undo",
      onClick: () =>
        runUndo(() => useFocus.getState().restoreTags(previous), "Previous tags restored"),
    },
  });
  return true;
}

/**
 * Edit a focus session and offer to undo.
 *
 * @param id - Session id to edit.
 * @param changes - Fields to change.
 */
export async function editSessionWithUndo(
  id: number,
  changes: Partial<FocusSession>
): Promise<boolean> {
  let previous: FocusSession | undefined;
  try {
    previous = await useFocus.getState().editFocusSession(id, changes);
  } catch (error) {
    saveFailed("the session", error);
    return false;
  }
  if (!previous) return true;

  toast("Session updated", {
    icon: <FaPencil />,
    duration: UNDO_WINDOW_MS,
    action: {
      label: "Undo",
      // Writing the whole old row back also drops any field the edit added
      onClick: () =>
        runUndo(
          () => useFocus.getState().restoreFocusSessions([previous]),
          "Previous session restored"
        ),
    },
  });
  return true;
}

/**
 * Add a focus session by hand and offer to undo.
 *
 * @param tag - Session tag.
 * @param startTime - When the session started.
 * @param endTime - When the session ended.
 * @param includeGems - Whether to earn gems at the session tag's rate.
 */
export async function addSessionWithUndo(
  tag: string,
  startTime: Date,
  endTime: Date,
  includeGems = false,
  attribution?: SessionAttribution,
): Promise<boolean> {
  const store = useFocus.getState();
  let reward: { id: number; uid: string; amount: number } | undefined;
  let id: number;
  try {
    reward = includeGems ? await store.addRewardedFocusSession(tag, startTime, endTime, attribution) : undefined;
    id = reward?.id ?? await store.addFocusSession(tag, startTime, endTime, attribution);
  } catch (error) {
    saveFailed("the session", error);
    return false;
  }

  toast(reward?.amount ? `Session added · +${formatGems(reward.amount)} gems` : "Session added", {
    icon: <FaPlus />,
    duration: UNDO_WINDOW_MS,
    action: {
      label: "Undo",
      onClick: () =>
        runUndo(() => useFocus.getState().removeFocusSession(id, reward?.uid), "Session removed"),
    },
  });
  return true;
}
