// The page for a feature a country doesn't offer (e.g. /pandit-vastu/ae/dubai): a short notice with what
// is offered there, set to noindex (featureOffMetadata) and left out of the sitemap. Country registry
// `features` decides; config/featurePages says which pages belong to which feature.

import Link from "next/link";
import type { Metadata } from "next";
import { getCountry, type CountryFeature } from "@/config/countries";
import { FEATURE_NAMES, featureOffFor, isPathOn } from "@/config/featurePages";
import { countrySegment, splitCountry } from "@/lib/seo/countryPath";
import { FooterLinks } from "@/app/homePage/components/FooterLinks";

/** What a visitor can do instead, in that country. */
const ALTERNATIVES: { label: string; href: string }[] = [
  { label: "Homes for sale", href: "/buy" },
  { label: "Homes for rent", href: "/rent" },
  { label: "New projects", href: "/new-projects" },
  { label: "Find an agent", href: "/agents" },
  { label: "Interior designers", href: "/interior-designers" },
  { label: "Hotels & stays", href: "/stays" },
  { label: "List your property free", href: "/post-property-free" },
];

export function featureOffMetadata(feature: CountryFeature, countryCode: string): Metadata {
  return {
    title: { absolute: `${FEATURE_NAMES[feature]} isn't available in ${getCountry(countryCode).name} yet | Awasio` },
    robots: { index: false, follow: true },
  };
}

export function FeatureOffPage({ feature, countryCode }: { feature: CountryFeature; countryCode: string }) {
  const country = getCountry(countryCode);
  const cc = countrySegment(country.code);
  const links = ALTERNATIVES.filter((a) => isPathOn(a.href, country.code)).map((a) => ({
    ...a,
    // Search tabs take the country prefix (/buy/ae); the others are country-neutral pages.
    href: cc && (a.href === "/buy" || a.href === "/rent") ? `${a.href}/${cc}` : a.href,
  }));
  return (
    <>
      <main className="mx-auto max-w-2xl px-4 py-16 text-center">
        <p className="text-4xl">{country.flag}</p>
        <h1 className="mt-4 text-2xl font-bold text-slate-900 dark:text-white">
          {FEATURE_NAMES[feature]} isn&apos;t available in {country.name} yet
        </h1>
        <p className="mt-2 text-slate-600 dark:text-slate-400">Here is what you can do on Awasio in {country.name}:</p>
        <ul className="mt-6 flex flex-wrap justify-center gap-2">
          {links.map((l) => (
            <li key={l.href}>
              <Link href={l.href} className="inline-flex rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:border-rose-400 hover:text-rose-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
      </main>
      <FooterLinks />
    </>
  );
}

/**
 * A directory URL with a country prefix (/pandit-vastu/ae/dubai) whose country doesn't offer the feature.
 * Unprefixed URLs are India's; a foreign city there redirects to its prefixed URL first, then lands here.
 */
export function featureOffInUrl(base: string, segments: string[] = []): { feature: CountryFeature; countryCode: string } | null {
  const { country } = splitCountry(segments.map((s) => s.toLowerCase()));
  if (!country) return null;
  const feature = featureOffFor(base, country);
  return feature ? { feature, countryCode: country } : null;
}
