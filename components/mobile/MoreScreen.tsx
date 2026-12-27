/**
 * More Screen
 *
 * Every page that is not the timer or the tasks, as one plain list, with the
 * account and its sync state first.
 *
 * @fileoverview Phone list of pages, theme and settings
 */

"use client";

import { useEffect, useState, type JSX, type ReactNode } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { Palette, UserRound } from "lucide-react";
import { VERSION } from "@/app/changelog/version";
import AccountAvatar from "@/components/auth/AccountAvatar";
import { syncStatusLabel } from "@/components/auth/SyncRail";
import { useAuth } from "@/hooks/useAuth";
import { useConfig } from "@/hooks/useConfig";
import { useIsPhone } from "@/hooks/useIsPhone";
import { useSync } from "@/hooks/useSync";
import { getTheme } from "@/lib/ThemeManager";
import { cn } from "@/lib/utils";
import { MORE_APP, MORE_PAGES, type PhoneNavItem } from "./nav";

const loadThemes = () => import("./ThemePicker");
const ThemePicker = dynamic(loadThemes, { ssr: false });

const ROW =
  "flex min-h-14 w-full touch-manipulation items-center gap-4 rounded-xl px-4 text-left text-[1.0625rem] font-medium transition-colors duration-150 active:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary [&>svg]:size-6 [&>svg]:shrink-0 [&>svg]:text-muted-foreground";

export default function MoreScreen(): JSX.Element | null {
  const isPhone = useIsPhone();
  const router = useRouter();
  const features = useConfig((s) => s.featureToggles);
  const { theme } = useTheme();
  // Undefined until first opened; the drawer then stays mounted.
  const [themes, setThemes] = useState<boolean>();

  // Larger screens keep all of this in the sidebar.
  useEffect(() => {
    if (isPhone === false) router.replace("/");
  }, [isPhone, router]);
  if (!isPhone) return null;

  const link = ({ title, url, icon: Icon }: PhoneNavItem, value?: ReactNode) => (
    <li key={url}>
      <Link href={url} className={ROW}>
        <Icon aria-hidden="true" />
        <span className="min-w-0 flex-1 truncate">{title}</span>
        {value}
      </Link>
    </li>
  );
  const note = "shrink-0 text-base font-normal text-muted-foreground";

  return (
    <main className="mx-auto w-full max-w-2xl flex-[1_0_auto] px-3 pt-4 pb-4 wide:pt-2">
      <h1 className="px-2 text-3xl font-semibold tracking-tight">More</h1>
      <Account />
      <ul className="mt-3 rounded-2xl bg-muted/40 p-1">
        {MORE_PAGES.filter((item) => !item.feature || features[item.feature]).map((item) => link(item))}
      </ul>
      <ul className="mt-3 rounded-2xl bg-muted/40 p-1">
        <li>
          <button
            type="button"
            aria-haspopup="dialog"
            aria-expanded={!!themes}
            onPointerEnter={() => void loadThemes().catch(() => {})}
            onClick={() => setThemes(true)}
            className={ROW}
          >
            <Palette aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate">Theme</span>
            <span className={note}>{getTheme(theme)?.label}</span>
          </button>
        </li>
        {MORE_APP.map((item) =>
          link(item, item.url === "/changelog" && <span className={cn(note, "font-mono text-sm")}>{VERSION}</span>)
        )}
      </ul>
      {themes !== undefined && <ThemePicker open={themes} onOpenChange={setThemes} />}
    </main>
  );
}

function Account(): JSX.Element {
  const name = useConfig((s) => s.name);
  const user = useAuth((s) => s.user);
  const status = useSync((s) => s.status);
  const phase = useSync((s) => s.phase);
  const pending = useSync((s) => s.pending);
  const syncedAt = useSync((s) => s.syncedAt);
  const progress = useSync((s) => s.progress);
  const hasName = !!name && name !== "NULL";

  return (
    <Link href="/settings#account" className={cn(ROW, "mt-4 min-h-18 rounded-2xl bg-muted/40 px-3")}>
      {hasName || user ? (
        <AccountAvatar seed={name} className="size-12 shrink-0" />
      ) : (
        <span className="grid size-12 shrink-0 place-items-center rounded-full bg-muted">
          <UserRound className="size-6 text-muted-foreground" aria-hidden="true" />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{hasName ? name : user?.name || "Your account"}</span>
        <span className={cn("block truncate text-sm font-normal text-muted-foreground", user && status === "error" && "text-destructive")}>
          {user ? syncStatusLabel({ status, phase, pending, syncedAt, progress }) : "On this phone only. Connect to sync"}
        </span>
      </span>
    </Link>
  );
}
