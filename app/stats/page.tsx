import type { JSX } from "react";
import TabletStats from "@/components/tablet/TabletStats";

/** The tablet's Stats tab. Desktops have this on Home; phones do without. */
export default function StatsPage(): JSX.Element {
  return <TabletStats />;
}
