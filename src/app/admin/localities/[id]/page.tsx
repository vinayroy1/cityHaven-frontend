"use client";

import { ResourceDetailPage } from "@/features/admin/resourcePages";
import { localitiesConfig } from "@/features/admin/resources";

export default function Page() {
  return <ResourceDetailPage config={localitiesConfig} />;
}
