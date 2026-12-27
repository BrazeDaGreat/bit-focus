"use client";
import { Suspense } from "react";
import { useParams } from "next/navigation";
import { TasksPage } from "@/components/tasks/TasksPage";
import { TasksPageSkeleton } from "@/components/tasks/TasksPageSkeleton";
export default function ProjectPage() {
  const params = useParams<{ id: string }>();
  return (
    <Suspense fallback={<TasksPageSkeleton />}>
      <TasksPage initialProjectId={Number(params.id)} />
    </Suspense>
  );
}
