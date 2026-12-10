import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ListingPostSeo, listingMetadata } from "@/components/seo/ListingSeoContent";
import { FooterLinks } from "@/app/homePage/components/FooterLinks";
import { HeaderNav } from "@/app/homePage/components/HeaderNav";
import { InteriorWizard } from "@/components/interiors/wizard";
import { InteriorWizardSkeleton } from "@/components/interiors/skeletons";
import { getListingCity } from "@/constants/listingCities";

// City pages are rendered on first visit and then cached (ISR), not at build time: each one loads nearby
// data for ~40 localities, which made builds slow and hammered the backend as cities were added.
export function generateStaticParams() {
  return [];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ city: string }>;
}): Promise<Metadata> {
  const { city } = await params;
  const cityContext = getListingCity(city);
  if (!cityContext) return listingMetadata("interior");
  return listingMetadata("interior", cityContext);
}

export default async function CityInteriorListingPage({
  params,
}: {
  params: Promise<{ city: string }>;
}) {
  const { city } = await params;
  const cityContext = getListingCity(city);
  if (!cityContext) notFound();
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <HeaderNav />
      <Suspense fallback={<InteriorWizardSkeleton title="List your interior design business free" subtitle="Get enquiries from homeowners directly, with 0% commission. Add your studio, services, past projects and prices, and start receiving leads from people planning their home interiors." />}>
        <InteriorWizard startNew cityContext={cityContext} />
      </Suspense>
      <ListingPostSeo seoKey="interior" cityContext={cityContext} />
      <FooterLinks />
    </div>
  );
}
