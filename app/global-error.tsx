"use client";

import type { JSX } from "react";
import "./globals.css";
import CrashView from "@/components/CrashView";
import { THEME_CLASS_MAP } from "@/lib/ThemeManager";

/** The saved theme's class. Read by hand: the theme provider is gone with the layout. */
function savedThemeClass(): string {
  if (typeof window === "undefined") return "";
  try {
    const saved = localStorage.getItem("theme") ?? "system";
    if (saved !== "system") return THEME_CLASS_MAP[saved] ?? "";
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  } catch {
    return "";
  }
}

/** The root layout failed, so this brings its own document and no providers. */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}): JSX.Element {
  return (
    <html lang="en" className={savedThemeClass()} suppressHydrationWarning>
      <body className="flex antialiased">
        <title>BIT Focus</title>
        <CrashView error={error} reset={reset} fullScreen />
      </body>
    </html>
  );
}
