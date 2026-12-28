import Link from "next/link";
import type { ProjectListing } from "@/types/project.types";
import { formatMoneyShort } from "@/lib/money";
import { projectKind } from "@/lib/projects/plots";
import { formatPossession } from "@/lib/projects/possession";
import { SITE_URL } from "@/constants/seo";
import { homeType, postalText, projectHasRera } from "../lib/projectWords";
import { PROJECT_STATUS_LABEL, PROJECT_STATUS_SLUGS, projectSearchPath, projectStatusPath, type ProjectStatusValue } from "../lib/projectUrls";

type Faq = { q: string; a: string };

const ld = (data: unknown) => (
  <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />
);

const faqLd = (faqs: Faq[]) => ({
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
});

const list = (items: string[]) => (items.length <= 1 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`);
const money = (v: number | undefined, cc?: string | null) => (v && v > 0 ? formatMoneyShort(v, cc || "IN") : "");
const STATUS_TEXT: Record<string, string> = { NEW_LAUNCH: "a new launch", UNDER_CONSTRUCTION: "under construction", READY_TO_MOVE: "ready to move" };

function FaqList({ title, faqs }: { title: string; faqs: Faq[] }) {
  return (
    <div>
      <h2 className="text-lg font-black tracking-tight text-slate-950 sm:text-xl dark:text-white">{title}</h2>
      <div className="mt-3 divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
        {faqs.map((f, i) => (
          <details key={f.q} className="group" open={i === 0}>
            <summary className="flex cursor-pointer list-none items-start justify-between gap-3 px-4 py-3 text-sm font-semibold text-slate-900 group-open:text-rose-700 dark:text-white dark:group-open:text-rose-400 [&::-webkit-details-marker]:hidden">
              <h3 className="font-semibold">{f.q}</h3>
              <span aria-hidden className="mt-0.5 text-slate-400 transition group-open:rotate-45">+</span>
            </summary>
            <p className="-mt-1 px-4 pb-4 text-sm leading-relaxed text-slate-600 dark:text-slate-400">{f.a}</p>
          </details>
        ))}
      </div>
    </div>
  );
}

/** Project detail page: an "About" paragraph and FAQ built only from the project's own data, plus FAQ and breadcrumb JSON-LD. */
export function ProjectDetailSeo({ project, cityName, canonicalPath }: { project: ProjectListing; cityName: string; canonicalPath: string }) {
  const name = project.name;
  const cc = project.countryCode;
  const rera = projectHasRera(cc);
  const locality = project.locality && project.locality.toLowerCase() !== cityName.toLowerCase() ? project.locality : "";
  const place = [locality, cityName].filter(Boolean).join(", ");
  const dev = project.developerName?.trim();
  const bhks = [...new Set((project.configurations || []).map((c) => c.bhkType).filter(Boolean).map((b) => homeType(b, cc)))];
  const low = money(project.priceMin, cc);
  const high = money(project.priceMax, cc);
  const priceText = low ? (high && high !== low ? `${low} to ${high}` : `from ${low}`) : "";
  const possession = formatPossession(project.possessionDate);
  const kind = projectKind(project.configurations);
  const plots = kind === "PLOTS";
  const status = plots && project.status === "UNDER_CONSTRUCTION" ? "under development" : plots && project.status === "READY_TO_MOVE" ? "ready for possession" : STATUS_TEXT[project.status] ?? "";
  const ready = plots ? "ready for possession" : "ready to move";
  // "3 BHK homes", "Residential Plot options", "Villa and Residential Plot options"
  const offers = `${list(bhks)} ${kind === "HOMES" ? "homes" : "options"}`;
  const amenities = (project.amenities || []).filter(Boolean);

  const about = [
    `${name} is a ${plots ? "plotted" : "residential"} project${dev ? ` by ${dev}` : ""}${place ? ` in ${place}` : ""}${status ? `, currently ${status}` : ""}.`,
    bhks.length ? `It offers ${offers}${priceText ? ` priced ${priceText}` : ""}.` : priceText ? `Prices are ${priceText}.` : "",
    project.totalUnits || project.totalTowers || project.totalLandArea
      ? `The project has ${list([project.totalUnits ? `${project.totalUnits} ${plots ? "plots" : "units"}` : "", project.totalTowers ? `${project.totalTowers} towers` : "", project.totalLandArea ? `${project.totalLandArea} of land` : ""].filter(Boolean))}.`
      : "",
    possession ? `Possession is expected ${/ready/i.test(possession) ? `now (${ready})` : `by ${possession}`}.` : "",
    project.reraId ? (rera ? `It is RERA registered under ${project.reraId}.` : `It is listed with the registration number ${project.reraId}.`) : "",
    amenities.length ? `Amenities include ${list(amenities.slice(0, 5))}${amenities.length > 5 ? ` and ${amenities.length - 5} more` : ""}.` : "",
  ].filter(Boolean).join(" ");

  const faqs: Faq[] = [
    priceText && { q: `What is the price of ${name}?`, a: `${plots ? "Plots" : kind === "BOTH" ? "Homes and plots" : "Homes"} at ${name} are priced ${priceText}${bhks.length ? ` for ${kind === "HOMES" ? `${list(bhks)} units` : offers}` : ""}. Prices can change; confirm the latest price with the builder.` },
    bhks.length && { q: plots ? `Which plots are available in ${name}?` : `Which configurations are available in ${name}?`, a: `${name} offers ${offers}. See the ${plots ? "plot sizes above for the area and price" : `floor plans above for ${rera ? "carpet" : "indoor"} areas and prices`} of each type.` },
    dev && { q: `Who is the developer of ${name}?`, a: `${name} is developed by ${dev}.` },
    place && { q: `Where is ${name} located?`, a: `${name} is in ${place}${project.siteAddress ? ` (${project.siteAddress})` : ""}${postalText(project.pincode, cc)}.` },
    possession && { q: `When is possession of ${name}?`, a: /ready/i.test(possession) ? `${name} is ${ready}.` : `Possession of ${name} is expected by ${possession}. Check the date in ${rera ? "the RERA registration and your agreement" : "your sale agreement"}.` },
    !rera && { q: `Is ${name} registered with the authorities?`, a: `${project.reraId ? `${name} is listed with the registration number ${project.reraId}. Awasio has not checked it.` : `No registration number is listed for ${name} on Awasio yet.`} Ask the developer for the project's registration or permit and check it with the local property authority before booking.` },
    rera && { q: `Is ${name} RERA registered?`, a: project.reraId ? `Yes. The RERA registration number of ${name} is ${project.reraId}.` : `No RERA number is listed for ${name} on Awasio yet. Ask the builder for it and check it on the state RERA website before booking.` },
  ].filter((f): f is Faq => !!f);

  const crumbs = [
    { name: "Home", item: SITE_URL },
    { name: "New Projects", item: `${SITE_URL}/new-projects` },
    ...(cityName ? [{ name: cityName, item: `${SITE_URL}${projectSearchPath(cityName, [], cc)}` }] : []),
    { name, item: `${SITE_URL}${canonicalPath}` },
  ];

  return (
    <section className="mt-6 grid gap-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8 lg:grid-cols-[1fr_1.2fr] lg:gap-10 dark:border-slate-800 dark:bg-slate-900">
      {ld(faqLd(faqs))}
      {ld({ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: crumbs.map((c, i) => ({ "@type": "ListItem", position: i + 1, ...c })) })}
      <div>
        <h2 className="text-lg font-black tracking-tight text-slate-950 sm:text-xl dark:text-white">About {name}</h2>
        <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400">{about}</p>
        {cityName && (
          <ul className="mt-4 flex flex-wrap gap-2">
            {locality && (
              <li>
                <Link href={projectSearchPath(cityName, [locality], cc)} className="inline-flex rounded-full border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:border-rose-300 hover:text-rose-700 dark:border-slate-700 dark:text-slate-300">
                  New projects in {locality}
                </Link>
              </li>
            )}
            <li>
              <Link href={projectSearchPath(cityName, [], cc)} className="inline-flex rounded-full border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:border-rose-300 hover:text-rose-700 dark:border-slate-700 dark:text-slate-300">
                All new projects in {cityName}
              </Link>
            </li>
          </ul>
        )}
      </div>
      <FaqList title={`${name} FAQs`} faqs={faqs} />
    </section>
  );
}

