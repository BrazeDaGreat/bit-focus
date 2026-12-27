/**
 * Phone Switch
 *
 * Draws a phone screen or the full page. The server cannot know which, so its
 * HTML holds both and CSS hides one before the first paint; once hydrated, the
 * other is unmounted. The full page sits in a Suspense boundary, which React
 * hydrates after the rest, so on a phone it is dropped without ever running.
 *
 * @fileoverview One route, two interfaces
 */

"use client";

import { Suspense, type JSX, type ReactNode } from "react";
import { useIsPhone } from "@/hooks/useIsPhone";

export default function PhoneSwitch({
  phone,
  children,
}: {
  phone: ReactNode;
  children: ReactNode;
}): JSX.Element {
  const isPhone = useIsPhone();
  return (
    <>
      {isPhone !== false && <div className="contents desk:hidden">{phone}</div>}
      {isPhone !== true && (
        <div className="contents phone:hidden">
          <Suspense>{children}</Suspense>
        </div>
      )}
    </>
  );
}
