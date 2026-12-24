// Server-rendered SEO content for "list with Awasio" pages (see constants/listingSeo.ts).
// Plain HTML so Google reads it without running the client-side listing flows.
import type React from "react";
import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, BadgeCheck, ChevronDown, Gift, Images, MapPin, ShieldCheck, Target, Users, Zap } from "lucide-react";
import { ListingCtaLink } from "./ListingCtaLink";
import { buildCanonical, OG_IMAGE_URL } from "@/constants/seo";
import { LISTING_IMAGES } from "@/constants/listingImages";
import { LISTING_SEO, LISTING_SEO_ORDER, listingCities, type ListingSeo, type ListingSeoKey } from "@/constants/listingSeo";
import { listingPlaceName, type ListingCity } from "@/constants/listingCities";
import { PROPERTY_CATEGORY_ORDER } from "@/constants/propertyListingPages";
import { listingAction } from "./ListingCityInsights";
import { fitTitle, TITLE_MAX } from "@/lib/seo/fitMeta";

const cityHeading = (base: string, template: string | undefined, city: string) =>
  template ? template.replace("{city}", city) : `${base} in ${city}`;

/**
 * Google cuts desktop titles past ~60 chars: use the first candidate that fits, with " | Awasio" only if it still
 * fits, so a fuller title beats a branded shorter one (see lib/seo/fitMeta).
 */
const fitListingTitle = (candidates: string[]) => {
  const fits = candidates.find((t) => t.length <= TITLE_MAX);
  return fitTitle(fits ? [fits] : candidates);
};

/** Title candidates for a place, fullest first; every one keeps the place so city pages never share a title. */
const placeTitles = (s: ListingSeo, place: string) => {
  const full = cityHeading(s.title, s.cityTitle, place);
  const bare = s.cityTitleBare
    ? s.cityTitleBare.replace("{city}", place)
    : s.cityTitle
      ? full.split(":")[0].trim()
      : `${s.title.split(":")[0].trim()} in ${place}`;
  return [full, ...(s.cityTitleShort ? [cityHeading(s.title, s.cityTitleShort, place)] : []), bare];
};

/** H1 for long place names: keep the part before ":" once it passes ~80 chars. */
const H1_MAX = 80;
const fitHeading = (h: string) => (h.length > H1_MAX && h.includes(":") ? h.split(":")[0].trim() : h);

/**
 * Meta description within 155 chars. Drops middle sentences first (the first says what, the last carries the
 * no-broker promise), then trailing ones, and only then cuts at a word.
 */
function fitDescription(template: string, place: string, shortPlace?: string, max = 155) {
  const join = (xs: string[]) => xs.join(" ");
  // Whole description with just the locality ("Baner") beats one with a sentence missing.
  if (shortPlace && template.replace("{city}", place).length > max) {
    const whole = template.replace("{city}", shortPlace);
    if (whole.length <= max) return whole;
  }
  // Split the template, not the result: place names have dots of their own ("B. P. T Colony", "St. Mary's").
  const parts = (template.match(/[^.]+\.?/g)?.map((s) => s.trim()).filter(Boolean) ?? [template]).map((s) =>
    s.replace("{city}", place),
  );
  while (join(parts).length > max && parts.length > 2) parts.splice(parts.length - 2, 1);
  while (join(parts).length > max && parts.length > 1) parts.pop();
  const out = join(parts);
  return out.length <= max ? out : `${out.slice(0, max - 1).replace(/\s+\S*$/, "")}…`;
}

