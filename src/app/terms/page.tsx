import React from "react";
import type { Metadata } from "next";
import { Mail } from "lucide-react";
import { HeaderNav } from "@/app/homePage/components/HeaderNav";
import { FooterLinks } from "@/app/homePage/components/FooterLinks";
import { buildCanonical, OG_IMAGE_URL } from "@/constants/seo";
import { BackButton } from "@/components/common/BackButton";
import { PageBreadcrumbs } from "@/components/common/PageBreadcrumbs";

export const metadata: Metadata = {
  title: "Terms of Use",
  description: "The terms for using Awasio, a property platform with owner verification, relationship managers and home services.",
  alternates: { canonical: buildCanonical("/terms") },
  openGraph: {
    title: "Terms of Use | Awasio",
    description: "The terms for using Awasio, a property platform with owner verification, relationship managers and home services.",
    url: buildCanonical("/terms"),
    type: "website",
    images: [{ url: OG_IMAGE_URL, width: 1200, height: 630, alt: "Awasio" }],
  },
};

import { CONTACT_EMAIL, CONTACT_PHONE, CONTACT_PHONE_TEL } from "@/components/common/InfoPage";

const termsSections = [
  {
    id: "about",
    title: "1. About Awasio",
    content: (
      <div className="space-y-3">
        <p>
          Awasio (<strong>awasio.com</strong> and its apps) helps people buy, rent and find homes in India without a broker. Owners,
          builders, agents, hotels, interior designers and other service providers post listings, and our team provides the
          real-world services described in section 4 to help buyers and tenants close a deal directly with the owner.
        </p>
        <p>
          We do not charge brokerage. We do not own, sell, rent or manage any property shown on the platform, and the final deal is
          made between the buyer or tenant and the owner.
        </p>
      </div>
    ),
  },
  {
    id: "account",
    title: "2. Your account",
    content: (
      <ul className="list-disc space-y-1.5 pl-5">
        <li>You must be 18 or older to use Awasio.</li>
        <li>Give your real name, mobile number and email when you sign up.</li>
        <li>Keep your login details to yourself. You are responsible for what happens under your account.</li>
        <li>Do not scrape, copy in bulk or misuse contact details or listings from the platform.</li>
      </ul>
    ),
  },
  {
    id: "listings",
    title: "3. Listings",
    content: (
      <div className="space-y-3">
        <p>If you post a listing, you confirm that:</p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>you own it or are allowed to advertise it;</li>
          <li>the details, photos, price and availability are true and not misleading;</li>
          <li>any registrations or approvals the law requires for your listing are yours to hold and display.</li>
        </ul>
        <p>We may edit, hide or remove a listing that looks fake, misleading or breaks these terms.</p>
      </div>
    ),
  },
  {
    id: "services",
    title: "4. Our services",
    content: (
      <div className="space-y-3">
        <p>Depending on your plan, Awasio and its team provide these services, which happen outside the app:</p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li><strong>Owner and property verification:</strong> we check that the advertiser is the owner or is allowed to list the property.</li>
          <li><strong>Owner connect:</strong> we connect you with the owner directly, with no broker in between.</li>
          <li><strong>Dedicated relationship manager</strong> on paid plans: a person from our team who shortlists homes for you, coordinates site visits and helps you negotiate with owners.</li>
          <li><strong>Site visit help:</strong> we help you schedule and coordinate property visits.</li>
          <li><strong>Property photoshoot on request:</strong> for owners, we can arrange photos of the property for the listing.</li>
          <li><strong>Initial document check:</strong> a first look at basic property documents to flag obvious problems before you go further.</li>
          <li><strong>Lead services for businesses:</strong> interior designers, builders, agents and other providers get enquiries for real-world work.</li>
        </ul>
        <p>Some services depend on your city and on availability. We will tell you if a service is not available for your request.</p>
      </div>
    ),
  },
  {
    id: "credits",
    title: "5. Credits and paid plans",
    content: (
      <ul className="list-disc space-y-1.5 pl-5">
        <li>Paid plans and credits pay for the services above. Credits are also used to view owner contact details and to promote listings. Free credits may be given on signup.</li>
        <li>Paid credits and plans are activated as soon as payment is confirmed.</li>
        <li>Credits that have been used are not refundable. If you have a problem with a payment, write to us.</li>
      </ul>
    ),
  },
  {
    id: "liability",
    title: "6. Check before you pay",
    content: (
      <div className="space-y-3">
        <p>
          Listings come from advertisers, not from Awasio. Our verification and initial document check reduce risk, but they are not a
          legal title search or legal advice. Visit the property, get the documents checked by a lawyer where needed, and confirm the
          details yourself before paying any money or signing anything.
        </p>
        <p>
          Awasio is not responsible for any loss, dispute or payment between users, or for the accuracy of what advertisers post.
        </p>
      </div>
    ),
  },
  {
    id: "changes",
    title: "7. Changes to these terms",
    content: <p>We may update these terms from time to time. Using Awasio after a change means you accept the updated terms.</p>,
  },
];

export default function TermsPage() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <HeaderNav />

      <main className="flex-1">
        <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-8 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <BackButton fallbackHref="/" label="Back to Home" variant="pill" size="sm" />
            <PageBreadcrumbs items={[{ label: "Terms of Use" }]} renderJsonLd={true} />
          </div>

          <header>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-950 dark:text-white">Terms of Use</h1>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              By using Awasio you agree to these terms. Last updated: December 2026.
            </p>
          </header>

          <div className="space-y-4">
            {termsSections.map((section) => (
              <section
                key={section.id}
                className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900"
              >
                <h2 className="mb-3 text-base font-bold text-slate-900 sm:text-lg dark:text-white">{section.title}</h2>
                <div className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">{section.content}</div>
              </section>
            ))}

            <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="mb-3 text-base font-bold text-slate-900 sm:text-lg dark:text-white">8. Contact us</h2>
              <p className="flex flex-wrap items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
                <Mail className="h-4 w-4 text-rose-600" aria-hidden />
                Questions, complaints or requests to remove a listing:{" "}
                <a href={`mailto:${CONTACT_EMAIL}`} className="font-semibold text-rose-600 hover:underline dark:text-rose-400">
                  {CONTACT_EMAIL}
                </a>{" "}
                or call{" "}
                <a href={CONTACT_PHONE_TEL} className="font-semibold text-rose-600 hover:underline dark:text-rose-400">
                  {CONTACT_PHONE}
                </a>
              </p>
            </section>
          </div>
        </div>
      </main>

      <FooterLinks />
    </div>
  );
}
