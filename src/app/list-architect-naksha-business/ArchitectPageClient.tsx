"use client";

import { PencilRuler } from "lucide-react";
import { PublicListingPost } from "@/components/listingPost/PublicListingPost";
import { useMyArchitectQuery } from "@/features/architect/api";
import { ArchitectWizard } from "@/components/architect/ArchitectWizard";

/** Public posting form (no dashboard, no login needed to start); managing the listing stays in /dashboard/architect-profile. */
export default function ArchitectPageClient() {
  return (
    <PublicListingPost
      icon={PencilRuler}
      eyebrow="Architect / Naksha"
      title="List your architecture business on Awasio"
      subtitle="About 5 minutes. Get enquiries for house plans and elevations."
      useOwnerQuery={useMyArchitectQuery}
      Wizard={ArchitectWizard}
      manageHref={(id) => `/dashboard/architect-profile?id=${id}`}
    />
  );
}
