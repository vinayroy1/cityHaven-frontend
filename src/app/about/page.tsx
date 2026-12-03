import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { buildCanonical, OG_IMAGE_URL } from "@/constants/seo";
import { InfoPage, type InfoSection } from "@/components/common/InfoPage";

export const metadata: Metadata = {
  title: "About Awasio",
  description: "Awasio helps you buy, rent and find homes in India without a broker: owner verification, a relationship manager on paid plans, site visit help and home services.",
  alternates: { canonical: buildCanonical("/about") },
  openGraph: {
    title: "About Awasio",
    description: "Awasio helps you buy, rent and find homes in India without a broker: owner verification, a relationship manager on paid plans, site visit help and home services.",
    url: buildCanonical("/about"),
    type: "website",
    images: [{ url: OG_IMAGE_URL, width: 1200, height: 630, alt: "Awasio" }],
  },
};

const sections: InfoSection[] = [
  {
    id: "what",
    title: "What Awasio is",
    content: (
      <>
        <p>
          Awasio helps you buy, rent and find homes across India without a broker. Owners, builders, agents, hotels and stays, flatmates,
          interior designers, architects and construction companies post listings, and our team helps you connect with them directly.
        </p>
        <p>We do not charge brokerage, and the final deal is made between you and the owner.</p>
      </>
    ),
  },
  {
    id: "services",
    title: "Our services",
    content: (
      <ul className="list-disc space-y-1.5 pl-5">
        <li>Owner and property verification by the Awasio team.</li>
        <li>Direct connection with owners, with no broker in between.</li>
        <li>A dedicated relationship manager on paid plans, who shortlists homes, coordinates site visits and helps you negotiate.</li>
        <li>Help booking site visits.</li>
        <li>Property photoshoot on request, for owners.</li>
        <li>An initial check of basic property documents.</li>
        <li>Enquiries for interior designers, builders, agents and other home-service businesses.</li>
      </ul>
    ),
  },
  {
    id: "find",
    title: "What you can do here",
    content: (
      <ul className="list-disc space-y-1.5 pl-5">
        <li>Search homes, plots and commercial spaces to buy or rent, and new projects.</li>
        <li>Find flatmates, hotels and stays, and home-service providers.</li>
        <li>Post your own listing for free.</li>
        <li>Use free tools such as the EMI and stamp duty calculators, rent receipts and price trends.</li>
      </ul>
    ),
  },
  {
    id: "safety",
    title: "Stay safe",
    content: (
      <p>
        Listings are posted by advertisers. Our verification and document check reduce risk but are not legal advice. Visit the property, get
        the documents checked by a lawyer where needed and confirm the details yourself before paying any money. See our{" "}
        <Link href="/terms" className="font-semibold text-rose-600 hover:underline">
          Terms of Use
        </Link>
        .
      </p>
    ),
  },
];

export default function AboutPage() {
  return (
    <InfoPage
      title="About Awasio"
      crumb="About Us"
      intro="Find homes across India without a broker, with verified owners and a team that helps you close the deal."
      sections={sections}
      contactLine="Questions, feedback or partnerships:"
    >
      <div className="flex flex-wrap gap-3">
        <Link href="/propertySearch" className="rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-700">
          Search properties
        </Link>
        <Link
          href="/post-property-free"
          className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          Post a property free
        </Link>
      </div>
    </InfoPage>
  );
}
