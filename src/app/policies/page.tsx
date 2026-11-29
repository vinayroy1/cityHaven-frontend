import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { buildCanonical } from "@/constants/seo";
import { InfoPage, type InfoSection } from "@/components/common/InfoPage";

export const metadata: Metadata = {
  title: { absolute: "Policies & Safety - Awasio" },
  description: "Listing rules, credits and staying safe on Awasio.",
  alternates: { canonical: buildCanonical("/policies") },
};

const sections: InfoSection[] = [
  {
    id: "listings",
    title: "Listing rules",
    content: (
      <ul className="list-disc space-y-1.5 pl-5">
        <li>Only post what you own or are allowed to advertise.</li>
        <li>Keep details, photos and prices true. Remove a listing once it is no longer available.</li>
        <li>No fake listings, duplicate posts or misleading prices. We may hide or remove listings that break these rules.</li>
      </ul>
    ),
  },
  {
    id: "credits",
    title: "Credits and refunds",
    content: (
      <p>
        Credits are used to view contact details and promote listings. Credits that have been used are not refundable. For any payment problem,
        write to us with your payment details.
      </p>
    ),
  },
  {
    id: "contacts",
    title: "Using contact details",
    content: (
      <p>
        Contact details you view on Awasio are for your own enquiry only. Do not spam, resell or share them. Report misuse to us and we will act on
        it.
      </p>
    ),
  },
  {
    id: "safety",
    title: "Stay safe",
    content: (
      <ul className="list-disc space-y-1.5 pl-5">
        <li>Visit the property and check the documents before paying anything.</li>
        <li>Never pay a token or deposit to someone you have not met or verified.</li>
        <li>Awasio never asks for OTPs, passwords or payments over phone or WhatsApp.</li>
      </ul>
    ),
  },
];

export default function PoliciesPage() {
  return (
    <InfoPage
      title="Policies & Safety"
      crumb="Policies"
      intro={
        <>
          The basics for posting and using listings on Awasio. Full terms are in our{" "}
          <Link href="/terms" className="font-semibold text-rose-600 hover:underline">
            Terms of Use
          </Link>
          .
        </>
      }
      sections={sections}
      contactLine="Report a listing or a problem:"
    />
  );
}
