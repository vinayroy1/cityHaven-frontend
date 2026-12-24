// City section for "list with Awasio" city pages (/rent-out-flat/pune, …): the city's best localities for
// this kind of listing, ranked from our locality landmark data (hospitals, metro, IT parks, schools, …).
// Each page type weighs different landmarks, so every city × type page gets its own localities, place names,
// distances and FAQs. Server-rendered; cached 24h with the locality data.
import Link from "next/link";
import { ArrowRight, MapPin } from "lucide-react";
import { getGuideCityPage } from "@/components/nearby/guideData";
import { fetchNearbyData, type Groups } from "@/components/nearby/NearbyPlaces";
import type { ListingSeoKey } from "@/constants/listingSeo";
import type { ListingCity } from "@/constants/listingCities";
import { DISPLAY_LOCALE } from "@/lib/locale";

type Place = { name: string; type: string; km: number };
type Profile = {
  /** "rent out a flat", used in headings and FAQs. */
  action: string;
  /** Who the landmarks matter to ("tenants", "buyers", "shoppers", …). */
  audience: string;
  /** Landmark type → weight. The nearest of each type counts. */
  weights: Record<string, number>;
};

const TRANSIT = { METRO_STATION: 3, RAILWAY_STATION: 2, BUS_TERMINAL: 1 };
const PROFILES: Partial<Record<ListingSeoKey, Profile>> = {
  rentFlat: { action: "rent out a flat", audience: "tenants", weights: { ...TRANSIT, IT_PARK: 3, HOSPITAL: 2, SCHOOL_COLLEGE: 2, SUPERMARKET: 1, SHOPPING_MALL: 1 } },
  rentHouse: { action: "rent out a house", audience: "families", weights: { ...TRANSIT, SCHOOL_COLLEGE: 3, HOSPITAL: 3, PARK: 2, SUPERMARKET: 1 } },
  studio1rk: { action: "rent out a 1 RK or studio", audience: "working professionals", weights: { ...TRANSIT, IT_PARK: 3, SUPERMARKET: 1, SPORTS_FITNESS: 1 } },
  pgHostel: { action: "list a PG or hostel", audience: "students and professionals", weights: { ...TRANSIT, SCHOOL_COLLEGE: 3, IT_PARK: 3, SPORTS_FITNESS: 1, PHARMACY: 1 } },
  sellProperty: { action: "sell a flat or house", audience: "buyers", weights: { ...TRANSIT, SCHOOL_COLLEGE: 3, HOSPITAL: 3, PARK: 2, SHOPPING_MALL: 1 } },
  builderFloor: { action: "list a builder floor", audience: "families", weights: { ...TRANSIT, SCHOOL_COLLEGE: 3, HOSPITAL: 3, PARK: 2 } },
  plot: { action: "sell a plot", audience: "buyers", weights: { SCHOOL_COLLEGE: 3, HOSPITAL: 3, RAILWAY_STATION: 2, BUS_TERMINAL: 2, AIRPORT: 1 } },
  farmhouse: { action: "list a farmhouse", audience: "buyers", weights: { AIRPORT: 2, RAILWAY_STATION: 2, HOSPITAL: 2, PARK: 1 } },
  commercial: { action: "list commercial property", audience: "businesses", weights: { ...TRANSIT, IT_PARK: 3, SHOPPING_MALL: 2, BANK: 2 } },
  office: { action: "rent out office space", audience: "companies", weights: { ...TRANSIT, IT_PARK: 3, AIRPORT: 2, BANK: 1 } },
  coworking: { action: "list a co-working space", audience: "startups and freelancers", weights: { ...TRANSIT, IT_PARK: 3, SHOPPING_MALL: 1 } },
  shop: { action: "rent out a shop", audience: "shoppers and retailers", weights: { ...TRANSIT, SHOPPING_MALL: 3, BANK: 2, SUPERMARKET: 2 } },
  warehouse: { action: "rent out a warehouse", audience: "logistics businesses", weights: { RAILWAY_STATION: 3, AIRPORT: 3, BUS_TERMINAL: 2 } },
  industrial: { action: "list industrial property", audience: "manufacturers", weights: { RAILWAY_STATION: 3, AIRPORT: 3, BUS_TERMINAL: 2, HOSPITAL: 1 } },
  project: { action: "list a new project", audience: "home buyers", weights: { ...TRANSIT, SCHOOL_COLLEGE: 3, HOSPITAL: 3, IT_PARK: 2, SHOPPING_MALL: 1 } },
  flatmate: { action: "find a flatmate", audience: "flatmates", weights: { ...TRANSIT, IT_PARK: 3, SCHOOL_COLLEGE: 2, SUPERMARKET: 1, SPORTS_FITNESS: 1 } },
  interior: { action: "list an interior design business", audience: "homeowners", weights: { ...TRANSIT, SHOPPING_MALL: 2, BANK: 1 } },
  stay: { action: "list a hotel or stay", audience: "travellers", weights: { AIRPORT: 3, RAILWAY_STATION: 3, BUS_TERMINAL: 2, METRO_STATION: 2, HOSPITAL: 1, SHOPPING_MALL: 1 } },
  construction: { action: "list a construction company", audience: "home builders", weights: { ...TRANSIT, BANK: 2, SHOPPING_MALL: 1 } },
  architect: { action: "list an architecture business", audience: "homeowners", weights: { ...TRANSIT, SHOPPING_MALL: 2, BANK: 1 } },
  pandit: { action: "list pandit services", audience: "families", weights: { ...TRANSIT, PARK: 1, HOSPITAL: 1 } },
  advisor: { action: "list your advisor profile", audience: "buyers and tenants", weights: { ...TRANSIT, IT_PARK: 2, SCHOOL_COLLEGE: 2, HOSPITAL: 2, SHOPPING_MALL: 1 } },
};
const DEFAULT_PROFILE: Profile = { action: "list your property", audience: "tenants and buyers", weights: { ...TRANSIT, HOSPITAL: 2, SCHOOL_COLLEGE: 2, IT_PARK: 2, SHOPPING_MALL: 1 } };

