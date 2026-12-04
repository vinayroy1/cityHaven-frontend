import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { listingMetadata } from "@/components/seo/ListingSeoContent";
import { PropertyListingLanding } from "@/app/post-property-free/PropertyListingLanding";
import { getListingCity, LISTING_CITIES } from "@/constants/listingCities";

export function generateStaticParams() {
  return LISTING_CITIES.map((c) => ({ city: c.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ city: string }>;
}): Promise<Metadata> {
  const { city } = await params;
  const cityContext = getListingCity(city);
  if (!cityContext) return listingMetadata("sellProperty");
  return listingMetadata("sellProperty", cityContext);
}

export default async function CityListingPage({
  params,
}: {
  params: Promise<{ city: string }>;
}) {
  const { city } = await params;
  const cityContext = getListingCity(city);
  if (!cityContext) notFound();
  return <PropertyListingLanding seoKey="sellProperty" cityContext={cityContext} />;
}
