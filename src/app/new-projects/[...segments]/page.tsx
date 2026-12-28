import { projectKind } from "@/lib/projects/plots";
import { FeatureOffPage, featureOffInUrl, featureOffMetadata } from "@/components/country/FeatureOffPage";
import { formatPossession } from "@/lib/projects/possession";
import { fitProjectDescription, fitProjectTitle } from "@/lib/seo/fitMeta";
import { cdnImageUrl } from "@/config/cdn";
import { sizedImageUrl } from "@/app/homePage/lib/homeImage";
import { formatMoneyShort } from "@/lib/money";
import { getCountry, isDefaultCountry } from "@/config/countries";
import React, { cache } from "react";
import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { API_ENDPOINTS } from "@/constants/api-endpoints";
import { toInternalApiUrl } from "@/lib/api/internalApi";
import { buildCanonical, SITE_URL, OG_IMAGE_URL } from "@/constants/seo";
import { fromSearchSlug } from "@/components/search/searchQuery";
import { HeaderNav } from "@/app/homePage/components/HeaderNav";
import { FooterLinks } from "@/app/homePage/components/FooterLinks";
import type { ProjectListing } from "@/types/project.types";
import { ProjectDetailInteractive } from "../components/ProjectDetailInteractive";
import { getInitialProjects } from "../lib/initialProjects";
import { hasPostalCode, projectHasRera } from "../lib/projectWords";
import { PROJECT_STATUS_LABEL, projectDetailPath, projectSearchPath, projectStatusPath, splitCountry, statusFromSlug, type ProjectStatusValue } from "../lib/projectUrls";
import { NewProjectsClient } from "../components/NewProjectsClient";
import { ProjectStatusSeo } from "../components/ProjectStatusSeo";
import { ProjectAreaSeo, ProjectDetailSeo } from "../components/ProjectSeoBlocks";
import { BackButton } from "@/components/common/BackButton";
import { PageBreadcrumbs } from "@/components/common/PageBreadcrumbs";

export const revalidate = 60;

// Render each page on first request, then serve it from the ISR cache and refresh it in the
// background every `revalidate` seconds. Without this, Next renders the route on every request
// (no-store), so crawler cache misses cost ~1-1.7s each.
export async function generateStaticParams() {
  return [];
}

const normalizeR2Url = (url?: string | null): string => {
  if (!url) return "";
  return cdnImageUrl(url);
};

type Props = {
  params: Promise<{ segments: string[] }>;
};

const CITY_ALIASES: Record<string, string> = {
  bangalore: "bengaluru",
  delhi: "new-delhi",
  gurgaon: "gurugram",
  bombay: "mumbai",
  calcutta: "kolkata",
  madras: "chennai",
};

const getProject = cache(async (slug: string): Promise<ProjectListing | null> => {
  try {
    const rawEndpoint = API_ENDPOINTS.projects.detail(encodeURIComponent(slug));
    const endpoint = toInternalApiUrl(rawEndpoint);
    const response = await fetch(endpoint, {
      next: { revalidate: 300 },
      headers: { Accept: "application/json" },
    });
    if (response.status === 404) return null;
    // Throw on real failures so a backend blip is not cached as a 404 (see generateStaticParams).
    if (!response.ok) throw new Error(`project API responded ${response.status}`);
    const payload = (await response.json()) as { success?: boolean; data?: any };
    const raw = payload?.data;
    if (!raw) return null;
    const cityName = raw.cityName || (typeof raw.city === "object" && raw.city ? raw.city.name : raw.city) || "";
    return {
      ...raw,
      city: cityName,
      cityName,
      configurations: Array.isArray(raw.configurations) ? raw.configurations : [],
      amenities: Array.isArray(raw.amenities) ? raw.amenities : [],
      highlights: Array.isArray(raw.highlights) ? raw.highlights : [],
      images: Array.isArray(raw.images) ? raw.images : [],
      salesPhone: raw.salesPhone || "",
      salesEmail: raw.salesEmail || "",
      possessionDate: formatPossession(raw.possessionDate) || "Ready to Move",
      priceMin: Number(raw.priceMin) || 0,
      priceMax: Number(raw.priceMax) || 0,
    };
  } catch (error) {
    console.error(`[getProject] Failed to fetch project ${slug}:`, error);
    throw error;
  }
});