/** Verb phrase for a page type, e.g. "rent out a flat"; used in city-page headings. */
export const listingAction = (key: ListingSeoKey) => (PROFILES[key] ?? DEFAULT_PROFILE).action;

const LABEL: Record<string, string> = {
  METRO_STATION: "Metro", RAILWAY_STATION: "Railway station", BUS_TERMINAL: "Bus terminal", AIRPORT: "Airport",
  HOSPITAL: "Hospital", SCHOOL_COLLEGE: "School / college", SHOPPING_MALL: "Mall", IT_PARK: "IT park",
  SUPERMARKET: "Supermarket", PARK: "Park", BANK: "Bank", PHARMACY: "Pharmacy", SPORTS_FITNESS: "Gym",
};
const NOUN: Record<string, string> = {
  METRO_STATION: "a metro station", RAILWAY_STATION: "a railway station", BUS_TERMINAL: "a bus terminal", AIRPORT: "the airport",
  HOSPITAL: "a hospital", SCHOOL_COLLEGE: "a school or college", SHOPPING_MALL: "a mall", IT_PARK: "an IT park",
  SUPERMARKET: "a supermarket", PARK: "a park", BANK: "a bank", PHARMACY: "a pharmacy", SPORTS_FITNESS: "a gym",
};

const CANDIDATES = 40; // localities whose landmarks we load
const SHOWN = 8;
const fmtKm = (km: number) => (km < 1 ? `${Math.max(50, Math.round((km * 1000) / 50) * 50)} m` : `${km.toFixed(1)} km`);
/** "Ramwadi metro station", "Cerebrum IT Park": adds the type unless the name already says it. */
const TYPE_WORDS: Record<string, RegExp> = {
  METRO_STATION: /metro/i, RAILWAY_STATION: /station|railway|junction/i, BUS_TERMINAL: /bus|depot|stand|terminal/i,
  AIRPORT: /airport/i, HOSPITAL: /hospital|clinic|medical|health/i, SCHOOL_COLLEGE: /school|college|vidyala|university|academy|institute|vidyalay/i,
  SHOPPING_MALL: /mall|market|plaza|centre|center/i, IT_PARK: /park|tech|cyber|sez|tower/i, SUPERMARKET: /mart|market|store|bazaar|dmart|super/i,
  PARK: /park|garden|udyan/i, BANK: /bank/i, PHARMACY: /pharma|medical|chemist/i, SPORTS_FITNESS: /gym|fitness|sports|stadium/i,
};
const placeName = (p: Place) => {
  const noun = (NOUN[p.type] ?? "").replace(/^(a|an|the) /, "").replace(" or college", "");
  return !noun || TYPE_WORDS[p.type]?.test(p.name) ? p.name : `${p.name} ${noun}`;
};
const STREET = /\b(road|rd|lane|line|marg|street|chowk|cross|main)\b/i;
const listJoin = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

