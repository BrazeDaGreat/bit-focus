"use client";

import type { JSX } from "react";
import CrashView from "@/components/CrashView";

/** A page failed to render. The sidebar and timer around it carry on. */
export default function PageError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}): JSX.Element {
  return <CrashView error={error} reset={reset} />;
}