function formatPrice(value?: number, countryCode?: string | null) {
  if (!value) return "Price on request";
  return formatMoneyShort(value, countryCode || "IN");
}

/**
 * Project slugs are always "<name>-<city>" (backend generateUniqueSlug), so a segment without a hyphen is a
 * city like "ranchi", never a project: skip the project lookup that would only 404 and slow the city page.
 */
const couldBeProjectSlug = (segment: string) => segment.includes("-");

function parseLocation(segments: string[]) {
  if (segments.length === 0 || segments.length > 3) return null;
  const rawCity = segments[0].toLowerCase();
  const normalizedCitySlug = CITY_ALIASES[rawCity] || rawCity;
  const city = fromSearchSlug(normalizedCitySlug);
  const localities = segments.slice(1, 3).map(fromSearchSlug).filter(Boolean);
  return { city, localities, normalizedCitySlug };
}

/**
 * Projects for a city/locality page. Unprefixed URLs are India; if India has none there but another
 * country does (e.g. /new-projects/dubai), `moveTo` is that country's prefixed URL.
 */
async function loadLocation(country: string | null, city: string, localities: string[], status: ProjectStatusValue | null = null) {
  const result = await getInitialProjects(city, localities, country ?? "IN", status);
  if (status || country || !result.ok || result.total > 0) return { ...result, moveTo: null as string | null };
  const anywhere = await getInitialProjects(city, localities);
  const other = anywhere.items.find((p) => p.countryCode && !isDefaultCountry(p.countryCode))?.countryCode;
  return { ...result, moveTo: other ? projectSearchPath(city, localities, other) : null };
}

/** A trailing status slug (/new-projects/patna/ready-to-move) narrows a city or locality page. */
function splitStatus(segments: string[]): { status: ProjectStatusValue | null; rest: string[] } {
  const status = segments.length >= 2 ? statusFromSlug(segments[segments.length - 1]) : null;
  return status ? { status, rest: segments.slice(0, -1) } : { status: null, rest: segments };
}

/** Thin status pages stay out of the index until they have a handful of projects. */
const MIN_INDEXABLE_STATUS = 5;

