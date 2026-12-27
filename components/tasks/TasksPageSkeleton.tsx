import MobileTasksSkeleton from "@/components/mobile/MobileTasksSkeleton";
import PhoneSwitch from "@/components/mobile/PhoneSwitch";
import { TaskWorkspaceSkeleton } from "./TaskWorkspaceSkeleton";

export function TasksPageSkeleton() {
  return (
    <PhoneSwitch phone={<MobileTasksSkeleton />}>
      <TaskWorkspaceSkeleton />
    </PhoneSwitch>
  );
}
