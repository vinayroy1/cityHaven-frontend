import React, { Suspense } from "react";
import Link from "next/link";
import { Building2, ShieldCheck, Users } from "lucide-react";
import { HeaderNav } from "@/app/homePage/components/HeaderNav";
import { PropertyListingFlow } from "@/components/propertyListing/PropertyListingFlow";
import { ListingSeoDetails, ListingSeoHero } from "@/components/seo/ListingSeoContent";
import { BackButton } from "@/components/common/BackButton";
import { PageBreadcrumbs } from "@/components/common/PageBreadcrumbs";
import { LISTING_SEO, type ListingSeoKey } from "@/constants/listingSeo";
import type { ListingCity } from "@/constants/listingCities";
import {
  getListingCityInsights,
  getListingLocalityInsights,
  ListingCityInsights,
  ListingLocalityInsights,
  ListingLocalityLinks,
  listingAction,
} from "@/components/seo/ListingCityInsights";
import { siblingLocalities, getListingLocalities, type ListingLocality } from "@/lib/seo/listingLocalities";
import { FooterLinks } from "@/app/homePage/components/FooterLinks";

/**
 * "Post property" page: the main hub (/post-property-free) and every category page (/rent-out-flat,
 * /list-plot-for-sale, …). Same listing form, opened pre-set to the page's category; own H1, copy and FAQ.
 */
