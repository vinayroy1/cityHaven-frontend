"use client";

import { PencilRuler } from "lucide-react";
import { PublicListingPost } from "@/components/listingPost/PublicListingPost";
import { useMyArchitectQuery } from "@/features/architect/api";
import { ArchitectWizard } from "@/components/architect/ArchitectWizard";

import type { ListingPlacePrefill } from "@/lib/listingPlacePrefill";
import type { ListingCity } from "@/constants/listingCities";

/** Public posting form (no dashboard, no login needed to start); managing the listing stays in /dashboard/architect-profile. */
export default function ArchitectPageClient({ cityContext, prefill }: { cityContext?: ListingCity; prefill?: ListingPlacePrefill }) {
  return (
    <PublicListingPost
      icon={PencilRuler}
      eyebrow="Architect / Naksha"
      title={cityContext ? `List your architecture business in ${cityContext.city} on Awasio` : "List your architecture business on Awasio"}
      subtitle="About 5 minutes. Get enquiries for house plans and elevations."
      useOwnerQuery={useMyArchitectQuery}
      Wizard={ArchitectWizard}
      manageHref={(id) => `/dashboard/architect-profile?id=${id}`}
      cityContext={cityContext}
      prefill={prefill}
    />
  );
}
