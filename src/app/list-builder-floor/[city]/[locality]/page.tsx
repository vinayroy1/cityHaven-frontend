import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { listingMetadata } from "@/components/seo/ListingSeoContent";
import { PropertyListingLanding } from "@/app/post-property-free/PropertyListingLanding";
import { resolveListingLocality } from "@/lib/seo/listingLocalities";

// Locality pages are rendered on first visit and then cached (ISR), not at build time: see listingLocalities.ts.
export function generateStaticParams() {
  return [];
}

type Params = { params: Promise<{ city: string; locality: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { city, locality } = await params;
  const hit = await resolveListingLocality(city, locality);
  if (!hit) return listingMetadata("builderFloor");
  return listingMetadata("builderFloor", hit.city, hit.locality);
}

export default async function LocalityListingPage({ params }: Params) {
  const { city, locality } = await params;
  const hit = await resolveListingLocality(city, locality);
  if (!hit) notFound();
  return <PropertyListingLanding seoKey="builderFloor" cityContext={hit.city} locality={hit.locality} />;
}
