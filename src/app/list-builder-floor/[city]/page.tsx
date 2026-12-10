import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { listingMetadata } from "@/components/seo/ListingSeoContent";
import { PropertyListingLanding } from "@/app/post-property-free/PropertyListingLanding";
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
  if (!cityContext) return listingMetadata("builderFloor");
  return listingMetadata("builderFloor", cityContext);
}

export default async function CityListingPage({
  params,
}: {
  params: Promise<{ city: string }>;
}) {
  const { city } = await params;
  const cityContext = getListingCity(city);
  if (!cityContext) notFound();
  return <PropertyListingLanding seoKey="builderFloor" cityContext={cityContext} />;
}
