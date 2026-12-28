/**
 * Home Page
 *
 * A server-rendered shell around the dashboard. The greeting — the page's
 * largest paint — and the wrapper are part of the prerendered HTML; everything
 * that depends on the user's local data lives in the client `Dashboard` and
 * fills in after hydration behind fixed-size placeholders.
 *
 * Phones and tablets open on the timer, so the same address shows theirs
 * instead. The dashboard is Home on desktops and the Stats tab on tablets.
 */

import type { JSX } from "react";
import GreetingHeader from "@/components/dashboard/GreetingHeader";
import Dashboard from "@/components/dashboard/Dashboard";
import MobileTimer from "@/components/mobile/MobileTimer";
import ScreenSwitch from "@/components/ScreenSwitch";
import TabletTimer from "@/components/tablet/TabletTimer";

export default function HomePage(): JSX.Element {
  return (
    <ScreenSwitch phone={<MobileTimer />} tablet={<TabletTimer />}>
      <div className="mx-auto w-full max-w-screen-xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        <GreetingHeader />
        <Dashboard />
      </div>
    </ScreenSwitch>
  );
}
