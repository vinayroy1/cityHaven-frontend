import React from "react";
import type { Metadata } from "next";
import { buildCanonical, OG_IMAGE_URL } from "@/constants/seo";
import { PricingClient } from "./PricingClient";

export const metadata: Metadata = {
  title: "Pricing & Contact Packs",
  description:
    "Plans for verified owner connect, a dedicated relationship manager, site visit help and property listing on Awasio, with zero brokerage.",
  alternates: { canonical: buildCanonical("/pricing") },
  openGraph: {
    title: "Pricing & Contact Packs | Awasio",
    description:
      "Connect with verified owners directly, get a relationship manager and site visit help, or list your property. Zero brokerage.",
    url: buildCanonical("/pricing"),
    type: "website",
    images: [{ url: OG_IMAGE_URL, width: 1200, height: 630, alt: "Awasio" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Pricing & Contact Packs | Awasio",
    description: "Verified owner connect, relationship manager and listing plans on Awasio.",
  },
};

const PRICING_FAQS = [
  {
    q: "How does owner connect work?",
    a: "Each pack gives you credits to connect with owners our team has verified, so you can visit and deal with them directly. Unlocking a contact charges credits once per property (the price is shown before you unlock). Once unlocked, you (or your organization members) can view that contact repeatedly without paying again.",
  },
  {
    q: "Who pays for organization listings & unlocks?",
    a: "Listing management is billed to the organization that owns the listing. When an employee unlocks someone else's contact using the organization workspace, the organization's allowance is deducted and shared with authorized members.",
  },
  {
    q: "How are team members and seats billed?",
    a: "Every organization includes 2 team members completely free. Additional members can be added for only 10 credits/month deducted directly from your organization credit balance.",
  },
  {
    q: "Does buying a plan automatically verify my account?",
    a: "No. Verification is an independent trust and safety process. Paid plans include priority verification support, but the verified badge is granted only when KYC documents are submitted and approved.",
  },
];

export default function PricingPage() {
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: PRICING_FAQS.map((faq) => ({
      "@type": "Question",
      name: faq.q,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.a,
      },
    })),
  };

  const productSchema = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: "Awasio Verified Contact Packs & Memberships",
    description: "Verified owner connect, relationship manager, site visit help and property listing plans on Awasio.",
    brand: {
      "@type": "Brand",
      name: "Awasio",
    },
    offers: {
      "@type": "AggregateOffer",
      priceCurrency: "INR",
      lowPrice: "199",
      highPrice: "9999",
      offerCount: "8",
      availability: "https://schema.org/InStock",
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productSchema) }}
      />
      <PricingClient />
    </>
  );
}
