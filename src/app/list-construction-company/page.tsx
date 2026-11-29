import type { Metadata } from "next";
import { ListingPostSeo, listingMetadata } from "@/components/seo/ListingSeoContent";
import { FooterLinks } from "@/app/homePage/components/FooterLinks";
import ConstructionPageClient from "./ConstructionPageClient";

export const metadata: Metadata = listingMetadata("construction");

/** The listing form itself (no account needed to start), with the search copy below it. One URL per listing type. */
export default function Page() {
  return (
    <>
      <ConstructionPageClient />
      <ListingPostSeo seoKey="construction" />
      <FooterLinks />
    </>
  );
}