type AreaInsight = { name: string; key: string; pincode?: string; score: number; places: Place[] };
export type ListingCityInsightsData = {
  city: string;
  cityKey: string;
  totalLocalities: number;
  profile: Profile;
  areas: AreaInsight[];
  faqs: { q: string; a: string }[];
};

function nearestByType(groups: Groups): Map<string, Place> {
  const best = new Map<string, Place>();
  for (const list of Object.values(groups)) {
    for (const it of list) {
      if (!it.type) continue;
      const km = Number(it.distanceKm);
      const cur = best.get(it.type);
      if (!cur || km < cur.km) best.set(it.type, { name: it.name, type: it.type, km });
    }
  }
  return best;
}

/** Ranks the city's localities for this page type. Null when there is too little data to say anything. */
export async function getListingCityInsights(seoKey: ListingSeoKey, cityContext: ListingCity): Promise<ListingCityInsightsData | null> {
  // City-only cities have no locality pages to rank or link to; also keeps ~7,000 pages off the nearby API.
  if (cityContext.cityOnly) return null;
  const page = await getGuideCityPage(cityContext.guideKey ?? cityContext.slug);
  if (!page?.localities.length) return null;
  const profile = PROFILES[seoKey] ?? DEFAULT_PROFILE;
  // Streets and roads are localities in our data but not areas people pick ("Dunkirk Line", "Napier Road").
  const pool = page.localities
    .filter((l) => !STREET.test(l.name))
    .sort((a, b) => b.landmarks - a.landmarks)
    .slice(0, CANDIDATES);
  const loaded = await Promise.all(
    pool.map(async (l) => ({ l, d: await fetchNearbyData({ cityKey: page.city.key, localityKey: l.key }) })),
  );

  const areas: AreaInsight[] = [];
  for (const { l, d } of loaded) {
    if (!d?.groups) continue;
    const nearest = nearestByType(d.groups);
    let score = 0;
    const places: Place[] = [];
    for (const [type, w] of Object.entries(profile.weights)) {
      const p = nearest.get(type);
      if (!p || p.km > 5) continue;
      score += w * (p.km <= 1 ? 1 : p.km <= 2.5 ? 0.7 : 0.4);
      places.push(p);
    }
    places.sort((a, b) => (profile.weights[b.type] ?? 0) - (profile.weights[a.type] ?? 0) || a.km - b.km);
    if (places.length >= 2) areas.push({ name: l.name, key: l.key, pincode: d.pincode, score, places: places.slice(0, 4) });
  }
  areas.sort((a, b) => b.score - a.score);
  // One area per pincode first: spreads the list across the city instead of four neighbours of one metro station.
  // Then fill with the best of the rest, for cities sharing one postcode (e.g. Pokhara 33700).
  const seenPin = new Set<string>();
  const spread = areas.filter((a) => !a.pincode || (!seenPin.has(a.pincode) && seenPin.add(a.pincode)));
  const top = [...spread, ...areas.filter((a) => !spread.includes(a))].slice(0, SHOWN);
  if (top.length < 3) return null;

  const city = page.city.name;
  const within = (type: string, km: number) => top.filter((a) => a.places.some((p) => p.type === type && p.km <= km));
  const faqs: { q: string; a: string }[] = [];
  const best = top.slice(0, 4);
  faqs.push({
    q: `Which are the best areas in ${city} to ${profile.action}?`,
    a: `Based on what is nearby, ${listJoin(best.map((a) => `${a.name} (${placeName(a.places[0])}, ${fmtKm(a.places[0].km)})`))} rank highest on Awasio for ${profile.audience} in ${city}.`,
  });
  const keyTypes = Object.entries(profile.weights).sort((a, b) => b[1] - a[1]).map(([t]) => t);
  for (const [type, km] of [[keyTypes[0], 2], [keyTypes.find((t) => t !== keyTypes[0] && within(t, 1).length), 1]] as const) {
    if (!type) continue;
    const hits = within(type, km);
    if (!hits.length) continue;
    faqs.push({
      q: `Which localities in ${city} have ${NOUN[type] ?? type.toLowerCase()} within ${km} km?`,
      a: `${listJoin(hits.slice(0, 5).map((a) => { const p = a.places.find((x) => x.type === type)!; return `${a.name} (${placeName(p)}, ${fmtKm(p.km)})`; }))}. Mention it in your listing: ${profile.audience} search for it.`,
    });
  }
  return { city, cityKey: page.city.key, totalLocalities: page.localities.length, profile, areas: top, faqs };
}

