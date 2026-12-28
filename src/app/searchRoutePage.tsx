import { internalHeaders } from "@/components/nearby/guideData";
import { HeaderNav } from "@/app/homePage/components/HeaderNav";
import { FeatureOffPage, featureOffInUrl, featureOffMetadata } from "@/components/country/FeatureOffPage";
import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { SearchPageClient } from "@/app/propertySearch/SearchPageClient";
import {
  SEARCH_INTENT_SLUGS,
  fromSearchSlug,
  intentFromSearchSlug,
  verticalFromSlug,
  type IntentKey,
  type SearchVertical,
} from "@/components/search/searchQuery";
import { buildCanonical, OG_IMAGE_URL } from "@/constants/seo";
import { countrySegment, splitCountry } from "@/lib/seo/countryPath";
import { toInternalApiUrl } from "@/lib/api/internalApi";
import type { PropertySearchItem } from "@/types/propertySearch.types";
import type { FlatmateListing } from "@/types/flatmate.types";
import { toResultCardProps } from "@/app/propertySearch/components/propertyCardAdapter";
import { sizedImageUrl } from "@/app/homePage/lib/homeImage";
import { searchRedirect } from "@/app/propertySearch/searchRedirect";

export type IntentSearchRouteProps = {
  params: Promise<{ intent: string; segments?: string[] }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

const rawApiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000/api";
const API_BASE = rawApiUrl.replace(/\/api$/, "");
const searchSsrCache = new Map<string, { items: (PropertySearchItem | FlatmateListing)[]; total: number; timestamp: number }>();

type RouteLocation = { state?: string; city?: string; localities: string[] };

function parseLocation(segments: string[] = []): RouteLocation | null {
  if (segments[0] === "state") {
    if (segments.length !== 2 || !segments[1]) return null;
    return { state: fromSearchSlug(segments[1]), localities: [] };
  }
  if (segments.length > 3) return null;
  const [citySegment, ...localitySegments] = segments;
  return {
    city: citySegment ? fromSearchSlug(citySegment) : undefined,
    localities: localitySegments.map(fromSearchSlug).filter(Boolean).slice(0, 2),
  };
}

/** Search-intent wording for titles/H1 (what buyers actually type), kept short for the SERP. */
const SEO_TITLE_LABEL: Partial<Record<IntentKey, string>> = {
  BUY: "Flats, Houses & Builder Floors for Sale",
  RENT: "Flats & Houses for Rent",
};

function intentCopy(intent: IntentKey) {
  switch (intent) {
    case "RENT": return { listingType: "RENT", label: "Properties for Rent" } as const;
    case "PG": return { listingType: "PG", label: "PG & Co-Living Spaces" } as const;
    case "FLATMATE": return { listingType: "PG", label: "Flatmates & Shared Homes" } as const;
    case "COMMERCIAL": return { listingType: undefined, label: "Commercial Properties" } as const;
    case "PLOT": return { listingType: "SELL", label: "Plots & Land" } as const;
    default: return { listingType: "SELL", label: "Properties for Sale" } as const;
  }
}

/** /buy[/cc]/city[/locality…]: the path without the intent, with the country prefix outside India. */
const locationPath = (segments: string[], country: string | null) =>
  [countrySegment(country), ...segments].filter(Boolean).join("/");

/** "/rent" is an intent; "/coworking-space" is a vertical (a preset slice of an intent). */
function resolveRoute(slug: string): { intent?: IntentKey; vertical?: SearchVertical; base: string } {
  const vertical = verticalFromSlug(slug);
  if (vertical) return { intent: vertical.intent, vertical, base: vertical.slug };
  const intent = intentFromSearchSlug(slug);
  return { intent, base: intent ? SEARCH_INTENT_SLUGS[intent] : slug };
}

// Server-side cache clock, kept out of the component body (render must stay pure for the linter).
const SSR_CACHE_MS = 60_000;
const nowMs = () => Date.now();
const isFresh = (timestamp: number) => nowMs() - timestamp < SSR_CACHE_MS;

/** The API filters for one search page (count in metadata, first results in the page). */
function applyApiFilters(url: URL, intent: IntentKey, vertical: SearchVertical | undefined, location: RouteLocation, country: string | null) {
  const copy = intentCopy(intent);
  // No city or locality: stay inside the URL's country (no prefix = India), as the browser search does.
  // A named city decides its own country, so the redirect below still works.
  if (!location.city && location.localities.length === 0) url.searchParams.set("countryCode", (country ?? "IN").toUpperCase());
  if (intent === "FLATMATE") {
    if (location.city) url.searchParams.set("city", location.city);
    if (location.localities[0]) url.searchParams.set("locality", location.localities[0]);
    return;
  }
  if (intent === "COMMERCIAL") {
    url.searchParams.set("resCom", "COMMERCIAL");
  } else if (copy.listingType) {
    url.searchParams.set("listingType", copy.listingType);
    // Buy / Rent tabs are residential only; commercial has its own tab.
    if (intent === "BUY" || intent === "RENT") url.searchParams.set("resCom", "RESIDENTIAL");
  }
  if (vertical) {
    url.searchParams.set("listingType", vertical.transaction);
    url.searchParams.set("propertySubCategorySlug", vertical.subType);
  }
  if (location.city) url.searchParams.set("cityName", location.city);
  if (location.state) url.searchParams.set("q", location.state);
  for (const locality of location.localities) url.searchParams.append("locality", locality);
}

export async function metadataForIntentSearch({ params }: IntentSearchRouteProps): Promise<Metadata> {
  const { intent: intentSlug, segments: rawSegments = [] } = await params;
  const off = featureOffInUrl(`/${intentSlug}`, rawSegments);
  if (off) return featureOffMetadata(off.feature, off.countryCode);
  const { country, rest: segments } = splitCountry(rawSegments);
  const { intent, vertical, base } = resolveRoute(intentSlug);
  const location = parseLocation(segments);
  if (!intent || !location) return {};

  const copy = intentCopy(intent);
  const locationLabel = location.state ? location.state : [...location.localities, location.city].filter(Boolean).join(", ") || "India";
  let countLabel = "";
  let hasResults = true;
  try {
    const isFlatmate = intent === "FLATMATE";
    const endpoint = toInternalApiUrl(isFlatmate ? `${API_BASE}/api/v1/flatmates` : `${API_BASE}/api/v1/propertyListing/search`);
    const url = new URL(endpoint);
    url.searchParams.set("pageSize", "1");
    applyApiFilters(url, intent, vertical, location, country);
    // Count only (pageSize=1): the internal key keeps the real total for no-city / state pages.
    const response = await fetch(url, { headers: internalHeaders(), next: { revalidate: 3600 } });
    if (response.ok) {
      const payload = await response.json();
      const total = Number(payload?.data?.total ?? payload?.total ?? 0);
      if (total > 0) {
        countLabel = `${total} `;
      } else if (segments.length > 0) {
        hasResults = false;
      }
    }
  } catch {
    // Static metadata remains useful when the count service is unavailable.
  }

  const verticalLabel = vertical ? (countLabel.trim() === "1" ? vertical.singular : vertical.label) : undefined;
  const pageTitle = `${countLabel}${verticalLabel ?? SEO_TITLE_LABEL[intent] ?? copy.label} in ${locationLabel}`;
  const description = vertical
    ? vertical.description(locationLabel, countLabel)
    : intent === "FLATMATE"
      ? `Find rooms, flatmates and shared homes in ${locationLabel}. Compare rent, move-in dates and preferences, and contact people directly on Awasio.`
      : `${countLabel ? `Browse ${countLabel}` : "Browse "}${copy.label.toLowerCase()} in ${locationLabel}. Compare prices, photos, area and amenities, and contact owners, agents and builders directly on Awasio.`;
  const canonicalPath = `/${base}${segments.length ? `/${locationPath(segments, country)}` : ""}`;
  const canonicalUrl = buildCanonical(canonicalPath);
  const socialImage = OG_IMAGE_URL;

  return {
    title: pageTitle,
    description,
    alternates: { canonical: canonicalUrl },
    robots: {
      index: hasResults,
      follow: true,
      googleBot: {
        index: hasResults,
        follow: true,
        "max-video-preview": -1,
        "max-image-preview": "large",
        "max-snippet": -1,
      },
    },
    openGraph: {
      title: `${pageTitle} | Awasio`,
      description,
      url: canonicalUrl,
      type: "website",
      siteName: "Awasio",
      images: [{ url: socialImage, width: 1200, height: 630, alt: pageTitle }],
    },
    twitter: {
      card: "summary_large_image",
      title: `${pageTitle} | Awasio`,
      description,
      images: [socialImage],
    },
  };
}

export async function IntentSearchRoute({ params }: IntentSearchRouteProps) {
  const { intent: intentSlug, segments: rawSegments = [] } = await params;
  const off = featureOffInUrl(`/${intentSlug}`, rawSegments);
  if (off) return <><HeaderNav /><FeatureOffPage feature={off.feature} countryCode={off.countryCode} /></>;
  // India has no country segment; other countries use their ISO code (/buy/ae/dubai/jvc).
  const { country, rest: segments } = splitCountry(rawSegments);
  const { intent, vertical, base: canonicalIntent } = resolveRoute(intentSlug);
  const location = parseLocation(segments);
  if (!intent || !location) notFound();

  // Old ?city= links and filtered URLs are normalised by src/proxy.ts (it sees the query string);
  // here only the path is checked, so the page never reads searchParams and stays cacheable.
  const moveTo = searchRedirect(intentSlug, rawSegments, new URLSearchParams());
  if (moveTo) permanentRedirect(moveTo);
  const redirectTo = (segs: string[], cc: string | null) =>
    permanentRedirect(`/${canonicalIntent}${segs.length ? `/${locationPath(segs, cc)}` : ""}`);

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://awasio.com";
  const copy = intentCopy(intent);
  const breadcrumbElements: Array<{ "@type": string; position: number; name: string; item: string }> = [
    { "@type": "ListItem", position: 1, name: "Home", item: siteUrl },
    { "@type": "ListItem", position: 2, name: vertical?.label ?? copy.label, item: buildCanonical(`/${canonicalIntent}`) },
  ];
  if (location.city && segments[0]) {
    breadcrumbElements.push({
      "@type": "ListItem",
      position: 3,
      name: location.city,
      item: buildCanonical(`/${canonicalIntent}/${locationPath([segments[0]], country)}`),
    });
  }
  if (location.localities?.[0] && segments[1]) {
    breadcrumbElements.push({
      "@type": "ListItem",
      position: 4,
      name: location.localities[0],
      item: buildCanonical(`/${canonicalIntent}/${locationPath([segments[0], segments[1]], country)}`),
    });
  }

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: breadcrumbElements,
  };

  let initialItems: (PropertySearchItem | FlatmateListing)[] = [];
  let initialTotal: number | undefined = undefined;
  let lcpImage: string | null = null;

  try {
    const isFlatmate = intent === "FLATMATE";
    const endpoint = toInternalApiUrl(
      isFlatmate ? `${API_BASE}/api/v1/flatmates` : `${API_BASE}/api/v1/propertyListing/search`
    );
    const url = new URL(endpoint);
    url.searchParams.set("pageSize", "12");
    applyApiFilters(url, intent, vertical, location, country);
  const cacheKey = url.toString();
  const cached = searchSsrCache.get(cacheKey);
  if (cached && isFresh(cached.timestamp)) {
    initialItems = cached.items;
    initialTotal = cached.total;
    const first = initialItems[0];
    if (first) {
      lcpImage = isFlatmate
        ? (first as FlatmateListing).photos?.[0] ?? null
        : toResultCardProps(first as PropertySearchItem).images?.[0] ?? null;
    }
  } else {
    try {
      const response = await fetch(url, { next: { revalidate: 60 } });
      if (response.ok) {
        const payload = await response.json();
        initialItems = payload?.data?.items ?? payload?.items ?? [];
        initialTotal = Number(payload?.data?.total ?? payload?.total ?? initialItems.length);
        searchSsrCache.set(cacheKey, { items: initialItems, total: initialTotal, timestamp: nowMs() });
        const first = initialItems[0];
        if (first) {
          if (isFlatmate) {
            lcpImage = (first as FlatmateListing).photos?.[0] ?? null;
          } else {
            lcpImage = toResultCardProps(first as PropertySearchItem).images?.[0] ?? null;
          }
        }
      }
    } catch {
      // Gracefully fallback to client hydration
    }
  }
  } catch {
    // Outer fallback
  }

  // The results decide the real country: an unprefixed Dubai page moves to /buy/ae/dubai, and a
  // prefixed Indian city drops the prefix. Listings saved before countries existed count as India.
  if (location.city && intent !== "FLATMATE" && initialItems.length) {
    const actual = ((initialItems[0] as PropertySearchItem).countryCode || "IN").toUpperCase();
    if (actual !== (country ?? "IN")) redirectTo(segments, actual);
  }

  // Lists the server-rendered results so Google can tie this page to the listings on it.
  const listed =
    intent === "FLATMATE"
      ? []
      : (initialItems as PropertySearchItem[]).filter((p) => p && (p.slug || p.id));
  const itemListJsonLd = listed.length
    ? {
        "@context": "https://schema.org",
        "@type": "ItemList",
        itemListElement: listed.map((p, i) => ({
          "@type": "ListItem",
          position: i + 1,
          url: `${siteUrl}/properties/${p.slug || p.id}`,
          ...(p.title ? { name: p.title } : {}),
        })),
      }
    : null;

  return (
    <>
      {lcpImage && (
        <link
          rel="preload"
          as="image"
          // Same width as the result card, or the browser downloads the photo twice.
          href={sizedImageUrl(lcpImage, 640)}
          fetchPriority="high"
        />
      )}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      {itemListJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListJsonLd).replace(/</g, "\\u003c") }}
        />
      )}
      <SearchPageClient
        routeIntent={intent}
        routeVertical={vertical?.slug}
        routeCity={location.city}
        routeLocalities={location.localities}
        routeState={location.state}
        routeCountry={country}
        initialItems={initialItems}
        initialTotal={initialTotal}
      />
    </>
  );
}
