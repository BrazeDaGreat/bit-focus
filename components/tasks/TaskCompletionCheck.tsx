import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export function TaskCompletionCheck({ checked, className }: { checked: boolean; className: string }) {
  return <Check
    aria-hidden="true"
    strokeWidth={3}
    className={cn(
      className,
      "motion-safe:transition-[scale,opacity] motion-safe:duration-150 motion-safe:ease-out",
      checked ? "scale-100 opacity-100" : "scale-50 opacity-0",
    )}
  />;
}
