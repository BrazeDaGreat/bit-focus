/**
 * Home Page
 *
 * A server-rendered shell around the dashboard. The greeting — the page's
 * largest paint — and the wrapper are part of the prerendered HTML; everything
 * that depends on the user's local data lives in the client `Dashboard` and
 * fills in after hydration behind fixed-size placeholders.
 *
 * On a phone the app opens on the timer, so the same address shows that
 * instead. The dashboard is a review surface for larger screens.
 */

import type { JSX } from "react";
import GreetingHeader from "@/components/dashboard/GreetingHeader";
import Dashboard from "@/components/dashboard/Dashboard";
import MobileTimer from "@/components/mobile/MobileTimer";
import PhoneSwitch from "@/components/mobile/PhoneSwitch";

export default function HomePage(): JSX.Element {
  return (
    <PhoneSwitch phone={<MobileTimer />}>
      <div className="mx-auto w-full max-w-screen-xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        <GreetingHeader />
        <Dashboard />
      </div>
    </PhoneSwitch>
  );
}
