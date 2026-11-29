"use client";

import { HardHat } from "lucide-react";
import { PublicListingPost } from "@/components/listingPost/PublicListingPost";
import { useMyConstructionQuery } from "@/features/construction/api";
import { ConstructionWizard } from "@/components/construction/ConstructionWizard";

/** Public posting form (no dashboard, no login needed to start); managing the listing stays in /dashboard/construction-profile. */
export default function ConstructionPageClient() {
  return (
    <PublicListingPost
      icon={HardHat}
      eyebrow="Construction business"
      title="List your construction business on Awasio"
      subtitle="About 5 minutes. Get enquiries from people building their homes."
      useOwnerQuery={useMyConstructionQuery}
      Wizard={ConstructionWizard}
      manageHref={(id) => `/dashboard/construction-profile?id=${id}`}
    />
  );
}
