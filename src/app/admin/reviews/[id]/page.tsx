"use client";

import { ResourceDetailPage } from "@/features/admin/resourcePages";
import { reviewsConfig } from "@/features/admin/resources";

export default function Page() {
  return <ResourceDetailPage config={reviewsConfig} />;
}
