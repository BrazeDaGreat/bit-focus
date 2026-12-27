import { Suspense } from "react";
import { TasksPage } from "@/components/tasks/TasksPage";
import { TasksPageSkeleton } from "@/components/tasks/TasksPageSkeleton";
export default function ProjectsPage() {
  return (
    <Suspense fallback={<TasksPageSkeleton />}>
      <TasksPage />
    </Suspense>
  );
}