/** City / locality page (no status): intro from the listed projects, status and locality links, and an FAQ. */
export function ProjectAreaSeo({ city, localities, countryCode, total, projects }: { city: string; localities: string[]; countryCode: string | null; total: number; projects: ProjectListing[] }) {
  const place = [localities[0], city].filter(Boolean).join(", ");
  const builders = [...new Set(projects.map((p) => p.developerName).filter((d): d is string => !!d))].slice(0, 5);
  const areas = localities.length
    ? []
    : [...projects.reduce((m, p) => (p.locality && p.locality.toLowerCase() !== city.toLowerCase() ? m.set(p.locality, (m.get(p.locality) ?? 0) + 1) : m), new Map<string, number>())]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .map(([a]) => a);
  const prices = projects.map((p) => p.priceMin ?? 0).filter((v) => v > 0);
  const from = prices.length ? money(Math.min(...prices), countryCode) : "";
  const statuses = Object.values(PROJECT_STATUS_SLUGS) as ProjectStatusValue[];
  const n = total > 0 ? `${total}` : "No";
  const rera = projectHasRera(countryCode);

  const intro = [
    `${n} new residential projects in ${place} are listed on Awasio, with ${rera ? "RERA details, floor plans" : "floor plans, prices"} and builder information for each.`,
    builders.length ? `Builders here include ${list(builders)}.` : "",
    areas.length ? `Localities with the most projects include ${list(areas.slice(0, 5))}.` : "",
    "Filter by new launch, under construction or ready to move to match your budget and timeline.",
  ].filter(Boolean).join(" ");

  const faqs: Faq[] = [
    { q: `How many new projects are there in ${place}?`, a: `${n} new residential projects in ${place} are listed on Awasio right now, across new launch, under construction and ready to move stages.` },
    builders.length ? { q: `Which builders have new projects in ${place}?`, a: `Builders with projects in ${place} include ${list(builders)}. Open any project to see the developer's details${rera ? " and RERA registration" : ""}.` } : null,
    from ? { q: `What is the starting price of new projects in ${place}?`, a: `Among the projects shown here, prices start from about ${from}. Each project page lists the price range for every configuration.` } : null,
    rera
      ? { q: `How do I check if a project in ${place} is RERA registered?`, a: `Each project page shows its RERA registration number when the builder has one. Verify it on the state RERA website before you book.` }
      : { q: `What should I check before booking a new project in ${place}?`, a: `Ask the developer for the project's registration or permit and check it with the local property authority. Also check the developer's delivery record, the payment plan and the handover date in the sale agreement.` },
  ].filter((f): f is Faq => !!f);

  return (
    <section className="mx-auto max-w-7xl px-3 pb-12 sm:px-6 lg:px-8">
      {ld(faqLd(faqs))}
      <div className="grid gap-6 rounded-3xl border border-slate-200 bg-white p-5 sm:p-8 lg:grid-cols-[1fr_1.2fr] lg:gap-10 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h2 className="text-lg font-black tracking-tight text-slate-950 sm:text-2xl dark:text-white">New residential projects in {place}</h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400">{intro}</p>
          <h3 className="mt-5 text-sm font-semibold text-slate-800 dark:text-slate-200">Browse by stage</h3>
          <ul className="mt-2 flex flex-wrap gap-2">
            {statuses.map((s) => (
              <li key={s}>
                <Link href={projectStatusPath(city, localities, countryCode, s)} className="inline-flex rounded-full border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:border-rose-300 hover:text-rose-700 dark:border-slate-700 dark:text-slate-300">
                  {PROJECT_STATUS_LABEL[s]} in {localities[0] ?? city}
                </Link>
              </li>
            ))}
          </ul>
          {areas.length > 0 && (
            <>
              <h3 className="mt-5 text-sm font-semibold text-slate-800 dark:text-slate-200">Popular localities in {city}</h3>
              <ul className="mt-2 flex flex-wrap gap-2">
                {areas.map((a) => (
                  <li key={a}>
                    <Link href={projectSearchPath(city, [a], countryCode)} className="inline-flex rounded-full border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:border-rose-300 hover:text-rose-700 dark:border-slate-700 dark:text-slate-300">
                      New projects in {a}
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
        <FaqList title={`New projects in ${place}: FAQs`} faqs={faqs} />
      </div>
    </section>
  );
}
