import type { Metadata } from "next";
import { ListingPostSeo, listingMetadata } from "@/components/seo/ListingSeoContent";
import { FooterLinks } from "@/app/homePage/components/FooterLinks";
import PanditPageClient from "./PanditPageClient";

export const metadata: Metadata = listingMetadata("pandit");

/** The listing form itself (no account needed to start), with the search copy below it. One URL per listing type. */
export default function Page() {
  return (
    <>
      <PanditPageClient />
      <ListingPostSeo seoKey="pandit" />
      <FooterLinks />
    </>
  );
}
