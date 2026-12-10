import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ListingPostSeo, listingMetadata } from "@/components/seo/ListingSeoContent";
import { FooterLinks } from "@/app/homePage/components/FooterLinks";
import ArchitectPageClient from "../ArchitectPageClient";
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
  if (!cityContext) return listingMetadata("architect");
  return listingMetadata("architect", cityContext);
}

export default async function CityArchitectListingPage({
  params,
}: {
  params: Promise<{ city: string }>;
}) {
  const { city } = await params;
  const cityContext = getListingCity(city);
  if (!cityContext) notFound();
  return (
    <>
      <ArchitectPageClient cityContext={cityContext} />
      <ListingPostSeo seoKey="architect" cityContext={cityContext} />
      <FooterLinks />
    </>
  );
}
