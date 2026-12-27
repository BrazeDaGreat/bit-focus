"use client";

import dynamic from "next/dynamic";
import { PHONE_QUERY, useIsPhone } from "@/hooks/useIsPhone";
import MobileTasksSkeleton from "@/components/mobile/MobileTasksSkeleton";
import { TaskWorkspaceSkeleton } from "./TaskWorkspaceSkeleton";

const loadWorkspace = () => import("./TaskWorkspace").then((m) => m.TaskWorkspace);
const loadMobileTasks = () => import("@/components/mobile/MobileTasks");
const TaskWorkspace = dynamic(loadWorkspace, { ssr: false, loading: TaskWorkspaceSkeleton });
const MobileTasks = dynamic(loadMobileTasks, { ssr: false, loading: MobileTasksSkeleton });

// Fetch the one this screen needs along with the page, not after it renders.
if (typeof window !== "undefined")
  void (window.matchMedia(PHONE_QUERY).matches ? loadMobileTasks() : loadWorkspace()).catch(() => {});

/** The workspace, or the plain list phones get. Neither ships to the other. */
export function TasksPage({ initialProjectId }: { initialProjectId?: number }) {
  return useIsPhone() ? (
    <MobileTasks initialProjectId={initialProjectId} />
  ) : (
    <TaskWorkspace initialProjectId={initialProjectId} />
  );
}