/** Metadata for a listing page: main, city (/rent-out-flat/pune) or locality (/rent-out-flat/pune/kharadi). */
export function listingMetadata(
  key: ListingSeoKey,
  cityContext?: ListingCity,
  locality?: { name: string; key: string },
): Metadata {
  const s = LISTING_SEO[key];
  const place = cityContext ? (locality ? `${locality.name}, ${listingPlaceName(cityContext)}` : listingPlaceName(cityContext)) : "";
  const fullTitle = cityContext
    ? // Long "Locality, City" names fall back to the locality alone before anything is cut.
      fitListingTitle([...placeTitles(s, place), ...(locality ? placeTitles(s, locality.name).slice(-1) : [])])
    : fitListingTitle([s.title, s.title.split(":")[0].trim()]);
  const description = cityContext
    ? s.cityDescription
      ? fitDescription(s.cityDescription, place, locality?.name)
      : `${s.description} Available in ${cityContext.city ? `${cityContext.city}, ` : ""}${cityContext.state}, ${cityContext.country}.`
    : s.description;
  const url = buildCanonical(
    cityContext ? `${s.path}/${cityContext.slug}${locality ? `/${locality.key}` : ""}` : s.path,
  );
  return {
    title: { absolute: fullTitle },
    description,
    keywords: cityContext ? [...s.keywords, `${s.navLabel.toLowerCase()} ${place.toLowerCase()}`] : s.keywords,
    alternates: { canonical: url },
    robots: {
      index: true,
      follow: true,
      googleBot: { index: true, follow: true, "max-video-preview": -1, "max-image-preview": "large", "max-snippet": -1 },
    },
    openGraph: {
      title: fullTitle,
      description,
      url,
      type: "website",
      images: [{ url: OG_IMAGE_URL, width: 1200, height: 630, alt: "Awasio" }],
    },
  };
}

/** Below a listing form: H2 + intro, then the full SEO copy (steps, FAQs, guides, cities). */
/** Clear break after the listing form, so the copy below reads as extra info, not more of the form. */
function FormEndDivider() {
  return (
    <div className="flex items-center gap-3 text-center text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
      <span className="h-px flex-1 bg-slate-300 dark:bg-slate-700" />
      Listing form ends above · Helpful info below
      <span className="h-px flex-1 bg-slate-300 dark:bg-slate-700" />
    </div>
  );
}

export function ListingPostSeo({
  seoKey,
  cityContext,
  children,
  extraFaqs,
  parentCity,
  divider = true,
}: {
  seoKey: ListingSeoKey;
  /** "Form ends above" divider first (off when a fold above already shows one). */
  divider?: boolean;
  /** On locality pages pass the city with `city` set to "Locality, City". */
  cityContext?: ListingCity;
  /** City / locality sections (insights, locality links), shown between the intro and the copy. */
  children?: React.ReactNode;
  extraFaqs?: ListingSeo["faqs"];
  parentCity?: { name: string; href: string };
}) {
  const s = LISTING_SEO[seoKey];
  const heading = fitHeading(cityContext ? cityHeading(s.h1, s.cityH1, listingPlaceName(cityContext)) : s.h1);
  return (
    <div className="border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
      <div className="mx-auto w-full max-w-6xl px-4 pt-6 sm:px-6 lg:px-8">
        {divider && <FormEndDivider />}
        <h2 className={`${divider ? "mt-8" : ""} text-2xl font-black tracking-tight text-slate-950 sm:text-3xl dark:text-white`}>{heading}</h2>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-600 dark:text-slate-300">{s.intro}</p>
      </div>
      {children}
      <ListingSeoDetails seoKey={seoKey} divider={false} showCta={false} city={cityContext && listingPlaceName(cityContext)} extraFaqs={extraFaqs} parentCity={parentCity} />
    </div>
  );
}

