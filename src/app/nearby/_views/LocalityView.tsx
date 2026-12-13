import { categoryOf } from "@/components/nearby/nearbyCategories";
import { SignupCreditCard } from "@/components/marketing/SignupCreditCard";
import { LOCALITY_REVIEWS_LIVE, REVIEW_CREDITS, rateAreaHref } from "@/components/localityReview/config";
import { getListingCity } from "@/constants/listingCities";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { cache } from "react";
import { ArrowRight, Building2, ChevronRight, Home, MapPin, Plus, Star, Users } from "lucide-react";
import { HeaderNav } from "@/app/homePage/components/HeaderNav";
import { fetchNearbyData } from "@/components/nearby/NearbyPlaces";
import { HighlightTiles, ScoreRing, connectivityScore, flattenGroups } from "@/components/nearby/LocalityGuide";
import { LocalityExplorer } from "@/components/nearby/LocalityExplorer";
import { LocalityFaq } from "@/components/nearby/LocalityFaq";
import { NearbyFinder } from "@/components/nearby/NearbyFinder";
import { toSearchSlug } from "@/components/search/searchQuery";
import { getCountry } from "@/config/countries";
import { COUNTRY_PREFIXES, countryOfKey } from "./prefix";
import { localityFaqs, localityJsonLd, localityMetadata, type LocalitySeoInput } from "@/components/nearby/seo";
import { FooterLinks } from "@/app/homePage/components/FooterLinks";

const getData = cache(async (cityKey: string, localityKey: string) =>
  fetchNearbyData({ cityKey: cityKey.toLowerCase(), localityKey: localityKey.toLowerCase(), expanded: true }),
);

/** `slug` here is the guide path "{city}/{locality}" used for canonical/JSON-LD URLs. */
function seoInput(slug: string, d: NonNullable<Awaited<ReturnType<typeof getData>>>): LocalitySeoInput {
  return {
    name: d.locality?.name || "",
    city: d.locality?.cityName || "",
    slug,
    pincode: d.pincode,
    coordinates: d.coordinates,
    items: d.groups ? flattenGroups(d.groups) : [],
    indexable: d.indexable,
  };
}

/** `ck` is the full city key ("mumbai" or "ae/dubai"), `lk` the locality key. */
export async function localityViewMetadata(ck: string, lk: string): Promise<Metadata> {
  const d = await getData(ck, lk);
  if (!d?.locality?.name || !d.groups) return { title: "Locality not found", robots: { index: false } };
  return localityMetadata(seoInput(d.locality.path || `${ck}/${lk}`, d));
}

