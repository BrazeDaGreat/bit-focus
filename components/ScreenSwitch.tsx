/**
 * Screen Switch
 *
 * Draws the phone screen, the tablet screen or the full page. The server cannot
 * know which, so its HTML holds all of them and CSS shows one before the first
 * paint; once hydrated, the others are unmounted. The larger two sit in Suspense
 * boundaries, which React hydrates after the rest, so on a phone they are
 * dropped without ever running.
 *
 * @fileoverview One route, up to three interfaces
 */

"use client";

import { Suspense, type JSX, type ReactNode } from "react";
import { useScreen } from "@/hooks/useScreen";

export default function ScreenSwitch({
  phone,
  tablet,
  children,
}: {
  phone: ReactNode;
  /** Left out, tablets get the full page. */
  tablet?: ReactNode;
  children: ReactNode;
}): JSX.Element {
  const screen = useScreen();
  const hasTablet = tablet !== undefined;
  const full = screen === null || screen === "desk" || (screen === "tablet" && !hasTablet);
  return (
    <>
      {(screen === null || screen === "phone") && <div className="hidden phone:contents">{phone}</div>}
      {hasTablet && (screen === null || screen === "tablet") && (
        <div className="hidden tablet:contents">
          <Suspense>{tablet}</Suspense>
        </div>
      )}
      {full && (
        <div className={hasTablet ? "hidden desk:contents" : "contents phone:hidden"}>
          <Suspense>{children}</Suspense>
        </div>
      )}
    </>
  );
}
