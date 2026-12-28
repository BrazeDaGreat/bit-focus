/**
 * App Shell - First-Run Gate and Application Frame
 *
 * Client wrapper that decides what the user sees on load: the onboarding flow
 * for first-time visitors, or the full application frame (sidebar + top bar +
 * page content) for returning users.
 *
 * First-run detection relies on the user configuration store. A fresh install
 * has no configuration record, so the store keeps its default name of "NULL".
 * Once onboarding writes a real name via `setConfig`, the store updates and this
 * component re-renders into the full app — no reload required.
 *
 * A restored profile takes the same path. When sync pulls an existing account
 * down onto this device it writes the configuration record and refreshes the
 * store, so onboarding disappears on its own without anyone filling it in.
 *
 * A database that cannot be read is not a fresh install: that shows a recovery
 * view instead, so nothing is written over the profile still stored.
 *
 * @fileoverview Gates the app behind onboarding until a profile exists.
 * @author BIT Focus Development Team
 * @since v0.18.2
 */

"use client";

import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type JSX,
  type ReactNode,
} from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useConfig } from "@/hooks/useConfig";
import { useSync } from "@/hooks/useSync";
import { AppSidebar } from "@/components/AppSidebar";
import { AmbienceAudio } from "@/components/sidebar/AmbienceMixer";
import FloatingNotepad from "@/components/FloatingNotepad";
import TopBar from "@/components/TopBar";
import GlobalShortcuts from "@/components/GlobalShortcuts";
import SyncBridge from "@/components/auth/SyncBridge";
import AutoBackup from "@/components/AutoBackup";
import PipHost from "@/components/PipHost";
import BlockEndNotice from "@/components/BlockEndNotice";
import WhatsNewToast from "@/components/WhatsNewToast";
import UpdateNotice from "@/components/UpdateNotice";
import ProblemScreen, { PRIMARY_BUTTON, QUIET_BUTTON } from "@/components/ProblemScreen";
import TimerResumeNotice from "@/components/TimerResumeNotice";
import StorageCare from "@/components/StorageCare";
import TouchHeader from "@/components/mobile/TouchHeader";
import PhoneTabs from "@/components/mobile/PhoneTabs";
import TabletNav from "@/components/tablet/TabletNav";
import { Toaster } from "@/components/ui/sonner";
import { cn } from "@/lib/utils";
import { useScreen } from "@/hooks/useScreen";
import { writeProfileHint } from "@/lib/profileHint";
import { reloadApp } from "@/lib/app-reload";
import db from "@/lib/db";

/**
 * Onboarding is a large, one-time flow. Returning users never need it, so it is
 * fetched only when the profile check says it is required.
 */
const Onboarding = dynamic(() => import("@/components/onboarding/Onboarding"), {
  ssr: false,
  loading: () => <BootSplash />,
});

/** Touch screens: toasts drop in from the top, because Start lives at the bottom. */
const TOUCH_TOAST_OFFSET = { top: "calc(0.5rem + env(safe-area-inset-top))" };

/** Sonner's own type and buttons are sized for a mouse. */
const TOUCH_TOAST_CLASSES = {
  toast: "!flex-wrap !text-base !rounded-2xl !py-2 !min-h-16",
  // Buttons this big move to their own line before they squeeze the words.
  content: "!flex-[1_1_11rem]",
  description: "!text-sm !text-muted-foreground",
  actionButton: "!h-12 !rounded-xl !px-4 !text-base !ml-0",
  cancelButton: "!h-12 !rounded-xl !px-4 !text-base",
  closeButton: "!size-8",
};

/** The Focus page's control dock runs along the bottom edge; toasts sit above it. */
const FOCUS_TOAST_OFFSET = { bottom: "5.5rem" };

/** How long the first database read may take before we say something. */
const SLOW_LOAD_MS = 8000;

const noopSubscribe = () => () => {};

/** True while rendering on the server and while hydrating; false afterwards. */
function useIsServerRender(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => false,
    () => true
  );
}

/**
 * Boot Splash
 *
 * Minimal centered mark shown while the configuration record is read from
 * IndexedDB. Kept intentionally quiet to avoid a jarring flash before the real
 * UI resolves.
 *
 * As an `overlay` it sits on top of the server-rendered app frame and is only
 * displayed when no profile hint is stored (see `lib/profileHint.ts`), so
 * returning users never see it.
 *
 * A `slow` load covers the frame for everyone, returning users included.
 */
