import { cdnImageUrl } from "@/config/cdn";
import { cache } from "react";
import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import FlatmatesDiscoveryPage from "@/app/flatmates/page";
import { buildCanonical, SITE_URL, OG_IMAGE_URL } from "@/constants/seo";
import { fromSearchSlug } from "@/components/search/searchQuery";
import { toInternalApiUrl } from "@/lib/api/internalApi";
import type { FlatmateListing } from "@/types/flatmate.types";
import { splitCountry } from "@/lib/seo/countryPath";
import { flatmateModeFromSegment, flatmateSearchPath } from "@/features/flatmates/paths";
import type { FlatmateListingMode } from "@/types/flatmate.types";

/** /flatmate/rooms/... and /flatmate/room-seekers/... narrow the page to one listing type. */
function splitSegments(raw: string[]) {
  const mode = flatmateModeFromSegment(raw[0]);
  const { country, rest } = splitCountry(mode ? raw.slice(1) : raw);
  return { mode, country, segments: rest };
}

const MODE_COPY: Record<FlatmateListingMode, { title: (l: string) => string; description: (l: string) => string }> = {
  HAVE_ROOM: {
    title: (l) => `Rooms for Rent in Shared Flats in ${l}`,
    description: (l) =>
      `Rooms available in shared flats in ${l}. Compare rent, deposit, furnishing and flatmate preferences, then contact owners directly with zero brokerage.`,
  },
  NEED_ROOM: {
    title: (l) => `Flatmates & Room Seekers in ${l}`,
    description: (l) =>
      `People looking for a room or a flatmate in ${l}. See budget, move-in date and lifestyle, then connect directly to fill your room with zero brokerage.`,
  },
};

export const revalidate = 60;

// Pages are rendered on first visit, then cached (ISR) — without this the route is fully dynamic.
export function generateStaticParams() {
  return [];
}

type Props = { params: Promise<{ segments?: string[] }> };

const CITY_ALIASES: Record<string, string> = { bangalore: "bengaluru", delhi: "new-delhi", gurgaon: "gurugram" };

const normalizeR2Url = (url?: string | null): string => {
  if (!url) return "";
  return cdnImageUrl(url);
};

const getInitialFlatmates = cache(async (city?: string, locality?: string, mode?: FlatmateListingMode | null) => {
  try {
    const apiBase = process.env.NEXT_PUBLIC_API_URL || "https://awasio.com/api";
    let query = "pageSize=12";
    if (city && city !== "India") query += `&city=${encodeURIComponent(city)}`;
    if (locality) query += `&locality=${encodeURIComponent(locality)}`;
    if (mode) query += `&mode=${mode}`;
    const endpoint = toInternalApiUrl(`${apiBase}/v1/flatmates?${query}`);
    const res = await fetch(endpoint, { next: { revalidate: 60 } });
    if (!res.ok) return { items: [] as FlatmateListing[], total: 0 };
    const payload = await res.json();
    const data = payload?.data || payload;
    return {
      items: (Array.isArray(data?.items) ? data.items : []) as FlatmateListing[],
      total: Number(data?.total ?? 0),
    };
  } catch {
    return { items: [] as FlatmateListing[], total: 0 };
  }
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { segments: rawSegments = [] } = await params;
  const { mode, country, segments } = splitSegments(rawSegments);
  const city = segments[0] ? fromSearchSlug(segments[0]) : "India";
  const locality = segments[1] ? fromSearchSlug(segments[1]) : "";
  const location = [locality, city].filter(Boolean).join(", ");
  const pageTitle = mode ? MODE_COPY[mode].title(location) : `Find Rooms & Compatible Flatmates in ${location}`;
  const description = mode
    ? MODE_COPY[mode].description(location)
    : `Browse rooms offered and room seekers in ${location}. Compare budget, move-in date and lifestyle compatibility before connecting.`;
  const canonicalUrl = buildCanonical(flatmateSearchPath(segments[0] ? city : null, locality || null, country, mode));
  const socialImage = OG_IMAGE_URL;

  let hasResults = true;
  if (segments.length > 0) {
    const initialData = await getInitialFlatmates(city !== "India" ? city : undefined, locality || undefined, mode);
    if (initialData.total === 0) hasResults = false;
  }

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

export default async function FlatmateSearchPage({ params }: Props) {
  const { segments: rawSegments = [] } = await params;
  // /flatmate[/cc]/city[/locality]: India has no country segment, other countries their ISO code.
  const { mode, country, segments } = splitSegments(rawSegments);
  if (segments.length > 2) notFound();
  const alias = segments[0] && CITY_ALIASES[segments[0].toLowerCase()];
  if (alias) permanentRedirect(flatmateSearchPath(alias, segments[1] ?? null, country, mode));

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://awasio.com";
  const city = segments[0] ? fromSearchSlug(segments[0]) : "";
  const locality = segments[1] ? fromSearchSlug(segments[1]) : "";

  const initialData = await getInitialFlatmates(city || undefined, locality || undefined, mode);
  // The results decide the real country (an unprefixed Dubai page moves to /flatmate/ae/dubai).
  if (city) {
    const canonical = flatmateSearchPath(city, locality || null, initialData.items[0]?.countryCode ?? country, mode);
    if (canonical !== `/flatmate/${rawSegments.join("/")}`) permanentRedirect(canonical);
  }
  const getCardImage = (item?: FlatmateListing) => {
    if (!item) return null;
    const raw = item.mode === "HAVE_ROOM" ? item.photos?.[0] : item.profile?.profilePhoto || item.photos?.[0];
    return raw ? normalizeR2Url(raw) : null;
  };
  const lcpImage1 = getCardImage(initialData.items[0]);
  const lcpImage2 = getCardImage(initialData.items[1]);

  const breadcrumbElements: Array<{ "@type": string; position: number; name: string; item: string }> = [
    { "@type": "ListItem", position: 1, name: "Home", item: siteUrl },
    { "@type": "ListItem", position: 2, name: "Flatmates", item: buildCanonical("/flatmate") },
  ];
  if (city && segments[0]) {
    breadcrumbElements.push({
      "@type": "ListItem",
      position: 3,
      name: city,
      item: buildCanonical(flatmateSearchPath(city, null, country, mode)),
    });
  }
  if (locality && segments[1]) {
    breadcrumbElements.push({
      "@type": "ListItem",
      position: 4,
      name: locality,
      item: buildCanonical(flatmateSearchPath(city, locality, country, mode)),
    });
  }

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: breadcrumbElements,
  };

  return (
    <>
      {lcpImage1 && (
        <link rel="preload" as="image" href={lcpImage1} fetchPriority="high" />
      )}
      {lcpImage2 && (
        <link rel="preload" as="image" href={lcpImage2} fetchPriority="high" />
      )}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <FlatmatesDiscoveryPage
        key={mode ?? "ALL"}
        initialMode={mode}
        initialCity={city}
        initialLocality={locality}
        initialCountry={country}
        initialItems={initialData.items}
        initialTotal={initialData.total}
      />
    </>
  );
}
