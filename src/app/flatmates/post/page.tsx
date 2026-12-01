import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Users, ShieldCheck, HeartHandshake } from "lucide-react";
import { HeaderNav } from "@/app/homePage/components/HeaderNav";
import { FlatmateListingWizard } from "@/components/flatmates/FlatmateListingWizard";
import { ListingSeoDetails, listingMetadata } from "@/components/seo/ListingSeoContent";
import { LISTING_SEO } from "@/constants/listingSeo";
import { BackButton } from "@/components/common/BackButton";
import { PageBreadcrumbs } from "@/components/common/PageBreadcrumbs";

export const metadata: Metadata = listingMetadata("flatmate");

export default function PostFlatmatePage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 flex flex-col transition-colors duration-150">
      {/* Global Navigation Header */}
      <HeaderNav />

      {/* Main Content Area */}
      <main className="relative flex-1 bg-gradient-to-br from-rose-50/60 via-white to-amber-50/40 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_12%_10%,rgba(244,63,94,0.08),transparent_38%),radial-gradient(circle_at_88%_0%,rgba(245,158,11,0.08),transparent_34%)]" />

        <div className="relative mx-auto max-w-5xl px-4 py-6 sm:px-6 lg:px-8">
          {/* Breadcrumbs */}
          {/* Desktop only: on mobile the browser back / bottom nav does this and the row just eats space. */}
          <div className="mb-5 hidden min-w-0 items-center gap-3 overflow-hidden sm:flex">
            <BackButton fallbackHref="/flatmate" label="Back" variant="pill" />
            <div className="min-w-0 truncate">
              <PageBreadcrumbs items={[{ label: "Flatmates", href: "/flatmate" }, { label: "Post Requirement" }]} renderJsonLd={true} />
            </div>
          </div>

          {/* Hero: compact banner so the form stays above the fold (mobile and desktop). */}
          <section className="relative mb-4 overflow-hidden rounded-2xl bg-gradient-to-br from-rose-600 via-rose-500 to-orange-400 p-4 text-white shadow-lg shadow-rose-600/20 sm:mb-5 sm:px-6 sm:py-5">
            <div className="pointer-events-none absolute -right-12 -top-16 h-44 w-44 rounded-full bg-white/10" />

            <div className="relative flex items-center gap-5">
              <div className="min-w-0 flex-1">
                <h1 className="text-lg font-extrabold leading-snug tracking-tight sm:text-2xl">{LISTING_SEO.flatmate.h1}</h1>
                {/* Long SEO intro: one line on desktop only. */}
                <p className="mt-1 hidden truncate text-sm text-white/85 sm:block">{LISTING_SEO.flatmate.intro}</p>

                <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px] font-semibold sm:mt-3 sm:gap-2 sm:text-xs">
                  {[
                    { icon: ShieldCheck, text: "100% free" },
                    { icon: HeartHandshake, text: "Zero brokerage" },
                    { icon: Users, text: "Lifestyle matching" },
                  ].map(({ icon: Icon, text }) => (
                    <span key={text} className="inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-rose-700 shadow-sm">
                      <Icon className="h-3.5 w-3.5" /> {text}
                    </span>
                  ))}
                  <Link
                    href="/post-property-free"
                    className="ml-1 hidden font-semibold text-white/90 underline underline-offset-4 hover:text-white sm:inline"
                  >
                    Renting the whole flat? List entire property →
                  </Link>
                </div>
              </div>

              {/* Overlapping flatmate avatars: a small "people" touch, desktop only. */}
              <div className="hidden shrink-0 items-center md:flex" aria-hidden>
                {["🧑‍💻", "👩‍🎓", "🧑‍🍳", "🏠"].map((e, i) => (
                  <span
                    key={e}
                    className={`flex h-12 w-12 items-center justify-center rounded-full text-2xl shadow-md ring-[3px] ring-rose-400/60 ${["bg-sky-100", "bg-amber-100", "bg-emerald-100", "bg-white"][i]} ${i ? "-ml-3" : ""}`}
                  >
                    {e}
                  </span>
                ))}
              </div>
            </div>
          </section>

          {/* Listing Wizard */}
          <FlatmateListingWizard />
        </div>
        <div className="relative">
          <ListingSeoDetails seoKey="flatmate" showCta={false} />
        </div>
      </main>
    </div>
  );
}
