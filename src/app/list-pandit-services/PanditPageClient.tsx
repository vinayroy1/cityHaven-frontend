"use client";

import { Flame } from "lucide-react";
import type { ListingPlacePrefill } from "@/lib/listingPlacePrefill";
import { PublicListingPost } from "@/components/listingPost/PublicListingPost";
import { useMyPanditQuery } from "@/features/pandit/api";
import { PanditWizard } from "@/components/pandit/PanditWizard";

/** Public posting form (no dashboard, no login needed to start); managing the listing stays in /dashboard/pandit-profile. */
export default function PanditPageClient({ prefill }: { prefill?: ListingPlacePrefill } = {}) {
  return (
    <PublicListingPost
      icon={Flame}
      eyebrow="Pandit & Vastu"
      title="List your puja and vastu services on Awasio"
      subtitle="About 5 minutes. Get enquiries for pujas and vastu consultations."
      useOwnerQuery={useMyPanditQuery}
      Wizard={PanditWizard}
      prefill={prefill}
      manageHref={(id) => `/dashboard/pandit-profile?id=${id}`}
    />
  );
}
