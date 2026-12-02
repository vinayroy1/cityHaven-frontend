"use client";

import { ResourceDetailPage } from "@/features/admin/resourcePages";
import { citiesConfig } from "@/features/admin/resources";

export default function Page() {
  return <ResourceDetailPage config={citiesConfig} />;
}