export async function LocalityView({ ck, lk }: { ck: string; lk: string }) {
  const d = await getData(ck, lk);
  if (!d?.locality?.name) {
    // Foreign locality from before country prefixes (/nearby/dubai/jumeirah → /nearby/ae/dubai/jumeirah).
    if (!ck.includes("/")) {
      for (const p of COUNTRY_PREFIXES) {
        const moved = await getData(`${p}/${ck}`, lk);
        if (moved?.locality?.path) permanentRedirect(`/nearby/${moved.locality.path}`);
      }
    }
    notFound();
  }
  // Normalise case/variants to the canonical path.
  if (d.locality.path && d.locality.path !== `${ck}/${lk}`) permanentRedirect(`/nearby/${d.locality.path}`);
  const slug = d.locality.path || `${ck}/${lk}`;
  const cityKey = slug.slice(0, slug.lastIndexOf("/"));

  const name = d.locality.name;
  const city = d.locality.cityName || "";
  const citySlug = city ? toSearchSlug(city) : "";
  const locSlug = toSearchSlug(name);
  const items = d.groups ? flattenGroups(d.groups) : [];
  const seo = seoInput(slug, d);
  const faqs = localityFaqs(seo);
  const jsonLd = localityJsonLd(seo, faqs, `/nearby/${cityKey}`);
  const score = items.length ? connectivityScore(items) : null;
  // Locals land here from search: give them the two things they can do as residents, above the fold.
  const listHref = citySlug && getListingCity(citySlug) ? `/post-property-free/${citySlug}` : "/post-property-free";
  const rateHref = LOCALITY_REVIEWS_LIVE ? rateAreaHref({ locality: name, city: city || null, source: "locality_hero" }) : null;

  const homeLinks = citySlug
    ? [
        { href: `/rent/${citySlug}/${locSlug}`, label: `Rent in ${name}`, icon: Home },
        { href: `/buy/${citySlug}/${locSlug}`, label: `Buy in ${name}`, icon: Building2 },
        { href: `/flatmates?city=${encodeURIComponent(city)}`, label: `Flatmates in ${city}`, icon: Users },
      ]
    : [];

  return (
    <main className="min-h-screen bg-[#f7f8f6] pb-24 dark:bg-slate-950">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <HeaderNav />

      {/* Hero */}
      <section className="relative z-10 border-b border-slate-200/70 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 opacity-[0.35] [background-image:radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:18px_18px] dark:opacity-10"
          />
          <div aria-hidden className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-rose-100/60 blur-3xl dark:bg-rose-950/20" />
        </div>
        <div className="relative mx-auto max-w-6xl px-4 pb-5 pt-3 sm:px-6 sm:pb-10 sm:pt-8">
          <nav className="flex items-center gap-1 text-xs text-slate-500">
            <Link href="/nearby" className="hover:text-slate-800">
              Locality guide
            </Link>
            {city && (
              <>
                <ChevronRight className="h-3 w-3" />
                {cityKey ? (
                  <Link href={`/nearby/${cityKey}`} className="hover:text-slate-800">
                    {city}
                  </Link>
                ) : (
                  city
                )}
              </>
            )}
          </nav>

          <div className="mt-2 flex flex-col gap-3 sm:mt-4 sm:gap-5 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 ring-1 ring-rose-200/70 dark:bg-rose-950/40 dark:text-rose-300 dark:ring-rose-900">
                <MapPin className="h-3.5 w-3.5 text-rose-600" /> {city || getCountry(countryOfKey(cityKey)).name}
              </span>
              <h1 className="mt-1.5 text-2xl font-black sm:mt-2 tracking-tight text-slate-900 dark:text-white sm:text-5xl">
                {name}
                <span className="sr-only">, {city}: {items.some((i) => categoryOf(i) === "metro") ? "nearest metro, hospitals, schools and more" : "hospitals, schools, malls and more nearby"}</span>
              </h1>
              <p className="mt-2 hidden max-w-xl text-sm sm:block text-slate-600 dark:text-slate-400 sm:text-base">
                Everything you&apos;d live close to — metro, hospitals, schools, colleges, malls and more, with walking and
                driving time.
              </p>
              <div className={`mt-3 grid gap-2 sm:mt-4 sm:flex sm:flex-wrap ${rateHref ? "grid-cols-2" : "grid-cols-1"}`}>
                <Link
                  href={listHref}
                  className="inline-flex min-h-10 min-w-0 items-center justify-center gap-1.5 rounded-2xl sm:rounded-full bg-rose-600 px-3 py-1.5 text-center text-xs leading-tight sm:h-10 sm:whitespace-nowrap sm:px-4 sm:text-sm font-bold text-white shadow-sm shadow-rose-200 transition hover:bg-rose-700 dark:shadow-none"
                >
                  <Plus className="h-4 w-4 shrink-0" /> <span>List your property in {name} free</span>
                </Link>
                {rateHref && (
                  <Link
                    href={rateHref}
                    className="inline-flex min-h-10 min-w-0 items-center justify-center gap-1.5 rounded-2xl sm:rounded-full bg-amber-500 px-3 py-1.5 text-center text-xs leading-tight sm:h-10 sm:whitespace-nowrap sm:px-4 sm:text-sm font-bold text-white shadow-sm shadow-amber-200 transition hover:bg-amber-600 dark:shadow-none"
                  >
                    <Star className="h-4 w-4 shrink-0 fill-white text-white" />
                    <span>Rate {name} · +{REVIEW_CREDITS} credits</span>
                  </Link>
                )}
              </div>
            </div>

            {score && (
              <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white/90 p-3 sm:p-4 shadow-sm backdrop-blur dark:border-slate-800 dark:bg-slate-900/90 sm:min-w-[300px]">
                <ScoreRing score={score.score} verdict={score.verdict} />
                <div>
                  <p className="text-sm font-bold text-slate-900 dark:text-white">Connectivity score</p>
                  <p className="mt-0.5 text-xs text-slate-500">{score.within2} places within 2 km</p>
                  <p className="text-xs text-slate-500">{items.length} places mapped nearby</p>
                </div>
              </div>
            )}
          </div>

          {items.length > 0 && (
            <div className="mt-4 sm:mt-6">
              <HighlightTiles items={items} />
            </div>
          )}
        </div>
      </section>

      <div className="mx-auto grid max-w-6xl gap-6 px-4 pt-6 sm:px-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
        <div className="min-w-0">
          <SignupCreditCard className="mb-6" benefit="unlock owner contacts for homes around here" />
          {items.length ? (
            <>
              <h2 className="mb-3 text-lg font-bold text-slate-900 dark:text-white">Explore around {name}</h2>
              <LocalityExplorer items={items} />
              <p className="mt-3 text-[10px] text-slate-400">
                Approximate straight-line distances from the locality centre; travel times are estimates. Map data ©
                OpenStreetMap contributors, Overture Maps.
              </p>
            </>
          ) : (
            <p className="rounded-2xl bg-white p-4 text-sm text-slate-600 dark:bg-slate-900">
              We don&apos;t have landmark data for {name} yet.
            </p>
          )}
          <LocalityFaq name={name} faqs={faqs} />
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24">
          {homeLinks.length > 0 && (
            <div className="rounded-2xl bg-slate-900 p-5 text-white shadow-lg dark:bg-slate-800">
              <p className="text-xs font-semibold uppercase tracking-wider text-rose-400">Like it here?</p>
              <h2 className="mt-1 text-xl font-bold leading-snug">Find a home in {name}</h2>
              <p className="mt-1 text-sm text-slate-300">Direct owners &amp; verified brokers · brokerage shown upfront</p>
              <div className="mt-4 space-y-2">
                {homeLinks.map(({ href, label, icon: Icon }) => (
                  <Link
                    key={href}
                    href={href}
                    className="group flex items-center justify-between rounded-xl bg-white/10 px-4 py-3 text-sm font-semibold transition hover:bg-white/20"
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4 text-rose-400" /> {label}
                    </span>
                    <ArrowRight className="h-4 w-4 opacity-60 transition group-hover:translate-x-0.5 group-hover:opacity-100" />
                  </Link>
                ))}
              </div>
            </div>
          )}

          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">Compare another locality</h2>
            <NearbyFinder defaultCity={city} countryCode={countryOfKey(cityKey)} stacked />
          </div>
        </aside>
      </div>
      <FooterLinks />
    </main>
  );
}
