import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { buildCanonical, OG_IMAGE_URL } from "@/constants/seo";
import { InfoPage, type InfoSection } from "@/components/common/InfoPage";

export const metadata: Metadata = {
  title: "About Awasio",
  description: "Awasio is an online platform where owners, builders, agents and service providers advertise, and people contact them directly.",
  alternates: { canonical: buildCanonical("/about") },
  openGraph: {
    title: "About Awasio",
    description: "Awasio is an online platform where owners, builders, agents and service providers advertise, and people contact them directly.",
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
          Awasio is an online advertising platform for property and home services. Owners, builders, agents, hotels and stays, flatmates,
          interior designers, architects and construction companies post listings, and you contact them directly.
        </p>
        <p>We are not a real estate agent or broker, and we do not take part in any deal between you and an advertiser.</p>
      </>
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
        Listings are posted by advertisers. Visit the property, check the documents and verify the person you are dealing with before paying any
        money. See our{" "}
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
      intro="An online place to advertise and find property and home services across India."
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