export async function PropertyListingLanding({
  seoKey = "property",
  cityContext,
  locality,
}: {
  seoKey?: ListingSeoKey;
  cityContext?: ListingCity;
  /** Locality page (/rent-out-flat/pune/kharadi): needs cityContext. */
  locality?: ListingLocality;
}) {
  const s = LISTING_SEO[seoKey];
  // Headings, FAQs and copy say "Kharadi, Pune" on a locality page; the form keeps the real city.
  const placeContext = cityContext && locality ? { ...cityContext, city: `${locality.name}, ${cityContext.city}` } : cityContext;
  const [insights, localityInsights, localities] = await Promise.all([
    cityContext && !locality ? getListingCityInsights(seoKey, cityContext) : null,
    cityContext && locality ? getListingLocalityInsights(seoKey, cityContext, locality) : null,
    cityContext ? getListingLocalities(cityContext) : [],
  ]);
  const action = listingAction(seoKey);
  const linkNoun = action.charAt(0).toUpperCase() + action.slice(1);
  const cityCrumbs = cityContext && locality
    ? [{ label: cityContext.city, href: `${s.path}/${cityContext.slug}` }, { label: locality.name }]
    : cityContext
      ? [{ label: cityContext.city }]
      : [];
  const crumbs =
    seoKey === "property"
      ? cityContext
        ? [{ label: "Post Property", href: LISTING_SEO.property.path }, ...cityCrumbs]
        : [{ label: "Post Property" }]
      : cityContext
        ? [
            { label: "Post Property", href: LISTING_SEO.property.path },
            { label: s.navLabel, href: s.path },
            ...cityCrumbs,
          ]
        : [{ label: "Post Property", href: LISTING_SEO.property.path }, { label: s.navLabel }];
  return (
    <div className="min-h-screen w-full max-w-full overflow-x-hidden bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 flex flex-col transition-colors duration-150">
      {/* Global Navigation Header */}
      <HeaderNav />

      {/* Main Content Area */}
      <main className="relative flex-1 w-full max-w-full overflow-x-hidden bg-gradient-to-br from-rose-50/70 via-white to-emerald-50/50 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_8%_12%,rgba(244,63,94,0.10),transparent_38%),radial-gradient(circle_at_92%_0%,rgba(16,185,129,0.10),transparent_34%)]" />

        <div className="relative mx-auto w-full max-w-6xl px-3 sm:px-6 lg:px-8 py-3 sm:py-6">
          {/* Top Breadcrumbs & Back Bar */}
          <div className="mb-3 sm:mb-4 flex flex-row items-center justify-between gap-2 border-b border-slate-200/80 dark:border-slate-800 pb-2.5 sm:pb-3">
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              <BackButton fallbackHref="/dashboard/properties" label="Back" variant="pill" />

              <PageBreadcrumbs items={crumbs} renderJsonLd={true} />
            </div>

            <div className="inline-flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 px-2.5 sm:px-3 py-1 rounded-full shrink-0">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="hidden sm:inline">Verified Inquiries • 0% Commission to Awasio</span>
              <span className="sm:hidden">Direct Verified</span>
            </div>
          </div>

          <ListingSeoHero seoKey={seoKey} compact cityContext={placeContext} />

          {/* Mobile View: Ultra-Compact 2-Column Quick Portal Switcher (~44px height) */}
          <div className="sm:hidden mb-3 grid grid-cols-2 gap-2">
            <Link
              href="/post-project"
              className="flex items-center gap-2 rounded-xl border border-rose-200/90 bg-gradient-to-r from-rose-50/90 via-white to-amber-50/60 p-2 shadow-2xs active:scale-[0.98] transition dark:border-rose-900/40 dark:bg-slate-900/90 dark:from-slate-900 dark:to-slate-900"
            >
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-rose-500 text-white shadow-2xs">
                <Building2 className="h-3.5 w-3.5" />
              </div>
              <div className="min-w-0 flex-1">
                <span className="block text-[11px] font-bold text-slate-900 dark:text-white truncate leading-tight">
                  Post Project
                </span>
                <span className="block text-[9px] font-semibold text-rose-600 dark:text-rose-400 truncate mt-0.5">
                  For Builders →
                </span>
              </div>
            </Link>

            <Link
              href="/flatmates/post"
              className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-2 shadow-2xs active:scale-[0.98] transition hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-rose-600 text-white shadow-2xs">
                <Users className="h-3.5 w-3.5" />
              </div>
              <div className="min-w-0 flex-1">
                <span className="block text-[11px] font-bold text-slate-900 dark:text-white truncate leading-tight">
                  Post Flatmate
                </span>
                <span className="block text-[9px] font-semibold text-rose-600 dark:text-rose-400 truncate mt-0.5">
                  Find Roommate →
                </span>
              </div>
            </Link>
          </div>

          {/* Desktop View: Symmetrical Side-by-Side 2-Column Banner Grid */}
          <div className="hidden sm:grid sm:grid-cols-2 sm:gap-4 mb-6">
            {/* Builder / Project Owner Card */}
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-rose-200/90 bg-gradient-to-r from-rose-50/80 via-white to-amber-50/50 p-3.5 shadow-2xs dark:border-rose-900/40 dark:bg-slate-900 dark:from-slate-900 dark:to-slate-900">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600 dark:bg-rose-950 dark:text-rose-400">
                  <Building2 className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-xs font-bold text-slate-900 dark:text-white truncate">
                    Listing a Project or Township?
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                    For builders, towers, floor plans & RERA.
                  </p>
                </div>
              </div>
              <Link
                href="/post-project"
                className="inline-flex items-center justify-center gap-1 rounded-xl bg-slate-900 px-3.5 py-1.5 text-xs font-bold text-white shadow-2xs transition hover:bg-slate-800 dark:bg-white dark:text-slate-950 shrink-0"
              >
                <span>Project Portal</span>
                <span aria-hidden="true">&rarr;</span>
              </Link>
            </div>

            {/* Flatmate / Roommate Card */}
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
                  <Users className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-xs font-bold text-slate-900 dark:text-white truncate">
                    Looking for Flatmates or Sharing?
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                    Post room requirements with habits & 0 brokerage.
                  </p>
                </div>
              </div>
              <Link
                href="/flatmates/post"
                className="inline-flex items-center justify-center gap-1 rounded-xl bg-slate-900 px-3.5 py-1.5 text-xs font-bold text-white shadow-2xs transition hover:bg-slate-800 dark:bg-white dark:text-slate-950 shrink-0"
              >
                <span>Post Flatmate</span>
                <span aria-hidden="true">&rarr;</span>
              </Link>
            </div>
          </div>

          {/* Form Wizard Flow */}
          <Suspense
            fallback={
              <div className="min-h-[100svh] rounded-3xl border border-slate-200/80 bg-white/90 p-6 sm:p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900/80">
                <p className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                  Post Free Property Ads for Rent or Sale Online
                </p>
                <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                  Rent or Sell Your Property Without a Broker — choose Sell, Rent, or PG/Hostel, add your locality, price, and photos.
                </p>
                <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3 animate-pulse">
                  <div className="h-11 rounded-xl bg-slate-100 dark:bg-slate-800" />
                  <div className="h-11 rounded-xl bg-slate-100 dark:bg-slate-800" />
                  <div className="h-11 rounded-xl bg-slate-100 dark:bg-slate-800" />
                  <div className="h-11 rounded-xl bg-slate-100 dark:bg-slate-800" />
                </div>
              </div>
            }
          >
            <PropertyListingFlow
              preset={s.preset}
              cityContext={cityContext}
              localityPrefill={
                locality
                  ? {
                      name: locality.name,
                      pincode: localityInsights?.pincode,
                      lat: localityInsights?.coordinates?.lat,
                      lng: localityInsights?.coordinates?.lng,
                    }
                  : undefined
              }
            />
          </Suspense>
        </div>
        <div className="relative">
          {insights && <ListingCityInsights data={insights} />}
          {localityInsights && <ListingLocalityInsights data={localityInsights} />}
          {cityContext && (
            <ListingLocalityLinks
              basePath={s.path}
              city={cityContext}
              noun={linkNoun}
              localities={locality ? siblingLocalities(localities, locality.key) : localities}
              current={locality?.key}
            />
          )}
          <ListingSeoDetails
            seoKey={seoKey}
            showCta={false}
            extraFaqs={localityInsights?.faqs ?? insights?.faqs}
            city={locality?.name ?? cityContext?.city}
            parentCity={
              cityContext && locality ? { name: cityContext.city, href: `${s.path}/${cityContext.slug}` } : undefined
            }
          />
        </div>
      </main>
      <FooterLinks />
    </div>
  );
}