/** H1 + intro. `cta` adds the button (landing pages whose flow is elsewhere). */
export function ListingSeoHero({
  seoKey,
  cta = false,
  compact = false,
  cityContext,
}: {
  seoKey: ListingSeoKey;
  cta?: boolean;
  compact?: boolean;
  cityContext?: ListingCity;
}) {
  const s = LISTING_SEO[seoKey];
  const heading = fitHeading(cityContext ? cityHeading(s.h1, s.cityH1, listingPlaceName(cityContext)) : s.h1);
  return (
    <div className={compact ? "mb-3 sm:mb-4" : "py-8 sm:py-12"}>
      <h1
        className={
          compact
            ? "text-base font-extrabold leading-snug tracking-tight text-slate-900 sm:text-2xl dark:text-white"
            : "max-w-3xl text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl dark:text-white"
        }
      >
        {heading}
      </h1>
      {/* Intro is for desktop / SEO only: on mobile it pushes the form below the fold. */}
      <p className={compact ? "mt-1 hidden max-w-3xl text-xs text-slate-600 sm:block sm:text-sm dark:text-slate-400" : "mt-3 hidden max-w-2xl text-base text-slate-600 sm:block dark:text-slate-300"}>
        {s.intro}
      </p>
      {cta && (
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <ListingCtaLink
            href={s.ctaHref}
            className="inline-flex h-12 items-center gap-2 rounded-xl bg-rose-600 px-6 text-sm font-bold text-white shadow-sm transition hover:bg-rose-700"
          >
            {s.ctaLabel} <ArrowRight className="h-4 w-4" />
          </ListingCtaLink>
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Free · 1,000 free credits on signup</span>
        </div>
      )}
    </div>
  );
}

function FaqJsonLd({ faqs }: { faqs: ListingSeo["faqs"] }) {
  const data = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}

const BENEFIT_ICONS = [Gift, Target, Images, BadgeCheck, Zap, ShieldCheck];
const BENEFIT_TINTS = [
  "bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-300",
  "bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-300",
  "bg-sky-50 text-sky-600 dark:bg-sky-950/50 dark:text-sky-300",
  "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-300",
];

