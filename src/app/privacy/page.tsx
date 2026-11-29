import React from "react";
import type { Metadata } from "next";
import { buildCanonical, OG_IMAGE_URL } from "@/constants/seo";
import { InfoPage, type InfoSection } from "@/components/common/InfoPage";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "What personal data Awasio collects, why, and how you can control it.",
  alternates: { canonical: buildCanonical("/privacy") },
  openGraph: {
    title: "Privacy Policy | Awasio",
    description: "What personal data Awasio collects, why, and how you can control it.",
    url: buildCanonical("/privacy"),
    type: "website",
    images: [{ url: OG_IMAGE_URL, width: 1200, height: 630, alt: "Awasio" }],
  },
};

const sections: InfoSection[] = [
  {
    id: "collect",
    title: "1. What we collect",
    content: (
      <ul className="list-disc space-y-1.5 pl-5">
        <li>
          <strong>Account details:</strong> your name, mobile number and email.
        </li>
        <li>
          <strong>Listings you post:</strong> the details, photos and contact numbers you add.
        </li>
        <li>
          <strong>How you use the site:</strong> searches, saved listings, enquiries, and basic device and IP information used to keep the site
          working and stop abuse.
        </li>
        <li>
          <strong>Payments:</strong> the payment reference and what you bought. Card and bank details are handled by the payment provider, not
          stored by us.
        </li>
      </ul>
    ),
  },
  {
    id: "use",
    title: "2. How we use it",
    content: (
      <ul className="list-disc space-y-1.5 pl-5">
        <li>To run your account and show your listings.</li>
        <li>When you view a contact, the advertiser may be told who enquired so they can get back to you.</li>
        <li>To send you messages about your account, enquiries and listings.</li>
        <li>To stop spam, fraud and scraping.</li>
      </ul>
    ),
  },
  {
    id: "share",
    title: "3. Sharing",
    content: (
      <p>
        We do not sell your personal data. We share it only as needed to run the service (for example with hosting and payment providers), with the
        advertiser you contact, or when the law requires it.
      </p>
    ),
  },
  {
    id: "choices",
    title: "4. Your choices",
    content: (
      <p>
        You can update your details from your profile. To get a copy of your data or delete your account, email us from your registered email
        address.
      </p>
    ),
  },
  {
    id: "changes",
    title: "5. Changes",
    content: <p>We may update this policy from time to time. The date at the top shows the latest version.</p>,
  },
];

export default function PrivacyPage() {
  return (
    <InfoPage
      title="Privacy Policy"
      crumb="Privacy Policy"
      intro="How Awasio handles your personal data. Last updated: November 2026."
      sections={sections}
      contactLine="Privacy questions or data requests:"
    />
  );
}
