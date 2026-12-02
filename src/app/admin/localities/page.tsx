"use client";

import { ResourceListPage } from "@/features/admin/resourcePages";
import { localitiesConfig } from "@/features/admin/resources";

export default function Page() {
  return <ResourceListPage config={localitiesConfig} />;
}
