/**
 * Tablet Stats
 *
 * What already happened: the review half of the desktop's Home. Tablets open
 * on the timer, so the same panels get a tab of their own.
 *
 * @fileoverview Focus review for the tablet interface
 */

"use client";

import { useEffect, type JSX } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight } from "lucide-react";
import Dashboard from "@/components/dashboard/Dashboard";
import { useScreen } from "@/hooks/useScreen";

export default function TabletStats(): JSX.Element | null {
  const screen = useScreen();
  const router = useRouter();

  useEffect(() => {
    if (screen === "phone" || screen === "desk") router.replace("/");
  }, [screen, router]);
  if (screen !== "tablet") return null;

  return (
    <main className="mx-auto w-full max-w-screen-xl px-5 pt-5 pb-8">
      <div className="mb-5 flex items-center justify-between gap-4">
        <h1 className="text-3xl font-semibold tracking-tight">Stats</h1>
        <Link
          href="/focus-table"
          className="flex h-12 touch-manipulation items-center gap-1.5 rounded-xl bg-muted/60 pr-3 pl-5 text-base font-medium active:bg-muted focus-visible:outline-2 focus-visible:outline-primary"
        >
          All sessions
          <ChevronRight className="size-5 text-muted-foreground" aria-hidden="true" />
        </Link>
      </div>
      <Dashboard reviewOnly />
    </main>
  );
}
