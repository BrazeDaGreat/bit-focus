"use client";

import { MobileDrawer } from "@/components/ui/mobile-drawer";
import { AmbienceMixer } from "@/components/sidebar/AmbienceMixer";

export default function AmbienceSheet({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <MobileDrawer open={open} onOpenChange={onOpenChange} title="Ambient sounds"
      contentClassName="mx-auto max-w-3xl" bodyClassName="flex min-h-0 flex-col">
      <AmbienceMixer touch />
    </MobileDrawer>
  );
}