export function ListingCityInsights({ data }: { data: ListingCityInsightsData }) {
  const { city, profile, areas } = data;
  const lead = areas[0];
  const h2 = "text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white";
  return (
    <section aria-label={`Best areas in ${city}`} className="mx-auto w-full max-w-6xl px-4 pt-12 sm:px-6 sm:pt-16 lg:px-8">
      <p className="text-xs font-semibold uppercase tracking-wider text-rose-600 dark:text-rose-400">Local insights · {city}</p>
      <h2 className={`mt-1 ${h2}`}>Best areas in {city} to {profile.action}</h2>
      <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-600 sm:text-base dark:text-slate-400">
        We mapped {data.totalLocalities.toLocaleString(DISPLAY_LOCALE)} localities in {city} and ranked them by what {profile.audience} look for
        nearby. {lead.name} leads, with {lead.places.slice(0, 2).map((p) => `${placeName(p)} ${fmtKm(p.km)} away`).join(" and ")}.
      </p>
      <ul className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {areas.map((a, i) => (
          <li key={a.key} className="flex min-w-0 flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-2">
              <h3 className="min-w-0 break-words font-semibold text-slate-900 dark:text-white">
                <span className="mr-1.5 text-rose-600 dark:text-rose-400">{i + 1}.</span>
                {a.name}
              </h3>
              {a.pincode && <span className="shrink-0 text-[11px] font-medium text-slate-500">{a.pincode}</span>}
            </div>
            <ul className="mt-2 flex-1 space-y-1.5">
              {a.places.slice(0, 3).map((p) => (
                <li key={p.type} className="flex items-baseline justify-between gap-2 text-xs">
                  <span className="min-w-0 truncate text-slate-600 dark:text-slate-400">
                    <span className="font-medium text-slate-800 dark:text-slate-200">{LABEL[p.type] ?? p.type}:</span> {p.name}
                  </span>
                  <span className="shrink-0 tabular-nums text-slate-500">{fmtKm(p.km)}</span>
                </li>
              ))}
            </ul>
            <Link
              href={`/nearby/${data.cityKey}/${a.key}`}
              className="mt-3 inline-flex max-w-full items-center gap-1 break-words text-xs font-semibold text-rose-700 hover:text-rose-800 dark:text-rose-400"
            >
              <MapPin className="h-3.5 w-3.5" aria-hidden /> What&apos;s near {a.name} <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-4 max-w-3xl text-sm leading-relaxed text-slate-600 dark:text-slate-400">
        <strong className="font-semibold text-slate-900 dark:text-white">Tip:</strong> put the nearest landmark in your title, e.g. &ldquo;
        {lead.name}, {fmtKm(lead.places[0].km)} from {placeName(lead.places[0])}&rdquo;. {profile.audience[0].toUpperCase() + profile.audience.slice(1)} in {city} search by
        landmark as often as by locality.
      </p>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Locality pages (/rent-out-flat/pune/kharadi): what is near this one locality, with distances, plus links
// to the city's other listing localities.
// ---------------------------------------------------------------------------

const GROUP_LABEL: Record<keyof Groups, string> = {
  transit: "Transit",
  healthcare: "Healthcare",
  education: "Schools & colleges",
  lifestyle: "Work & shopping",
  services: "Banks & services",
};

export type ListingLocalityInsightsData = {
  locality: string;
  city: string;
  cityKey: string;
  localityKey: string;
  pincode?: string;
  coordinates?: { lat: number; lng: number };
  profile: Profile;
  /** Nearest place of each type this page type weighs, most important first. */
  highlights: Place[];
  groups: Array<{ key: keyof Groups; label: string; places: Place[] }>;
  faqs: { q: string; a: string }[];
};

/** Nearby data for one locality, shaped for this page type. Null when we have no places for it. */
export async function getListingLocalityInsights(
  seoKey: ListingSeoKey,
  cityContext: ListingCity,
  locality: { name: string; key: string },
): Promise<ListingLocalityInsightsData | null> {
  const page = await getGuideCityPage(cityContext.guideKey ?? cityContext.slug);
  if (!page) return null;
  const d = await fetchNearbyData({ cityKey: page.city.key, localityKey: locality.key });
  if (!d?.groups) return null;
  const profile = PROFILES[seoKey] ?? DEFAULT_PROFILE;
  const nearest = nearestByType(d.groups);
  const highlights = Object.entries(profile.weights)
    .map(([type]) => nearest.get(type))
    .filter((p): p is Place => !!p && p.km <= 5)
    .sort((a, b) => (profile.weights[b.type] ?? 0) - (profile.weights[a.type] ?? 0) || a.km - b.km);

  const groups = (Object.keys(GROUP_LABEL) as Array<keyof Groups>)
    .map((key) => {
      const seen = new Set<string>();
      const places = (d.groups![key] ?? [])
        .map((it) => ({ name: it.name, type: it.type ?? "", km: Number(it.distanceKm) }))
        .filter((p) => p.name && Number.isFinite(p.km) && !seen.has(p.name) && seen.add(p.name))
        .sort((a, b) => a.km - b.km)
        .slice(0, 4);
      return { key, label: GROUP_LABEL[key], places };
    })
    .filter((g) => g.places.length);
  if (groups.reduce((n, g) => n + g.places.length, 0) < 3) return null;

  const city = page.city.name;
  const where = `${locality.name}, ${city}`;
  const faqs: { q: string; a: string }[] = [];
  const top = highlights.slice(0, 4);
  if (top.length) {
    faqs.push({
      q: `Is ${locality.name} a good area to ${profile.action}?`,
      a: `${locality.name} has ${listJoin(top.map((p) => `${placeName(p)} ${fmtKm(p.km)} away`))}, which ${profile.audience} in ${city} look for. Mention these in your listing to get more enquiries.`,
    });
  }
  const all = groups.flatMap((g) => g.places).sort((a, b) => a.km - b.km).slice(0, 5);
  faqs.push({
    q: `What is near ${where}?`,
    a: `${listJoin(all.map((p) => `${placeName(p)} (${fmtKm(p.km)})`))}.${d.pincode ? ` The pincode is ${d.pincode}.` : ""}`,
  });
  faqs.push({
    q: `How do I ${profile.action} in ${locality.name}?`,
    a: `Post a free listing on Awasio with ${locality.name} as the locality, add photos and your price, and ${profile.audience} looking in ${where} contact you directly. No brokerage, 0% commission.`,
  });

  return {
    locality: locality.name,
    city,
    cityKey: page.city.key,
    localityKey: locality.key,
    pincode: d.pincode ?? undefined,
    coordinates: d.coordinates,
    profile,
    highlights,
    groups,
    faqs,
  };
}

export function ListingLocalityInsights({ data }: { data: ListingLocalityInsightsData }) {
  const { locality, city, profile, highlights, groups } = data;
  const lead = highlights.slice(0, 2);
  const h2 = "text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white";
  return (
    <section aria-label={`What is near ${locality}`} className="mx-auto w-full max-w-6xl px-4 pt-12 sm:px-6 sm:pt-16 lg:px-8">
      <p className="text-xs font-semibold uppercase tracking-wider text-rose-600 dark:text-rose-400">
        Local insights · {locality}, {city}
        {data.pincode ? ` · ${data.pincode}` : ""}
      </p>
      <h2 className={`mt-1 ${h2}`}>
        Why {profile.audience} look in {locality}
      </h2>
      <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-600 sm:text-base dark:text-slate-400">
        {lead.length
          ? `${locality} has ${lead.map((p) => `${placeName(p)} ${fmtKm(p.km)} away`).join(" and ")}. Here is everything nearby that ${profile.audience} check before they call.`
          : `Here is what is near ${locality}, ${city}: the places ${profile.audience} check before they call.`}
      </p>
      <ul className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {groups.map((g) => (
          <li key={g.key} className="flex min-w-0 flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
            <h3 className="font-semibold text-slate-900 dark:text-white">{g.label}</h3>
            <ul className="mt-2 space-y-1.5">
              {g.places.map((p) => (
                <li key={p.name} className="flex items-baseline justify-between gap-2 text-xs">
                  <span className="min-w-0 truncate text-slate-600 dark:text-slate-400">
                    {LABEL[p.type] && <span className="font-medium text-slate-800 dark:text-slate-200">{LABEL[p.type]}: </span>}
                    {p.name}
                  </span>
                  <span className="shrink-0 tabular-nums text-slate-500">{fmtKm(p.km)}</span>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
      <p className="mt-4 max-w-3xl text-sm leading-relaxed text-slate-600 dark:text-slate-400">
        {lead[0] && (
          <>
            <strong className="font-semibold text-slate-900 dark:text-white">Tip:</strong> put the nearest landmark in your title, e.g. &ldquo;
            {locality}, {fmtKm(lead[0].km)} from {placeName(lead[0])}&rdquo;.{" "}
          </>
        )}
        <Link href={`/nearby/${data.cityKey}/${data.localityKey}`} className="font-semibold text-rose-700 hover:text-rose-800 dark:text-rose-400">
          See the full guide to {locality}
        </Link>
      </p>
    </section>
  );
}

/** Links to a city's locality listing pages: all of them on the city page, the others on a locality page. */
export function ListingLocalityLinks({
  basePath,
  city,
  noun,
  localities,
  current,
}: {
  basePath: string;
  city: ListingCity;
  noun: string;
  localities: Array<{ name: string; key: string }>;
  current?: string;
}) {
  if (!localities.length) return null;
  return (
    <section aria-label={`Localities in ${city.city}`} className="mx-auto w-full max-w-6xl px-4 pt-12 sm:px-6 sm:pt-16 lg:px-8">
      <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
        {current ? `${noun} in other ${city.city} localities` : `${noun} by locality in ${city.city}`}
      </h2>
      <ul className="mt-4 flex flex-wrap gap-2">
        {localities.map((l) => (
          <li key={l.key}>
            <Link
              href={`${basePath}/${city.slug}/${l.key}`}
              className="inline-flex rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-rose-300 hover:text-rose-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
            >
              {l.name}
            </Link>
          </li>
        ))}
        {current && (
          <li>
            <Link
              href={`${basePath}/${city.slug}`}
              className="inline-flex rounded-full border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300"
            >
              All of {city.city}
            </Link>
          </li>
        )}
      </ul>
    </section>
  );
}