function statusCopy(status: ProjectStatusValue, label: string, count: number, country: string | null) {
  const rera = projectHasRera(country);
  const n = count > 0 ? `${count} ` : "";
  const short = label.split(", ").pop() ?? label;
  switch (status) {
    case "NEW_LAUNCH":
      return {
        title: fitProjectTitle([`${n}New Launch & Upcoming Projects in ${label}`, `${n}New Launch Projects in ${label}`, `${n}New Launch Projects in ${short}`]),
        description: fitProjectDescription([`Explore ${n}new launch and upcoming residential projects in ${label}.`, rera ? "Pre-launch prices, RERA details, floor plans and possession timelines from builders." : "Launch prices, floor plans and handover dates from developers."]),
      };
    case "UNDER_CONSTRUCTION":
      return {
        title: fitProjectTitle([`${n}Under Construction Projects in ${label}`, `${n}Under Construction Projects, ${short}`]),
        description: fitProjectDescription([`Browse ${n}under construction residential projects in ${label}.`, rera ? "Compare RERA IDs, possession dates, price per sqft, floor plans and builder track record." : "Compare handover dates, price per sqft, floor plans and developers."]),
      };
    default:
      return {
        title: fitProjectTitle([`${n}Ready to Move Flats & Projects in ${label}`, `${n}Ready to Move Projects in ${label}`, `${n}Ready to Move Projects, ${short}`]),
        description: fitProjectDescription([`Find ${n}ready to move flats and residential projects in ${label}.`, `Move in now with no construction risk: compare prices, ${rera ? "RERA details, " : ""}amenities and builders.`]),
      };
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { segments: rawSegments = [] } = await params;
  const off = featureOffInUrl("/new-projects", rawSegments);
  if (off) return featureOffMetadata(off.feature, off.countryCode);
  const { country, rest: withStatus } = splitCountry(rawSegments);
  const { status, rest: segments } = splitStatus(withStatus);
  if (!segments.length) return {};

  if (status) {
    const location = parseLocation(segments);
    if (!location) return {};
    const label = [...location.localities, location.city].join(", ");
    const { total: count } = await loadLocation(country, location.city, location.localities, status);
    const { title, description } = statusCopy(status, label, count, country);
    const canonical = buildCanonical(projectStatusPath(location.city, location.localities, country, status));
    return {
      title: { absolute: title },
      description,
      alternates: { canonical },
      robots: { index: count >= MIN_INDEXABLE_STATUS, follow: true },
      openGraph: { title, description, url: canonical, type: "website", images: [{ url: OG_IMAGE_URL, width: 1200, height: 630, alt: "Awasio" }] },
    };
  }

  // Case 1: Single segment could be a project slug OR a city slug
  if (segments.length === 1) {
    const project = couldBeProjectSlug(segments[0]) ? await getProject(segments[0]) : null;
    if (project) {
      const cityName = typeof project.city === "string" ? project.city : (project.cityName || (project.city as any)?.name || "");
      const locality = project.locality && project.locality.toLowerCase() !== cityName.toLowerCase() ? project.locality : "";
      const locLabel = [locality, cityName].filter(Boolean).join(", ") || getCountry(project.countryCode).name;
      const devLabel = project.developerName || "Premier Developer";
      const place = cityName || locLabel;
      const plots = projectKind(project.configurations) === "PLOTS";
      const what = plots ? "Plot Sizes & Price" : "Price & Floor Plans";
      const title = fitProjectTitle([
        `${project.name}, ${locLabel}: ${what}`,
        `${project.name}, ${place}: ${what}`,
        `${project.name}, ${place}: Price & Plans`,
        `${project.name}, ${place}`,
        project.name,
      ]);
      const price = Number(project.priceMin) > 0 ? formatPrice(project.priceMin, project.countryCode) : "";
      const description = fitProjectDescription([
        `${project.name} by ${devLabel} in ${locLabel}.`,
        price && !/request/i.test(price) ? `Prices from ${price}.` : null,
        plots ? "See plot sizes, prices and possession date." : "See configurations, floor plans and possession date.",
        project.reraId ? `${projectHasRera(project.countryCode) ? "RERA" : "Registration no."}: ${project.reraId}.` : null,
      ]);
      const canonical = buildCanonical(projectDetailPath(project));

      return {
        title: { absolute: title },
        description,
        alternates: { canonical },
        openGraph: {
          title,
          description,
          url: canonical,
          type: "website",
          images: project.images?.length
            ? project.images.slice(0, 4).map((img) => ({ url: normalizeR2Url(img), alt: project.name }))
            : [{ url: OG_IMAGE_URL, width: 1200, height: 630, alt: project.name }],
        },
      };
    }

    // It's a city landing page or project category (e.g. /new-projects/bengaluru)
    const location = parseLocation(segments);
    const cityName = location?.city || fromSearchSlug(segments[0]);
    const { total: count } = location ? await loadLocation(country, location.city, []) : { total: 0 };
    const countLabel = count > 0 ? `${count} ` : "";
    const title = fitProjectTitle([`${countLabel}New Residential Projects in ${cityName}`, `${countLabel}New Projects in ${cityName}`]);
    const description = fitProjectDescription([
      `Explore ${countLabel || (projectHasRera(country) ? "verified " : "")}new residential projects in ${cityName}.`,
      projectHasRera(country) ? "Apartments, villas and townships with RERA details, floor plans and developer pricing." : "Apartments, villas and communities with floor plans and developer pricing.",
      "Compare builders and possession dates.",
    ]);
    const canonical = buildCanonical(projectSearchPath(cityName, [], country));

    return {
      title: { absolute: title },
      description,
      alternates: { canonical },
      // Thin pages (no projects yet) stay out of the index until they have listings.
      robots: {
        index: count > 0,
        follow: true,
      },
      openGraph: { title, description, url: canonical, type: "website", images: [{ url: OG_IMAGE_URL, width: 1200, height: 630, alt: "Awasio" }] },
    };
  }

  // Case 2: Locality landing page (e.g. /new-projects/bengaluru/whitefield)
  const location = parseLocation(segments);
  if (!location) return {};
  const label = [...location.localities, location.city].join(", ");
  const { total: count } = await loadLocation(country, location.city, location.localities);
  const countLabel = count > 0 ? `${count} ` : "";
  const title = fitProjectTitle([
    `${countLabel}New Projects in ${label}: Price & Floor Plans`,
    `${countLabel}New Projects in ${label}`,
    `${countLabel}New Projects in ${location.localities[location.localities.length - 1] ?? location.city}`,
  ]);
  const description = fitProjectDescription([
    `Browse ${countLabel || (projectHasRera(country) ? "verified " : "")}new residential projects in ${label}.`,
    projectHasRera(country) ? "Compare RERA IDs, amenities, price per sqft and developer reputation." : "Compare amenities, price per sqft and developers.",
  ]);
  const canonical = buildCanonical(projectSearchPath(location.city, location.localities, country));

  return {
    title: { absolute: title },
    description,
    alternates: { canonical },
    robots: {
      index: count > 0,
      follow: true,
    },
    openGraph: { title, description, url: canonical, type: "website", images: [{ url: OG_IMAGE_URL, width: 1200, height: 630, alt: "Awasio" }] },
  };
}

export default async function NewProjectsDynamicPage({ params }: Props) {
  const { segments: rawSegments = [] } = await params;
  const off = featureOffInUrl("/new-projects", rawSegments);
  if (off) return <><HeaderNav /><FeatureOffPage feature={off.feature} countryCode={off.countryCode} /></>;
  const { country, rest: withStatus } = splitCountry(rawSegments);
  const { status, rest: segments } = splitStatus(withStatus);
  if (!segments.length || segments.length > 3) {
    notFound();
  }

  // If 1 segment: Check if it's an existing project first
  if (segments.length === 1 && !status) {
    const project = couldBeProjectSlug(segments[0]) ? await getProject(segments[0]) : null;
    if (project) {
      // One URL per project: India unprefixed, other countries under their code.
      const canonicalPath = projectDetailPath(project);
      if (canonicalPath !== `/new-projects/${rawSegments.join("/")}`) permanentRedirect(canonicalPath);
      const cityName = typeof project.city === "string" ? project.city : (project.cityName || (project.city as any)?.name || "");
      // Must match the hero <img> src in ProjectDetailInteractive (same resized rendition).
      const lcpImage = project.images?.[0] ? sizedImageUrl(normalizeR2Url(project.images[0]), 1080) : null;
      const jsonLd = {
        "@context": "https://schema.org",
        "@type": "RealEstateListing",
        name: project.name,
        description: `Residential project by ${project.developerName} in ${project.locality}, ${cityName}.${project.reraId ? ` ${projectHasRera(project.countryCode) ? "RERA ID" : "Registration no."}: ${project.reraId}` : ""}`,
        url: `${SITE_URL}${canonicalPath}`,
        image: (project.images || []).slice(0, 4).map((img) => normalizeR2Url(img)),
        address: {
          "@type": "PostalAddress",
          ...(project.locality ? { streetAddress: project.locality } : {}),
          ...(cityName ? { addressLocality: cityName } : {}),
          ...(project.stateName ? { addressRegion: project.stateName } : {}),
          ...(hasPostalCode(project.pincode) ? { postalCode: project.pincode } : {}),
          addressCountry: (project.countryCode || "IN").toUpperCase(),
        },
        offers: {
          "@type": "AggregateOffer",
          priceCurrency: getCountry(project.countryCode).currency,
          lowPrice: project.priceMin,
          highPrice: project.priceMax,
        },
        geo:
          project.latitude && project.longitude
            ? {
                "@type": "GeoCoordinates",
                latitude: project.latitude,
                longitude: project.longitude,
              }
            : undefined,
      };

      return (
        <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 flex flex-col transition-colors duration-150">
          {lcpImage && (
            <link
              rel="preload"
              as="image"
              href={lcpImage}
              fetchPriority="high"
            />
          )}
          <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
          <HeaderNav />

          <main className="flex-1 pb-20">
            <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
              {/* Breadcrumb Bar */}
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <BackButton fallbackHref="/new-projects" label="Back to all projects" variant="pill" size="sm" />
                <PageBreadcrumbs
                  items={[
                    { label: "New Projects", href: "/new-projects" },
                    ...(cityName ? [{ label: cityName, href: projectSearchPath(cityName, [], project.countryCode) }] : []),
                    { label: project.name },
                  ]}
                  renderJsonLd={false}
                />
              </div>

              {/* Interactive Project Client View */}
              <ProjectDetailInteractive project={project} />
              <ProjectDetailSeo project={project} cityName={cityName} canonicalPath={canonicalPath} />
            </div>
          </main>

          <FooterLinks />
        </div>
      );
    }
  }

  // Otherwise, it is a city or locality landing page (or general project directory fallback)
  const location = parseLocation(segments);
  const city = location?.city || fromSearchSlug(segments[0]);
  const localities = location?.localities || [];

  // Redirect alias or non-canonical casing/slug if canonical location is recognized
  if (location) {
    const canonicalPath = projectStatusPath(location.city, location.localities, country, status);
    if (canonicalPath !== `/new-projects/${rawSegments.join("/")}`) permanentRedirect(canonicalPath);
  }

  const { items: initialProjects, total: initialTotal, ok, moveTo } = await loadLocation(country, city, localities, status);
  if (moveTo) permanentRedirect(moveTo);
  // If the API failed, throw so a backend blip is never cached as an empty page (the last good page stays).
  // An empty city / area still renders (empty state, noindex), same as every other directory.
  if (!ok) throw new Error("projects API unavailable");
  const firstProject = initialProjects[0];
  // Must match the first card's src in NewProjectsClient (same resized rendition).
  const lcpImage = firstProject?.images?.[0] ? sizedImageUrl(normalizeR2Url(firstProject.images[0]), 640) : null;

  const breadcrumbsJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Home",
        item: SITE_URL,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "New Projects",
        item: `${SITE_URL}/new-projects`,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: city,
        item: `${SITE_URL}${projectSearchPath(city, [], country)}`,
      },
      ...(localities[0]
        ? [
            {
              "@type": "ListItem",
              position: 4,
              name: localities[0],
              item: `${SITE_URL}${projectSearchPath(city, [localities[0]], country)}`,
            },
          ]
        : []),
      ...(status
        ? [
            {
              "@type": "ListItem",
              position: localities[0] ? 5 : 4,
              name: PROJECT_STATUS_LABEL[status],
              item: `${SITE_URL}${projectStatusPath(city, localities, country, status)}`,
            },
          ]
        : []),
    ],
  };

  // The projects on this page, so Google ties the city / status page to them.
  const itemListJsonLd = initialProjects.length
    ? {
        "@context": "https://schema.org",
        "@type": "ItemList",
        itemListElement: initialProjects.map((p, i) => ({
          "@type": "ListItem",
          position: i + 1,
          url: `${SITE_URL}${projectDetailPath(p)}`,
          name: p.name,
        })),
      }
    : null;

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {lcpImage && (
        <link
          rel="preload"
          as="image"
          href={lcpImage}
          fetchPriority="high"
        />
      )}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbsJsonLd) }} />
      {itemListJsonLd && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListJsonLd).replace(/</g, "\\u003c") }} />
      )}
      <HeaderNav />
      <main className="flex-1">
        <NewProjectsClient
          initialCity={city}
          initialLocalities={localities}
          initialCountry={country}
          initialProjects={initialProjects}
          initialTotal={initialTotal}
          initialStatus={status}
        />
        {!status && initialTotal > 0 && (
          <ProjectAreaSeo city={city} localities={localities} countryCode={country} total={initialTotal} projects={initialProjects} />
        )}
        {status && (
          <ProjectStatusSeo
            status={status}
            city={city}
            localities={localities}
            countryCode={country}
            total={initialTotal}
            projects={initialProjects}
          />
        )}
      </main>
      <FooterLinks />
    </div>
  );
}
