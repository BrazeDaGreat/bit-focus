import { toast } from "sonner";
import { saveFailed } from "@/lib/save-error";

/** The task store's own checks already say what to fix; anything else is a failed write. */
export function taskSaveFailed(what: string, error: unknown, retry?: () => void): void {
  if (error instanceof Error && error.name === "Error") toast.error(error.message);
  else saveFailed(what, error, retry);
}