/** How it works, benefits, who it's for, FAQ (+ FAQPage JSON-LD), city links and the other listing pages. */
export function ListingSeoDetails({
  seoKey,
  showCta = true,
  divider = true,
  extraFaqs = [],
  city,
  parentCity,
}: {
  seoKey: ListingSeoKey;
  showCta?: boolean;
  /** Show the "form ends above" divider first (off when a wrapper already shows it). */
  divider?: boolean;
  /** City name on city pages: puts the city into the section headings. */
  city?: string;
  /**
   * Locality pages: the city page this one belongs to. The long guides and the all-cities links (the same on
   * every page of the city) are left to that page and replaced by one link to it, so the locality page stays
   * mostly about the locality.
   */
  parentCity?: { name: string; href: string };
  /** City-specific FAQs (city pages), shown first and included in the FAQPage JSON-LD. */
  extraFaqs?: ListingSeo["faqs"];
}) {
  const s = LISTING_SEO[seoKey];
  const faqs = [...extraFaqs, ...s.faqs];
  const action = listingAction(seoKey);
  const Action = action.charAt(0).toUpperCase() + action.slice(1);
  const image = LISTING_IMAGES[seoKey];
  const imageAlt = `${image.subject}${city ? ` in ${city}` : ""}: ${action} free on Awasio`;
  const h2 = "text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white";
  const eyebrow = "text-xs font-semibold uppercase tracking-wider text-rose-600 dark:text-rose-400";
  return (
    <section aria-label={`About ${s.navLabel.toLowerCase()}`} className="mx-auto w-full max-w-6xl space-y-16 px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      {divider && <FormEndDivider />}
      <FaqJsonLd faqs={faqs} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "ImageObject",
            contentUrl: image.src,
            width: image.width,
            height: image.height,
            name: imageAlt,
            description: imageAlt,
          }).replace(/</g, "\\u003c"),
        }}
      />

      <div id="how-it-works" className="scroll-mt-24">
        <p className={eyebrow}>Simple {s.steps.length}-step process</p>
        <h2 className={`mt-1 ${h2}`}>{city ? `How to ${action} in ${city}` : (s.stepsHeading ?? "How it works")}</h2>
        <ol className={`relative mt-8 grid gap-4 sm:gap-6 ${s.steps.length === 2 ? "sm:grid-cols-2" : "sm:grid-cols-3"}`}>
          <div className={`pointer-events-none absolute ${s.steps.length === 2 ? "left-1/4 right-1/4" : "left-[16%] right-[16%]"} top-6 hidden border-t-2 border-dashed border-rose-200 sm:block dark:border-rose-900/50`} aria-hidden />
          {s.steps.map((st, i) => (
            <li key={st.title} className="relative rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-2xs transition hover:-translate-y-0.5 hover:shadow-md sm:text-center dark:border-slate-800 dark:bg-slate-900">
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-500 to-rose-600 text-lg font-bold text-white shadow-lg shadow-rose-600/25">
                {i + 1}
              </span>
              <h3 className="mt-3 text-base font-semibold text-slate-900 dark:text-white">{st.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-400">{st.text}</p>
            </li>
          ))}
        </ol>
      </div>

      <div>
        <p className={eyebrow}>Benefits</p>
        <h2 className={`mt-1 ${h2}`}>{city ? `Why ${action} in ${city} on Awasio` : (s.benefitsHeading ?? "Why list on Awasio")}</h2>
        <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-center">
        <figure className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-900">
          <Image
            src={image.src}
            alt={imageAlt}
            width={image.width}
            height={image.height}
            sizes="(min-width: 1024px) 420px, 100vw"
            className="aspect-[2/1] h-auto w-full object-cover"
          />
        </figure>
        <ul className="grid gap-4 sm:grid-cols-2">
          {s.benefits.map((b, i) => {
            const BI = BENEFIT_ICONS[i % BENEFIT_ICONS.length];
            return (
              <li key={b.title} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
                <span className={`inline-flex h-11 w-11 items-center justify-center rounded-xl ${BENEFIT_TINTS[i % BENEFIT_TINTS.length]}`}>
                  <BI className="h-5 w-5" />
                </span>
                <h3 className="mt-3 font-semibold text-slate-900 dark:text-white">{b.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-400">{b.text}</p>
              </li>
            );
          })}
        </ul>
        </div>
        <div className="mt-6 flex gap-3 rounded-2xl border border-slate-200 bg-slate-100/70 p-4 dark:border-slate-800 dark:bg-slate-900/60">
          <Users className="mt-0.5 h-5 w-5 shrink-0 text-slate-500" aria-hidden />
          <p className="text-sm text-slate-700 dark:text-slate-300">
            <strong className="font-semibold text-slate-900 dark:text-white">Who it&apos;s for:</strong> {s.audience}
          </p>
        </div>
      </div>

      {showCta && (
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-rose-600 via-rose-600 to-amber-500 p-6 text-white shadow-xl shadow-rose-600/20 sm:p-10">
          <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10 blur-2xl" aria-hidden />
          <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-2xl font-bold tracking-tight sm:text-3xl">Start getting enquiries today</p>
              <p className="mt-1.5 max-w-xl text-sm text-white/85 sm:text-base">Free to list, takes a few minutes, and you get 1,000 free credits on signup.</p>
            </div>
            <ListingCtaLink
              href={s.ctaHref}
              className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-6 text-sm font-semibold text-rose-700 shadow-sm transition hover:bg-rose-50"
            >
              {s.ctaLabel} <ArrowRight className="h-4 w-4" />
            </ListingCtaLink>
          </div>
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-12">
        <div className="lg:sticky lg:top-24 lg:self-start">
          <p className={eyebrow}>FAQ</p>
          <h2 className={`mt-1 ${h2}`}>{city ? `${Action} in ${city}: FAQs` : "Frequently asked questions"}</h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            Quick answers about listing on Awasio. {faqs.length} questions answered.
          </p>
          <div className="mt-6 hidden rounded-2xl border border-rose-100 bg-rose-50/70 p-5 lg:block dark:border-rose-900/40 dark:bg-rose-950/20">
            <p className="font-semibold text-slate-900 dark:text-white">Still have a question?</p>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Write to us and we&apos;ll help you get listed.</p>
            <Link href="/contact" className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-rose-700 hover:text-rose-800 dark:text-rose-400">
              Contact us <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
        <div className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
          {faqs.map((f) => (
            <details key={f.q} className="group">
              <summary className="flex cursor-pointer list-none items-start justify-between gap-4 px-5 py-4 text-[15px] font-semibold text-slate-900 transition hover:bg-slate-50 group-open:text-rose-700 dark:text-white dark:hover:bg-slate-800/60 dark:group-open:text-rose-400 [&::-webkit-details-marker]:hidden">
                <span>{f.q}</span>
                <ChevronDown className="mt-0.5 h-5 w-5 shrink-0 text-slate-400 transition-transform group-open:rotate-180 group-open:text-rose-600" aria-hidden />
              </summary>
              <p lang={/[\u0900-\u097F]/.test(f.q) ? "hi" : undefined} className="-mt-1 px-5 pb-5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">{f.a}</p>
            </details>
          ))}
        </div>
        <p className="text-sm text-slate-600 lg:hidden dark:text-slate-400">
          Can&apos;t find an answer?{" "}
          <Link href="/contact" className="font-semibold text-rose-700 dark:text-rose-400">Contact us</Link>
        </p>
      </div>

      {parentCity ? (
        <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Tips for writing a listing that gets enquiries, and every locality we cover in {parentCity.name}.
          </p>
          <Link
            href={parentCity.href}
            className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-rose-700 hover:text-rose-800 dark:text-rose-400"
          >
            {Action} in {parentCity.name} <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>
      ) : s.guides?.length ? (
        <div className="space-y-8">
          {s.guides.map((g) => (
            <article key={g.heading} lang={g.lang} className="max-w-4xl">
              <h2 className={h2}>{g.heading}</h2>
              {g.paragraphs.map((p) => (
                <p key={p.slice(0, 40)} className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base dark:text-slate-400">
                  {p}
                </p>
              ))}
            </article>
          ))}
        </div>
      ) : null}

      {!parentCity && (
      <div>
        <h2 className={h2}>{s.cityHeading}</h2>
        <ul className="mt-4 flex flex-wrap gap-2">
          {listingCities(s).map(([name, slug]) => (
            <li key={slug}>
              <Link
                href={s.cityPath(slug)}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-sm font-medium text-slate-700 transition hover:border-rose-300 hover:text-rose-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
              >
                <MapPin className="h-3.5 w-3.5 text-slate-400" aria-hidden /> {name}
              </Link>
            </li>
          ))}
        </ul>
      </div>
      )}

      {(seoKey === "property" || (PROPERTY_CATEGORY_ORDER as ListingSeoKey[]).includes(seoKey)) && (
        <nav aria-label="List by property type">
          <h2 className={h2}>List by property type</h2>
          <ul className="mt-4 flex flex-wrap gap-2">
            {[...(seoKey === "property" ? [] : (["property"] as ListingSeoKey[])), ...PROPERTY_CATEGORY_ORDER]
              .filter((k) => k !== seoKey)
              .map((k) => (
                <li key={k}>
                  <Link
                    href={LISTING_SEO[k].path}
                    className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-sm font-medium text-slate-700 transition hover:border-rose-300 hover:text-rose-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                  >
                    {k === "property" ? "All property types" : LISTING_SEO[k].navLabel}
                  </Link>
                </li>
              ))}
          </ul>
        </nav>
      )}

      <nav aria-label="More ways to list on Awasio">
        <h2 className={h2}>More ways to list on Awasio</h2>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {LISTING_SEO_ORDER.filter((k) => k !== seoKey).map((k) => (
            <li key={k}>
              <Link
                href={LISTING_SEO[k].path}
                className="group flex h-full items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-800 transition hover:border-rose-300 hover:text-rose-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
              >
                {LISTING_SEO[k].navLabel}
                <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-rose-600" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </section>
  );
}
