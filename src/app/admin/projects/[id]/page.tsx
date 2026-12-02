"use client";

import { ResourceDetailPage } from "@/features/admin/resourcePages";
import { projectsConfig } from "@/features/admin/resources";

export default function Page() {
  return <ResourceDetailPage config={projectsConfig} />;
}
