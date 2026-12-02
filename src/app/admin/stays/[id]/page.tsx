"use client";

import { ResourceDetailPage } from "@/features/admin/resourcePages";
import { staysConfig } from "@/features/admin/resources";

export default function Page() {
  return <ResourceDetailPage config={staysConfig} />;
}
