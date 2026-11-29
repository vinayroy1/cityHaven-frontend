import type { Metadata } from "next";
import { ListingPostSeo, listingMetadata } from "@/components/seo/ListingSeoContent";
import { FooterLinks } from "@/app/homePage/components/FooterLinks";
import { Suspense } from "react";
import { HeaderNav } from "@/app/homePage/components/HeaderNav";
import { InteriorWizard } from "@/components/interiors/wizard";
import { InteriorWizardSkeleton } from "@/components/interiors/skeletons";

export const metadata: Metadata = listingMetadata("interior");

/** The listing form itself (no account needed to start), with the search copy below it. One URL per listing type. */
export default function Page() {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <HeaderNav />
      <Suspense fallback={<InteriorWizardSkeleton />}>
        <InteriorWizard startNew />
      </Suspense>
      <ListingPostSeo seoKey="interior" />
      <FooterLinks />
    </div>
  );
}
