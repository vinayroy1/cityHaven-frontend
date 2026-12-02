"use client";

import { ResourceListPage } from "@/features/admin/resourcePages";
import { staysConfig } from "@/features/admin/resources";

export default function Page() {
  return <ResourceListPage config={staysConfig} />;
}
