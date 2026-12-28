import MobileTasksSkeleton from "@/components/mobile/MobileTasksSkeleton";
import ScreenSwitch from "@/components/ScreenSwitch";
import { TaskWorkspaceSkeleton } from "./TaskWorkspaceSkeleton";

export function TasksPageSkeleton() {
  return (
    <ScreenSwitch phone={<MobileTasksSkeleton />}>
      <TaskWorkspaceSkeleton />
    </ScreenSwitch>
  );
}