function BootSplash({
  note,
  overlay = false,
  slow = false,
}: { note?: string; overlay?: boolean; slow?: boolean } = {}): JSX.Element {
  return (
    <div
      {...(overlay && !slow ? { "data-boot-overlay": "" } : {})}
      className={cn(
        "flex-col gap-4 items-center justify-center bg-background",
        slow ? "fixed inset-0 z-[100] flex p-6 text-center" : overlay ? "" : "flex flex-1 min-h-screen"
      )}
    >
      <span className="font-mono text-sm tracking-[0.3em] text-muted-foreground motion-safe:animate-pulse">
        BIT·FOCUS
      </span>
      {note && (
        <span className="text-xs text-muted-foreground">{note}</span>
      )}
      {slow && (
        <>
          <span role="status" className="max-w-xs text-xs text-muted-foreground">
            Still opening your data. Another BIT Focus tab may be blocking it: close it, or reload.
          </span>
          <button type="button" onClick={reloadApp} className={QUIET_BUTTON}>
            Reload
          </button>
        </>
      )}
    </div>
  );
}

/**
 * Shown when the profile cannot be read. Nothing else is mounted behind it, so
 * nothing can write over the data that is still there.
 */
function DatabaseRecovery({ retry }: { retry: () => Promise<void> }): JSX.Element {
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    try {
      // Dexie refuses every read after a failed open until it is opened again.
      await db.open();
    } catch (error) {
      console.error("Could not open the database:", error);
    }
    await retry();
    setBusy(false);
  };

  return (
    <ProblemScreen
      fullScreen
      title="Couldn't open your data"
      message="Your data is still in this browser. Close other BIT Focus tabs, then try again."
    >
      <button type="button" disabled={busy} onClick={() => void run()} className={PRIMARY_BUTTON}>
        {busy ? "Opening…" : "Try again"}
      </button>
      <button type="button" onClick={reloadApp} className={QUIET_BUTTON}>
        Reload
      </button>
    </ProblemScreen>
  );
}

/**
 * App Shell Component
 *
 * @param props.children - Page content rendered inside the app frame.
 * @returns Onboarding flow, a boot splash, or the full application frame.
 */
