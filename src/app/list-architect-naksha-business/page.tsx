import type { Metadata } from "next";
import { ListingPostSeo, listingMetadata } from "@/components/seo/ListingSeoContent";
import { FooterLinks } from "@/app/homePage/components/FooterLinks";
import ArchitectPageClient from "./ArchitectPageClient";

export const metadata: Metadata = listingMetadata("architect");

/** The listing form itself (no account needed to start), with the search copy below it. One URL per listing type. */
export default function Page() {
  return (
    <>
      <ArchitectPageClient />
      <ListingPostSeo seoKey="architect" />
      <FooterLinks />
    </>
  );
}
