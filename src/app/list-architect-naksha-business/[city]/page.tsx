import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ListingPostSeo, listingMetadata } from "@/components/seo/ListingSeoContent";
import { FooterLinks } from "@/app/homePage/components/FooterLinks";
import ArchitectPageClient from "../ArchitectPageClient";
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
