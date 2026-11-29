import type { Metadata } from "next";
import { ListingPostSeo, listingMetadata } from "@/components/seo/ListingSeoContent";
import { FooterLinks } from "@/app/homePage/components/FooterLinks";
import { HeaderNav } from "@/app/homePage/components/HeaderNav";
import { StayEditor } from "@/components/stays/StayEditor";

export const metadata: Metadata = listingMetadata("stay");

/** The listing form itself (no account needed to start), with the search copy below it. One URL per listing type. */
export default function Page() {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <HeaderNav />
      <StayEditor />
      <ListingPostSeo seoKey="stay" />
      <FooterLinks />
    </div>
  );
}
