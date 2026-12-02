"use client";

import { ResourceDetailPage } from "@/features/admin/resourcePages";
import { reportsConfig } from "@/features/admin/resources";

export default function Page() {
  return <ResourceDetailPage config={reportsConfig} />;
}