export default function AppShell({
  children,
}: {
  children: ReactNode;
}): JSX.Element {
  const name = useConfig((s) => s.name);
  const loadError = useConfig((s) => s.loadError);
  const loadConfig = useConfig((s) => s.loadConfig);
  const bootstrapping = useSync((s) => s.bootstrapping);
  const pathname = usePathname();
  const screen = useScreen();
  const isPhone = screen === null ? null : screen === "phone";
  const isTablet = screen === null ? null : screen === "tablet";
  const isDesk = screen === null ? null : screen === "desk";

  // Only the home page is prepared for server rendering (its data-dependent
  // parts sit behind fixed-size placeholders). Every other page keeps reading
  // browser-only state such as dates and local storage while it renders, so it
  // is mounted right after hydration instead of being part of the server HTML.
  const serverRender = useIsServerRender();
  const showPage = pathname === "/" || !serverRender;

  // Once the flow is on screen it stays on screen. Someone who signs in from
  // inside onboarding has already typed answers, and replacing the flow with a
  // splash would throw them away — the restore is guarded at the finish line
  // instead.
  const onboardingStarted = useRef(false);

  // One-time initial load. We track completion locally rather than gating on the
  // store's transient `loadingConfig`, because other components (e.g. the
  // sidebar) also call `loadConfig`, which would otherwise flip this back to the
  // splash and unmount/remount the app frame in a loop.
  const [booted, setBooted] = useState(false);

  useEffect(() => {
    let active = true;
    loadConfig().finally(() => {
      if (active) setBooted(true);
    });
    return () => {
      active = false;
    };
  }, [loadConfig]);

  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (booted) return;
    const timer = setTimeout(() => setSlow(true), SLOW_LOAD_MS);
    return () => clearTimeout(timer);
  }, [booted]);

  const needsOnboarding =
    !name || name === "NULL" || name.trim() === "";

  // Only a load that has never worked counts: a later refresh failing must not
  // take away a working app.
  const [everRead, setEverRead] = useState(false);
  if (booted && !loadError && !everRead) setEverRead(true);
  const unreadable = booted && !!loadError && !everRead && needsOnboarding;

  // One toaster for the whole app, whichever branch is on screen.
  const toaster = <Toaster />;

  // Keeps the profile hint honest for the next load's pre-paint check.
  useEffect(() => {
    if (booted && !unreadable) writeProfileHint(!needsOnboarding);
  }, [booted, unreadable, needsOnboarding]);

  // Until the database answers, the frame is still rendered (and server-
  // rendered): returning users get their page straight away, everyone else
  // sits behind the boot overlay. See `lib/profileHint.ts`.
  const awaitingProfile = !booted;

  // Shared pages are read by people without a profile, often without the app
  // at all. They bring their own frame and skip onboarding, sync and the rest.
  if (pathname === "/share" || pathname.startsWith("/share/")) {
    return (
      <>
        {children}
        {toaster}
      </>
    );
  }

  if (unreadable) {
    return (
      <>
        <DatabaseRecovery retry={loadConfig} />
        {toaster}
      </>
    );
  }

  // Signing in on a new device starts a restore. Until it finishes we do not
  // know whether this person already has a name, tags and history waiting, so
  // onboarding waits rather than asking for details that are seconds away —
  // and rather than racing the restore and overwriting it with blank answers.
  if (!awaitingProfile && needsOnboarding && bootstrapping && !onboardingStarted.current) {
    return (
      <>
        <SyncBridge />
        <BootSplash note="Checking your account for existing data…" />
        {toaster}
      </>
    );
  }

  // Sync runs in both branches: someone can connect an account during
  // onboarding to restore an existing profile onto a fresh device.
  if (!awaitingProfile && needsOnboarding) {
    onboardingStarted.current = true;
    return (
      <>
        <SyncBridge />
        <Onboarding />
        {toaster}
      </>
    );
  }

  return (
    <>
      <SyncBridge />
      <AutoBackup />
      <PipHost />
      <BlockEndNotice />
      <WhatsNewToast />
      <UpdateNotice />
      <TimerResumeNotice />
      <StorageCare />
      <AmbienceAudio />
      {isTablet && <FloatingNotepad hideTrigger />}
      {/* Until hydration only CSS knows the screen, so every frame is in the
          HTML and one is shown; after that only the right one is mounted. */}
      {isDesk !== false && (
        <div className="hidden desk:contents">
          <AppSidebar />
        </div>
      )}
      <GlobalShortcuts />
      <div
        className={cn(
          "flex h-dvh min-h-0 min-w-0 flex-1 flex-col overflow-x-hidden overflow-y-auto overscroll-contain",
          // The tablet's bar or rail takes its space from the page, never covers it.
          "tablet:portrait:h-[calc(100dvh-var(--tablet-bar)-env(safe-area-inset-bottom))]",
          "tablet:landscape:ml-[calc(var(--tablet-rail)+env(safe-area-inset-left))]"
        )}
      >
        {isDesk !== false && (
          <div className="hidden desk:contents">
            <TopBar />
          </div>
        )}
        {isDesk !== true && (
          <div className="contents desk:hidden">
            <TouchHeader />
          </div>
        )}
        {showPage ? children : null}
        {/* Keeps the end of every page clear of the phone tab bar. */}
        {isPhone !== false && (
          <div
            className="h-[calc(var(--phone-tabs)+env(safe-area-inset-bottom))] hidden shrink-0 phone:block"
            aria-hidden="true"
          />
        )}
      </div>
      {isPhone !== false && (
        <div className="hidden phone:contents">
          <PhoneTabs />
        </div>
      )}
      {isTablet !== false && (
        <div className="hidden tablet:contents">
          <TabletNav />
        </div>
      )}
      {isPhone || isTablet ? (
        <Toaster
          position="top-center"
          offset={TOUCH_TOAST_OFFSET}
          mobileOffset={TOUCH_TOAST_OFFSET}
          toastOptions={{ classNames: TOUCH_TOAST_CLASSES }}
        />
      ) : (
        <Toaster offset={pathname === "/focus" ? FOCUS_TOAST_OFFSET : undefined} />
      )}
      {awaitingProfile && <BootSplash overlay slow={slow} />}
    </>
  );
}
