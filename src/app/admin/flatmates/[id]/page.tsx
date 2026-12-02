"use client";

import { ResourceDetailPage } from "@/features/admin/resourcePages";
import { flatmatesConfig } from "@/features/admin/resources";

export default function Page() {
  return <ResourceDetailPage config={flatmatesConfig} />;
}
