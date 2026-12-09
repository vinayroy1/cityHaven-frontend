"use client";

import { usePathname } from "next/navigation";
import { ProjectDetailSkeleton } from "../components/ProjectDetailSkeleton";
import { PageLoadingSkeleton } from "@/components/common/PageLoadingSkeleton";
import { skeletonHintFor } from "@/components/common/NavigationProgress";

// Same URL shape serves city lists (/new-projects/noida) and projects
// (/new-projects/godrej-woods-noida): use the hint set by the navigation that got here.
export default function Loading() {
  const pathname = usePathname();
  if (skeletonHintFor(pathname) === "search") return <PageLoadingSkeleton variant="search" />;
  return <ProjectDetailSkeleton />;
}
