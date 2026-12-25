/**
 * Single source of truth for property-search state <-> URL <-> API params.
 *
 * The backend `GET /v1/propertyListing/search` has STRICT validation and 400s on
 * any unknown query key. It only understands:
 *   q, cityId, listingType (SELL|RENT|PG), bedrooms (min), priceMin, priceMax,
 *   sort, page/cursor, pageSize
 * Everything else the UI offers (sub-type, furnishing, posted-by, bathrooms,
 * area, res/com, plot-only) is refined client-side after fetching — its URL keys
 * are namespaced `r.*` so they can never leak into `toApiParams`.
 */

import { DEFAULT_COUNTRY } from "@/config/countries";
import { formatMoney } from "@/lib/money";
import type { FlatmateListing } from "@/types/flatmate.types";
import { COWORKING_SUBCATEGORY_SLUG, planTypeMeta } from "@/features/coworking/model";
import { countrySegment } from "@/lib/seo/countryPath";
import { getSelectedCountry } from "@/lib/country/countryStore";

export type LocalityTag = {
  label: string;
  placeId?: string;
  city?: string;
  locality?: string;
};

export type IntentKey = "BUY" | "RENT" | "PG" | "FLATMATE" | "COMMERCIAL" | "PLOT";
export type SortKey = "relevance" | "newest" | "price_asc" | "price_desc";
export type ApiListingType = "SELL" | "RENT" | "PG";

/** Flatmate listing types (HAVE_ROOM, NEED_ROOM). Ticking all of them is the default: it means "no filter". */
export const FLATMATE_MODE_COUNT = 2;

export type RefineState = {
  subType: string[]; // property sub-type slugs
  furnishing: string[]; // UNFURNISHED | SEMI_FURNISHED | FURNISHED | Fully Furnished
  postedAs: string[]; // OWNER | AGENT | BUILDER
  possessionStatus?: string[]; // READY_TO_MOVE | UNDER_CONSTRUCTION
  saleType?: string[]; // RESALE | NEW_BOOKING (buy only)
  gatedCommunity?: string[]; // YES
  amenities?: string[]; // SECURITY | POWER_BACKUP | etc.
  bhkTypes?: string[]; // 1 BHK, 1.5 BHK, 2 BHK, etc.
  food?: string[]; // INCLUDED | OPTIONAL_MESS | SELF_COOKING | NO_FOOD
  bathroomsMin?: number;
  areaMin?: number;
  areaMax?: number;
  flatmateMode?: string[]; // HAVE_ROOM | NEED_ROOM
  roomType?: string[]; // Private Room | Shared Room (Twin) | Whole Flat
  gender?: string[]; // Female Only | Male Only | Any Gender
  diet?: string[]; // Pure Vegetarian | Vegetarian & Eggetarian | Non-Vegetarian | Vegan | Any Diet
  lifestyle?: string[]; // PET_FRIENDLY | NON_SMOKER | SMOKING_ALLOWED | DRINKING_ALLOWED
  // Co-working (server-side; only when the "Co-working space" type is picked)
  workspacePlan?: string[]; // HOT_DESK | DEDICATED_DESK | PRIVATE_CABIN | ...
  teamSize?: string[]; // lower bound of the team-size band, e.g. "6" for 6–10
  open24x7?: string[]; // YES
};

export type SearchState = {
  q: string; // free keyword (project / builder / landmark)
  cityName?: string; // structured city filter, kept separate from keyword relevance
  localities: LocalityTag[]; // structured location chips
  intent: IntentKey;
  /** Commercial only: SELL / RENT, or undefined for both (the default). */
  transaction?: "SELL" | "RENT";
  priceMin?: number;
  priceMax?: number;
  bedroomsMin?: number;
  sort: SortKey;
  refine: RefineState;
};

export const INTENT_CONFIG: Record<
  IntentKey,
  { label: string; listingType: ApiListingType; resCom?: "RESIDENTIAL" | "COMMERCIAL"; plotOnly?: boolean }
> = {
  // Buy / Rent are residential; commercial sale & rent live under the Commercial tab.
  BUY: { label: "Buy", listingType: "SELL", resCom: "RESIDENTIAL" },
  RENT: { label: "Rent", listingType: "RENT", resCom: "RESIDENTIAL" },
  PG: { label: "PG / Co-living", listingType: "PG" },
  FLATMATE: { label: "Flatmate", listingType: "PG" },
  COMMERCIAL: { label: "Commercial", listingType: "SELL", resCom: "COMMERCIAL" },
  PLOT: { label: "Plot / Land", listingType: "SELL", plotOnly: true },
};

export const INTENT_KEYS = Object.keys(INTENT_CONFIG) as IntentKey[];

/** Sub-type slugs that count as "plot / land" for the PLOT intent. */
export const PLOT_SUBTYPE_SLUGS = [
  "plot-land-res",
  "plot-land-com",
  "agri-farm-land",
  "commercial-land-inst-land",
  "agricultural-farm-land",
  "industrial-lands-plots",
];

/** Filter slugs (search UI, parsed queries) that name a backend sub-type differently. */
const SUBTYPE_SLUG_ALIASES: Record<string, string[]> = {
  villa: ["independent-house-villa"],
  house: ["independent-house-villa"],
};

const SORT_KEYS: SortKey[] = ["relevance", "newest", "price_asc", "price_desc"];

const emptyRefine = (): RefineState => ({
  subType: [],
  furnishing: [],
  postedAs: [],
  possessionStatus: [],
  saleType: [],
  gatedCommunity: [],
  amenities: [],
  bhkTypes: [],
  food: [],
  flatmateMode: [],
  roomType: [],
  gender: [],
  diet: [],
  lifestyle: [],
  workspacePlan: [],
  teamSize: [],
  open24x7: [],
});

export const initialSearchState = (cityName = "Delhi"): SearchState => ({
  q: "",
  cityName,
  localities: [],
  intent: "BUY",
  sort: "relevance",
  refine: emptyRefine(),
});

// --- helpers ---------------------------------------------------------------

const toNum = (v: string | null): number | undefined => {
  if (v == null || v.trim() === "") return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
};

const splitList = (v: string | null): string[] =>
  v ? v.split(",").map((s) => s.trim()).filter(Boolean) : [];

/** Map a legacy `listingType=` value (old links) to an intent. */
const legacyListingTypeToIntent = (v: string): IntentKey | undefined => {
  switch (v.toUpperCase()) {
    case "SELL":
      return "BUY";
    case "RENT":
      return "RENT";
    case "PG":
      return "PG";
    case "FLATMATE":
      return "FLATMATE";
    case "COMMERCIAL":
      return "COMMERCIAL";
    case "PLOT":
      return "PLOT";
    default:
      return undefined;
  }
};

// --- parse ---------------------------------------------------------------

export function parseSearchParams(sp: URLSearchParams): SearchState {
  const state = initialSearchState("");

  state.q = sp.get("q")?.trim() ?? "";
  const paramCity = sp.get("city")?.trim() || sp.get("cityName")?.trim();
  state.cityName = paramCity || undefined;

  const locParams = [...sp.getAll("loc"), ...sp.getAll("locality"), ...sp.getAll("localities")];
  if (locParams.length === 0 && sp.get("locality")) {
    locParams.push(...sp.get("locality")!.split(","));
  }
  state.localities = locParams
    .map((label) => label.trim())
    .filter(Boolean)
    .slice(0, 2)
    .map((label) => ({ label }));

  const intentParam = sp.get("intent")?.toUpperCase();
  if (intentParam && INTENT_KEYS.includes(intentParam as IntentKey)) {
    state.intent = intentParam as IntentKey;
  } else {
    const legacy = sp.get("listingType");
    if (legacy) state.intent = legacyListingTypeToIntent(legacy) ?? state.intent;
  }
  if ((sp.get("resCom") ?? "").toUpperCase() === "COMMERCIAL") {
    state.intent = "COMMERCIAL";
  }

  state.priceMin = toNum(sp.get("priceMin"));
  const tx = sp.get("transaction");
  state.transaction = tx === "RENT" || tx === "SELL" ? tx : undefined;
  state.priceMax = toNum(sp.get("priceMax"));
  state.bedroomsMin = toNum(sp.get("bhk") ?? sp.get("bedrooms"));

  const sort = sp.get("sort") as SortKey | null;
  if (sort && SORT_KEYS.includes(sort)) state.sort = sort;

  state.refine = {
    subType: splitList(sp.get("r.subType")),
    furnishing: splitList(sp.get("r.furnishing")),
    postedAs: splitList(sp.get("r.postedAs")).map((s) => s.toUpperCase()),
    possessionStatus: splitList(sp.get("r.possession") ?? sp.get("r.possessionStatus")),
    saleType: splitList(sp.get("r.saleType")).map((s) => s.toUpperCase()),
    gatedCommunity: splitList(sp.get("r.gatedCommunity")),
    amenities: splitList(sp.get("r.amenities")),
    bathroomsMin: toNum(sp.get("r.bath")),
    areaMin: toNum(sp.get("r.areaMin")),
    areaMax: toNum(sp.get("r.areaMax")),
    bhkTypes: splitList(sp.get("r.bhkTypes")),
    food: splitList(sp.get("r.food")).map((s) => s.toUpperCase()),
    // Old links may still say BUDDY_UP: it was folded into NEED_ROOM.
    flatmateMode: [
      ...new Set(splitList(sp.get("r.mode") ?? sp.get("r.flatmateMode")).map((m) => (m === "BUDDY_UP" ? "NEED_ROOM" : m))),
    ],
    roomType: splitList(sp.get("r.roomType")),
    gender: splitList(sp.get("r.gender")),
    diet: splitList(sp.get("r.diet")),
    lifestyle: splitList(sp.get("r.lifestyle")),
    workspacePlan: splitList(sp.get("r.wsPlan")).map((s) => s.toUpperCase()),
    teamSize: splitList(sp.get("r.team")),
    open24x7: splitList(sp.get("r.24x7")),
  };

  // Auto-sync UI chip for BHK if not set but bedroomsMin is provided
  if (state.bedroomsMin != null && state.refine.bhkTypes?.length === 0) {
    state.refine.bhkTypes = [`${state.bedroomsMin} BHK`];
  }

  return state;
}

// --- build (state -> URL) ----------------------------------------------

export function buildSearchParams(state: SearchState): URLSearchParams {
  const sp = new URLSearchParams();

  if (state.q) sp.set("q", state.q);
  if (state.cityName) sp.set("city", state.cityName);
  if (state.localities.length > 0) {
    for (const loc of state.localities.slice(0, 2)) {
      sp.append("locality", loc.label);
    }
  }
  sp.set("intent", state.intent);
  if (state.intent === "COMMERCIAL" && state.transaction) sp.set("transaction", state.transaction);

  if (state.priceMin != null) sp.set("priceMin", String(state.priceMin));
  if (state.priceMax != null) sp.set("priceMax", String(state.priceMax));
  if (state.bedroomsMin != null) sp.set("bhk", String(state.bedroomsMin));
  if (state.sort !== "relevance") sp.set("sort", state.sort);

  const r = state.refine;
  if (r.subType.length) sp.set("r.subType", r.subType.join(","));
  if (r.furnishing.length) sp.set("r.furnishing", r.furnishing.join(","));
  if (r.postedAs.length) sp.set("r.postedAs", r.postedAs.join(","));
  if (r.possessionStatus && r.possessionStatus.length) sp.set("r.possession", r.possessionStatus.join(","));
  if (r.saleType && r.saleType.length) sp.set("r.saleType", r.saleType.join(","));
  if (r.gatedCommunity && r.gatedCommunity.length) sp.set("r.gatedCommunity", r.gatedCommunity.join(","));
  if (r.amenities && r.amenities.length) sp.set("r.amenities", r.amenities.join(","));
  if (r.bathroomsMin != null) sp.set("r.bath", String(r.bathroomsMin));
  if (r.areaMin != null) sp.set("r.areaMin", String(r.areaMin));
  if (r.areaMax != null) sp.set("r.areaMax", String(r.areaMax));
  if (r.bhkTypes && r.bhkTypes.length) sp.set("r.bhkTypes", r.bhkTypes.join(","));
  if (r.food && r.food.length) sp.set("r.food", r.food.join(","));
  if (r.flatmateMode && r.flatmateMode.length) sp.set("r.mode", r.flatmateMode.join(","));
  if (r.roomType && r.roomType.length) sp.set("r.roomType", r.roomType.join(","));
  if (r.gender && r.gender.length) sp.set("r.gender", r.gender.join(","));
  if (r.diet && r.diet.length) sp.set("r.diet", r.diet.join(","));
  if (r.lifestyle && r.lifestyle.length) sp.set("r.lifestyle", r.lifestyle.join(","));
  if (r.workspacePlan && r.workspacePlan.length) sp.set("r.wsPlan", r.workspacePlan.join(","));
  if (r.teamSize && r.teamSize.length) sp.set("r.team", r.teamSize.join(","));
  if (r.open24x7 && r.open24x7.length) sp.set("r.24x7", r.open24x7.join(","));

  return sp;
}

export const toSearchSlug = (value?: string | null): string =>
  (value || "")
    .trim()
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

export const fromSearchSlug = (value?: string | null): string =>
  decodeURIComponent(value || "")
    .split("-")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");

export const SEARCH_INTENT_SLUGS: Record<IntentKey, string> = {
  BUY: "buy",
  RENT: "rent",
  PG: "pg",
  FLATMATE: "flatmate",
  COMMERCIAL: "commercial",
  PLOT: "plot",
};

export const intentFromSearchSlug = (value: string): IntentKey | undefined => {
  const normalized = value.trim().toLowerCase();
  return INTENT_KEYS.find((intent) => SEARCH_INTENT_SLUGS[intent] === normalized);
};

/**
 * Search verticals: a URL of their own for a slice of an intent that people search for by name
 * ("coworking space in Koramangala"). /coworking-space/bengaluru/koramangala is the commercial
 * rent search narrowed to co-working centres; links built from that state come back to it.
 */
export type SearchVertical = {
  slug: string;
  intent: IntentKey;
  transaction: "SELL" | "RENT";
  subType: string;
  /** Page heading, e.g. "Coworking Spaces in Koramangala, Bengaluru". */
  label: string;
  /** Same, for a count of one ("1 Coworking Space in Pune"). */
  singular: string;
  description: (where: string, count: string) => string;
};

export const SEARCH_VERTICALS: SearchVertical[] = [
  {
    slug: "coworking-space",
    intent: "COMMERCIAL",
    transaction: "RENT",
    subType: COWORKING_SUBCATEGORY_SLUG,
    label: "Coworking Spaces",
    singular: "Coworking Space",
    description: (where, count) =>
      `${count ? `Compare ${count}` : "Compare "}coworking spaces in ${where}: hot desks, dedicated desks, private cabins, day passes and meeting rooms. See per-seat prices, hours and what's included, then contact the operator directly on Awasio.`,
  },
];

export const verticalFromSlug = (value: string) => SEARCH_VERTICALS.find((v) => v.slug === value.trim().toLowerCase());

/** The vertical a search state belongs to (only when it is exactly that slice). */
export const verticalOf = (state: Pick<SearchState, "intent" | "transaction" | "refine">) =>
  SEARCH_VERTICALS.find(
    (v) =>
      state.intent === v.intent &&
      (state.transaction ?? "SELL") === v.transaction &&
      state.refine.subType.length === 1 &&
      state.refine.subType[0] === v.subType,
  );

/** Puts a vertical's slice onto a search state (used when a page is opened at its URL). */
export function applyVertical(state: SearchState, vertical: SearchVertical): SearchState {
  return { ...state, intent: vertical.intent, transaction: vertical.transaction, refine: { ...state.refine, subType: [vertical.subType] } };
}

/** Build the canonical SEO route while keeping non-location filters in query params. */
/**
 * /buy[/cc]/city[/locality…]?filters. India has no country segment; other countries use their ISO code
 * (same rule as every directory, see lib/seo/countryPath). `countryCode` defaults to the site's selected
 * country on the client (the city picker lists that country's cities) and India on the server.
 */
export function buildSearchHref(state: SearchState, countryCode?: string | null): string {
  const params = buildSearchParams(state);
  params.delete("city");
  params.delete("cityName");
  params.delete("locality");
  params.delete("localities");
  params.delete("loc");

  params.delete("intent");
  // A vertical carries its slice in the path (/coworking-space/…), not in the query.
  const vertical = verticalOf(state);
  if (vertical) {
    params.delete("r.subType");
    params.delete("transaction");
  }

  const city = state.cityName?.trim();
  const pathSegments = city ? [toSearchSlug(city)] : [];
  for (const locality of state.localities.slice(0, 2)) {
    const slug = toSearchSlug(locality.label);
    if (slug) pathSegments.push(slug);
  }

  const query = params.toString();
  const cc = city ? countrySegment(countryCode === undefined ? getSelectedCountry() : countryCode) : null;
  if (cc) pathSegments.unshift(cc);
  const base = `/${vertical ? vertical.slug : SEARCH_INTENT_SLUGS[state.intent]}`;
  return `${base}${pathSegments.length ? `/${pathSegments.join("/")}` : ""}${query ? `?${query}` : ""}`;
}

/** The location text sent to the backend `q` (keyword + locality labels). */
export function buildQueryText(state: SearchState): string {
  return state.q.trim();
}

// --- API params (backend allow-list ONLY) ------------------------------

export type ApiSearchParams = {
  q?: string;
  cityName?: string;
  locality?: string;
  listingType?: ApiListingType;
  resCom?: "RESIDENTIAL" | "COMMERCIAL";
  bedrooms?: number;
  priceMin?: number;
  priceMax?: number;
  sort?: Exclude<SortKey, "relevance">;
  pageSize: number;
  postedAs?: string;
  saleType?: string;
  propertySubCategorySlug?: string;
  workspacePlanType?: string;
  seatsNeeded?: number;
  open24x7?: "true";
};

export function toApiParams(state: SearchState, pageSize: number): ApiSearchParams {
  const out: ApiSearchParams = {
    // Commercial with no Buy / Rent pick: both (no listingType).
    listingType: state.intent === "COMMERCIAL" ? state.transaction : INTENT_CONFIG[state.intent].listingType,
    pageSize,
  };
  const intentResCom = INTENT_CONFIG[state.intent].resCom;
  if (intentResCom) out.resCom = intentResCom;
  // Picked location chips are always sent as structured filters (cityName + locality), never as
  // search text: text mode is only for a free keyword, and filter mode applies every refinement
  // (posted by, possession, furnishing, resale…) exactly. A chip whose label is the city itself
  // (e.g. "Mumbai") is a city pick, not a locality.
  if (state.q) out.q = state.q;
  const cityPicks = state.localities.filter((l) => l.city && l.label.trim().toLowerCase() === l.city.trim().toLowerCase());
  const localityPicks = state.localities.filter((l) => !cityPicks.includes(l));
  if (localityPicks.length) out.locality = localityPicks.map((l) => l.label.split(",")[0].trim()).join(",");
  const tagCities = Array.from(new Set(state.localities.map((l) => l.city).filter(Boolean))) as string[];
  // The city on the picked chip wins over the page default; otherwise use the selected city.
  const cityName = tagCities.length === 1 ? tagCities[0] : state.cityName;
  if (cityName) out.cityName = cityName;
  if (state.bedroomsMin != null) {
    out.bedrooms = state.bedroomsMin;
  } else if (state.refine.bhkTypes && state.refine.bhkTypes.length > 0) {
    // If user clicked BHK chip(s) in filter sheet, calculate lowest selected bedroom count to pre-filter API
    // "1 RK" / "Studio" listings often have no bedroom count, so a server
    // minimum would drop them; leave those to the browser-side BHK filter.
    const hasRoomKitchen = state.refine.bhkTypes.some((b) => /rk|studio/i.test(b));
    const bedNums = (hasRoomKitchen ? [] : state.refine.bhkTypes)
      .map((b) => {
        const m = b.match(/\d+/);
        return m ? Number(m[0]) : null;
      })
      .filter((n): n is number => n !== null);
    if (bedNums.length > 0) {
      out.bedrooms = Math.min(...bedNums);
    }
  }
  if (state.priceMin != null) out.priceMin = state.priceMin;
  if (state.priceMax != null) out.priceMax = state.priceMax;
  if (state.sort !== "relevance") out.sort = state.sort;
  if (state.refine.postedAs.length === 1) out.postedAs = state.refine.postedAs[0];
  // Resale / New booking is filtered on the server (both values allowed together).
  if (state.refine.saleType?.length) out.saleType = state.refine.saleType.join(",");
  // Co-working: the server filters plans, team size and hours, and reads the budget as per seat / month.
  if (isCoworkingSearch(state)) {
    out.propertySubCategorySlug = COWORKING_SUBCATEGORY_SLUG;
    const r = state.refine;
    if (r.workspacePlan?.length) out.workspacePlanType = r.workspacePlan.join(",");
    const sizes = (r.teamSize ?? []).map(Number).filter((n) => Number.isFinite(n) && n > 0);
    if (sizes.length) out.seatsNeeded = Math.min(...sizes);
    if (r.open24x7?.length) out.open24x7 = "true";
  }
  return out;
}

/** True when the state carries any filter that is applied in the browser. */
export function hasClientRefinements(state: SearchState): boolean {
  const r = state.refine;
  return (
    r.subType.length > 0 ||
    r.furnishing.length > 0 ||
    r.postedAs.length > 0 ||
    (r.bhkTypes != null && r.bhkTypes.length > 0) ||
    (r.possessionStatus != null && r.possessionStatus.length > 0) ||
    (r.saleType != null && r.saleType.length > 0) ||
    (r.amenities != null && r.amenities.length > 0) ||
    (r.gatedCommunity != null && r.gatedCommunity.length > 0) ||
    r.bathroomsMin != null ||
    r.areaMin != null ||
    r.areaMax != null ||
    Boolean(r.food && r.food.length > 0 && r.food.length < 4) ||
    Boolean(r.flatmateMode && r.flatmateMode.length > 0 && r.flatmateMode.length < FLATMATE_MODE_COUNT) ||
    Boolean(r.roomType && r.roomType.length > 0) ||
    Boolean(r.gender && r.gender.length > 0) ||
    Boolean(r.diet && r.diet.length > 0) ||
    Boolean(r.lifestyle && r.lifestyle.length > 0) ||
    state.intent === "PLOT" || // PLOT still needs client-side subType slug filtering
    state.localities.length > 0
  );
}

// --- client-side refinement -------------------------------------------

export type RefinableItem = {
  title?: string | null;
  description?: string | null;
  resCom?: string | null;
  furnishing?: string | null;
  postedAs?: string | null;
  bathrooms?: number | null;
  bedrooms?: number | null;
  possessionStatus?: string | null;
  saleType?: string | null;
  availabilityStatus?: string | null;
  amenities?: string[] | null;
  amenitiesRelation?: any;
  ownerId?: number | null;
  listingType?: string | null;
  carpetArea?: number | null;
  carpetAreaUnit?: string | null;
  builtUpArea?: number | null;
  builtUpAreaUnit?: string | null;
  plotArea?: number | null;
  plotAreaUnit?: string | null;
  areaUnit?: string | null;
  propertySubTypeId?: number | null;
  propertySubTypeSlug?: string | null;
  propertySubTypeName?: string | null;
  propertySubType?: { slug?: string | null } | null;
  propertySubCategorySlug?: string | null;
  propertySubCategory?: { slug?: string | null } | null;
  cityName?: string | null;
  locality?: string | null;
  subLocality?: string | null;
  foodIncluded?: boolean | null;
  foodOption?: string | null;
  mealType?: string | null;
  messCharges?: number | null;
};

/**
 * @param subTypeSlugToId  resolves a sub-type slug -> backend propertySubTypeId
 *                         (from the catalog in app/propertySearch/data.ts)
 */
export function applyClientRefinements<T extends RefinableItem>(
  items: T[],
  state: SearchState,
  subTypeSlugToId: (slug: string) => number | undefined,
): T[] {
  const { refine, intent } = state;
  const intentCfg = INTENT_CONFIG[intent];

  const wantedSubTypeIds = new Set(
    [
      ...refine.subType,
      ...(intent === "PLOT" && !refine.subType.length ? PLOT_SUBTYPE_SLUGS : []),
    ]
      .map(subTypeSlugToId)
      .filter((v): v is number => v != null),
  );
  const wantedSubTypeSlugs = new Set(
    [
      ...refine.subType,
      ...(intent === "PLOT" && !refine.subType.length ? PLOT_SUBTYPE_SLUGS : []),
    ].flatMap((slug) => [slug, ...(SUBTYPE_SLUG_ALIASES[slug] ?? [])]),
  );

  const localityNeedles = state.localities
    .map((l) => l.label.toLowerCase())
    .map((label) => label.split(",")[0].trim());

  return items.filter((item) => {
    if (intentCfg.resCom) {
      // Listings without a category count as residential (older data).
      const rc = (item.resCom ?? "").toUpperCase() || "RESIDENTIAL";
      if (rc !== intentCfg.resCom) return false;
    }

    if (wantedSubTypeIds.size || wantedSubTypeSlugs.size) {
      const slug = item.propertySubType?.slug ?? item.propertySubTypeSlug ?? undefined;
      const byId = item.propertySubTypeId != null && wantedSubTypeIds.has(item.propertySubTypeId);
      const bySlug = slug != null && wantedSubTypeSlugs.has(slug);
      // Finer picks such as "Co-working space" are sub-categories, not sub-types.
      const subCategory = item.propertySubCategory?.slug ?? item.propertySubCategorySlug ?? undefined;
      const bySubCategory = subCategory != null && wantedSubTypeSlugs.has(subCategory);
      let byKeyword = false;
      if (!byId && !bySlug && !bySubCategory) {
        const textCorpus = [item.title, item.propertySubTypeName, slug].filter(Boolean).join(" ").toLowerCase();
        for (const wanted of wantedSubTypeSlugs) {
          if (wanted === "office" && (textCorpus.includes("office") || textCorpus.includes("coworking"))) {
            byKeyword = true;
            break;
          }
          if (
            (wanted === "shop" || wanted === "retail" || wanted === "commercial-shops") &&
            (textCorpus.includes("shop") || textCorpus.includes("retail") || textCorpus.includes("showroom"))
          ) {
            byKeyword = true;
            break;
          }
        }
      }
      if (!byId && !bySlug && !bySubCategory && !byKeyword) return false;
    }

    if (refine.furnishing.length) {
      const f = (item.furnishing ?? "").toUpperCase();
      const matchesFurnishing = refine.furnishing.some((wanted) => {
        const w = wanted.toUpperCase();
        if (w === "FURNISHED") {
          return f === "FURNISHED" || f === "FULLY_FURNISHED";
        }
        if (w === "UNFURNISHED") {
          return f === "UNFURNISHED" || !f;
        }
        return f === w;
      });
      if (!matchesFurnishing) return false;
    }

    if (refine.postedAs.length) {
      const p = (item.postedAs ?? "").toUpperCase();
      const effectiveP = p || (item.ownerId ? "OWNER" : "");
      if (!refine.postedAs.includes(effectiveP)) return false;
    }

    if (refine.saleType?.length) {
      const st = (item.saleType ?? "").toUpperCase();
      if (!refine.saleType.includes(st)) return false;
    }

    if (refine.possessionStatus?.length) {
      const poss = (
        (item as any).possessionStatus ??
        (item as any).availabilityStatus ??
        ""
      ).toUpperCase();
      const titleDesc = `${item.title || ""} ${(item as any).description || ""}`.toLowerCase();

      const isUnderConstruction =
        poss.includes("UNDER_CONSTRUCTION") ||
        poss.includes("LAUNCH") ||
        titleDesc.includes("under construction") ||
        titleDesc.includes("new launch") ||
        titleDesc.includes("upcoming project");

      const isReadyToMove =
        poss.includes("READY") ||
        titleDesc.includes("ready to move") ||
        titleDesc.includes("immediate possession") ||
        (!isUnderConstruction && (item.listingType === "RENT" || item.listingType === "SELL" || !poss));

      const matchesPossession = refine.possessionStatus.some((wanted) => {
        if (wanted === "READY_TO_MOVE") return isReadyToMove;
        if (wanted === "UNDER_CONSTRUCTION") return isUnderConstruction;
        return poss.includes(wanted);
      });

      if (!matchesPossession) return false;
    }

    if (refine.bhkTypes?.length) {
      const beds = item.bedrooms;
      const titleDesc = `${item.title || ""} ${(item as any).description || ""}`.toLowerCase();

      const matchesBhk = refine.bhkTypes.some((wanted) => {
        if (wanted === "1 RK" || wanted === "Studio") {
          return beds === 0 || beds === 1 || titleDesc.includes("1 rk") || titleDesc.includes("1rk") || titleDesc.includes("studio");
        }
        if (wanted === "6+ BHK") {
          return beds != null && beds >= 6;
        }
        const numMatch = wanted.match(/(\d+(\.\d+)?)/);
        if (!numMatch) return false;
        const targetNum = parseFloat(numMatch[1]);
        if (beds == null) {
          const intNum = Math.floor(targetNum);
          return titleDesc.includes(`${intNum} bhk`) || titleDesc.includes(`${intNum}bhk`) || titleDesc.includes(`${intNum} bedroom`);
        }
        return beds === targetNum || (targetNum % 1 !== 0 && beds === Math.floor(targetNum));
      });

      if (!matchesBhk) return false;
    }

    if (refine.amenities?.length) {
      const rawAmenities = [
        ...((item as any).amenities || []),
        ...(((item as any).amenitiesRelation || []).map((r: any) => r.amenity?.name || r.amenity?.slug || "")),
      ].map((a: string) => String(a).toLowerCase().replace(/[^a-z0-9]/g, ""));

      const titleDesc = `${item.title || ""} ${(item as any).description || ""}`.toLowerCase();

      const amenityKeywords: Record<string, string[]> = {
        SECURITY: ["security", "cctv", "guard", "fire alarm", "securitypersonnel", "24x7 security"],
        POWER_BACKUP: ["power backup", "powerbackup", "generator", "inverter", "fullpowerbackup", "partialpowerbackup"],
        SWIMMING_POOL: ["swimming pool", "pool", "swimmingpool"],
        MARKET: ["market", "grocery", "attached market", "closetomarket", "shopping", "mall"],
        CLUBHOUSE: ["clubhouse", "club house", "community center", "clubhousecommunitycenter"],
        PARKING: ["parking", "visitor parking", "reserved parking", "visitorparking", "car parking", "garage"],
        CENTRAL_AC: ["central ac", "centrally air conditioned", "air conditioner", "ac", "air conditioned"],
        INTERCOM: ["intercom", "wifi", "internet", "connectivity"],
      };

      const allMatched = refine.amenities.every((wanted) => {
        const keywords = amenityKeywords[wanted] || [wanted.toLowerCase().replace(/_/g, " ")];
        const inAmenitiesList = rawAmenities.some((a) =>
          keywords.some((kw) => a.includes(kw.replace(/[^a-z0-9]/g, "")))
        );
        const inText = keywords.some((kw) => titleDesc.includes(kw));
        return inAmenitiesList || inText;
      });

      if (!allMatched) return false;
    }

    if (refine.gatedCommunity?.length && refine.gatedCommunity.includes("YES")) {
      const rawAmenities = [
        ...((item as any).amenities || []),
        ...(((item as any).amenitiesRelation || []).map((r: any) => r.amenity?.name || r.amenity?.slug || "")),
      ].map((a: string) => String(a).toLowerCase().replace(/[^a-z0-9]/g, ""));
      const titleDesc = `${item.title || ""} ${(item as any).description || ""}`.toLowerCase();
      const isGated =
        rawAmenities.some((a) => a.includes("gated")) ||
        titleDesc.includes("gated") ||
        titleDesc.includes("society") ||
        titleDesc.includes("township") ||
        titleDesc.includes("enclave") ||
        Boolean((item as any).societyOrProjectName);
      if (!isGated) return false;
    }

    if (refine.food?.length) {
      // If all food options are selected, accept all listings
      if (refine.food.length < 4) {
        const isIncludedWanted = refine.food.includes("INCLUDED");
        const isMessWanted = refine.food.includes("OPTIONAL_MESS");
        const isCookingWanted = refine.food.includes("SELF_COOKING");
        const isNoFoodWanted = refine.food.includes("NO_FOOD");

        const rawFoodOpt = ((item as any).foodOption ?? "").toUpperCase();
        const hasFoodIncluded = (item as any).foodIncluded === true || rawFoodOpt === "INCLUDED";
        const hasMess = rawFoodOpt === "OPTIONAL_MESS" || (item as any).messCharges != null;
        const hasSelfCooking = rawFoodOpt === "SELF_COOKING";
        const hasNoFood =
          rawFoodOpt === "NO_FOOD" ||
          ((item as any).foodIncluded === false && !rawFoodOpt && !hasMess && !hasSelfCooking);

        const desc = ((item as any).description ?? "").toLowerCase();
        const title = ((item as any).title ?? "").toLowerCase();
        const corpus = `${title} ${desc}`;

        const corpusHasIncluded =
          corpus.includes("meal") ||
          corpus.includes("food included") ||
          corpus.includes("breakfast") ||
          corpus.includes("dinner") ||
          corpus.includes("lunch");
        const corpusHasMess = corpus.includes("mess") || corpus.includes("tiffin");
        const corpusHasCooking =
          corpus.includes("cooking") || corpus.includes("kitchen") || corpus.includes("self cooking");
        const corpusHasNoFood =
          corpus.includes("no food") ||
          corpus.includes("without food") ||
          corpus.includes("food not included") ||
          corpus.includes("outside food") ||
          corpus.includes("room only");

        let matches = false;
        if (isIncludedWanted && (hasFoodIncluded || corpusHasIncluded)) {
          matches = true;
        }
        if (isMessWanted && (hasMess || corpusHasMess)) {
          matches = true;
        }
        if (isCookingWanted && (hasSelfCooking || corpusHasCooking)) {
          matches = true;
        }
        if (
          isNoFoodWanted &&
          (hasNoFood ||
            corpusHasNoFood ||
            (!hasFoodIncluded &&
              !hasMess &&
              !hasSelfCooking &&
              !rawFoodOpt &&
              !corpusHasIncluded &&
              !corpusHasMess &&
              !corpusHasCooking))
        ) {
          matches = true;
        }

        if (!matches) return false;
      }
    }

    if (refine.bathroomsMin != null && (item.bathrooms ?? 0) < refine.bathroomsMin) {
      return false;
    }

    const area = areaInSquareFeet(item, intent);
    if (refine.areaMin != null && (area == null || area < refine.areaMin)) return false;
    if (refine.areaMax != null && (area == null || area > refine.areaMax)) return false;

    if (localityNeedles.length > 0) {
      const hay = [item.locality, item.subLocality, item.cityName]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!localityNeedles.some((n) => hay.includes(n))) return false;
    }

    return true;
  });
}

export function areaInSquareFeet(item: RefinableItem, intent: IntentKey): number | undefined {
  const value = intent === "PLOT" ? item.plotArea : intent === "COMMERCIAL" ? item.builtUpArea ?? item.carpetArea : item.carpetArea;
  const unit = intent === "PLOT" ? item.plotAreaUnit : intent === "COMMERCIAL" && item.builtUpArea != null ? item.builtUpAreaUnit : item.carpetAreaUnit;
  const factors: Record<string, number> = { SQ_FT: 1, SQFT: 1, SQUARE_FEET: 1, SQ_M: 10.7639, SQM: 10.7639, SQUARE_METER: 10.7639, SQ_YD: 9, SQYD: 9, SQUARE_YARDS: 9, ACRE: 43560, ACRES: 43560, HECTARE: 107639 };
  const factor = factors[(unit ?? item.areaUnit ?? "SQ_FT").toUpperCase().replace(/[. ]/g, "")];
  return value != null && factor != null ? value * factor : undefined;
}

// --- summarising for chips / bar -------------------------------------

export function countActiveFilters(state: SearchState): number {
  const r = state.refine;
  let n = 0;
  if (state.priceMin != null || state.priceMax != null) n += 1;
  if (state.bedroomsMin != null) n += 1;
  n += r.subType.length;
  n += r.furnishing.length;
  n += r.postedAs.length;
  if (r.possessionStatus?.length) n += r.possessionStatus.length;
  if (r.saleType?.length) n += r.saleType.length;
  if (r.amenities?.length) n += r.amenities.length;
  if (r.gatedCommunity?.length) n += r.gatedCommunity.length;
  if (r.food?.length) n += r.food.length;
  if (r.bathroomsMin != null) n += 1;
  if (r.areaMin != null || r.areaMax != null) n += 1;
  
  if (state.intent === "COMMERCIAL" && state.transaction) n += 1;
  // All three modes selected is the default (no restriction).
  if (r.flatmateMode?.length && r.flatmateMode.length < FLATMATE_MODE_COUNT) n += r.flatmateMode.length;
  if (r.roomType?.length) n += r.roomType.length;
  if (r.gender?.length) n += r.gender.length;
  if (r.diet?.length) n += r.diet.length;
  if (r.lifestyle?.length) n += r.lifestyle.length;

  // Count bhkTypes, but avoid double counting if it's just mirroring bedroomsMin
  const mirroredBhk = state.bedroomsMin != null ? `${state.bedroomsMin} BHK` : null;
  const uniqueBhkTypes = (r.bhkTypes || []).filter(b => b !== mirroredBhk);
  n += uniqueBhkTypes.length;

  return n;
}

export type FilterChip = { id: string; label: string; remove: (s: SearchState) => SearchState };

/** Flat list of the currently-applied refinement filters, for the "applied" row. */
export function describeFilters(
  state: SearchState,
  labels: {
    subType?: (slug: string) => string;
    furnishing?: (v: string) => string;
    postedAs?: (v: string) => string;
    food?: (v: string) => string;
    money?: (v: number) => string;
  } = {},
): FilterChip[] {
  const chips: FilterChip[] = [];
  const money = labels.money ?? ((v: number) => formatMoney(v, DEFAULT_COUNTRY));

  state.localities.forEach((loc) => {
    chips.push({
      id: `loc:${loc.label}`,
      label: loc.label,
      remove: (s) => ({
        ...s,
        localities: s.localities.filter((l) => l.label !== loc.label),
      }),
    });
  });

  if (state.intent === "COMMERCIAL" && state.transaction) {
    chips.push({
      id: "transaction",
      label: state.transaction === "SELL" ? "Buy" : "Rent / Lease",
      remove: (s) => ({ ...s, transaction: undefined, priceMin: undefined, priceMax: undefined }),
    });
  }

  if (state.priceMin != null || state.priceMax != null) {
    const lo = state.priceMin != null ? money(state.priceMin) : "Any";
    const hi = state.priceMax != null ? money(state.priceMax) : "Any";
    chips.push({
      id: "budget",
      label: `${lo} – ${hi}`,
      remove: (s) => ({ ...s, priceMin: undefined, priceMax: undefined }),
    });
  }
  if (state.bedroomsMin != null) {
    const isMirrored = (state.refine.bhkTypes || []).includes(`${state.bedroomsMin} BHK`);
    if (!isMirrored) {
      chips.push({
        id: "bhk",
        label: `${state.bedroomsMin}+ BHK`,
        remove: (s) => ({ ...s, bedroomsMin: undefined }),
      });
    }
  }
  ((state.refine.flatmateMode?.length ?? 0) >= FLATMATE_MODE_COUNT ? [] : state.refine.flatmateMode || []).forEach((v) => {
    const labelMap: Record<string, string> = {
      HAVE_ROOM: "Room Available",
      NEED_ROOM: "Looking for Room",
    };
    chips.push({
      id: `mode:${v}`,
      label: labelMap[v] ?? v,
      remove: (s) => ({
        ...s,
        refine: { ...s.refine, flatmateMode: (s.refine.flatmateMode || []).filter((x) => x !== v) },
      }),
    });
  });
  (state.refine.roomType || []).forEach((v) => {
    chips.push({
      id: `roomType:${v}`,
      label: v,
      remove: (s) => ({
        ...s,
        refine: { ...s.refine, roomType: (s.refine.roomType || []).filter((x) => x !== v) },
      }),
    });
  });
  (state.refine.gender || []).forEach((v) => {
    chips.push({
      id: `gender:${v}`,
      label: v,
      remove: (s) => ({
        ...s,
        refine: { ...s.refine, gender: (s.refine.gender || []).filter((x) => x !== v) },
      }),
    });
  });
  (state.refine.diet || []).forEach((v) => {
    chips.push({
      id: `diet:${v}`,
      label: v,
      remove: (s) => ({
        ...s,
        refine: { ...s.refine, diet: (s.refine.diet || []).filter((x) => x !== v) },
      }),
    });
  });
  (state.refine.lifestyle || []).forEach((v) => {
    const labelMap: Record<string, string> = {
      PET_FRIENDLY: "Pet-friendly",
      NON_SMOKER: "Non-smoker",
      SMOKING_ALLOWED: "Smoking Allowed",
      DRINKING_ALLOWED: "Drinking Allowed",
    };
    chips.push({
      id: `lifestyle:${v}`,
      label: labelMap[v] ?? v,
      remove: (s) => ({
        ...s,
        refine: { ...s.refine, lifestyle: (s.refine.lifestyle || []).filter((x) => x !== v) },
      }),
    });
  });
  state.refine.subType.forEach((slug) => {
    chips.push({
      id: `subType:${slug}`,
      label: labels.subType?.(slug) ?? slug,
      remove: (s) => ({ ...s, refine: { ...s.refine, subType: s.refine.subType.filter((x) => x !== slug) } }),
    });
  });
  (state.refine.workspacePlan || []).forEach((v) => {
    chips.push({
      id: `wsPlan:${v}`,
      label: planTypeMeta(v).label,
      remove: (s) => ({ ...s, refine: { ...s.refine, workspacePlan: (s.refine.workspacePlan || []).filter((x) => x !== v) } }),
    });
  });
  (state.refine.teamSize || []).forEach((v) => {
    chips.push({
      id: `team:${v}`,
      label: `Team of ${v}+`,
      remove: (s) => ({ ...s, refine: { ...s.refine, teamSize: (s.refine.teamSize || []).filter((x) => x !== v) } }),
    });
  });
  if (state.refine.open24x7?.length) {
    chips.push({
      id: "open24x7",
      label: "Open 24×7",
      remove: (s) => ({ ...s, refine: { ...s.refine, open24x7: [] } }),
    });
  }
  state.refine.furnishing.forEach((v) => {
    chips.push({
      id: `furnishing:${v}`,
      label: labels.furnishing?.(v) ?? v,
      remove: (s) => ({ ...s, refine: { ...s.refine, furnishing: s.refine.furnishing.filter((x) => x !== v) } }),
    });
  });
  state.refine.postedAs.forEach((v) => {
    chips.push({
      id: `postedAs:${v}`,
      label: labels.postedAs?.(v) ?? v,
      remove: (s) => ({ ...s, refine: { ...s.refine, postedAs: s.refine.postedAs.filter((x) => x !== v) } }),
    });
  });
  (state.refine.food || []).forEach((v) => {
    const labelMap: Record<string, string> = {
      INCLUDED: "Meals Included",
      OPTIONAL_MESS: "Optional Mess",
      SELF_COOKING: "Self Cooking",
      NO_FOOD: "Without Food",
    };
    chips.push({
      id: `food:${v}`,
      label: labels.food?.(v) ?? labelMap[v] ?? v.replace(/_/g, " "),
      remove: (s) => ({ ...s, refine: { ...s.refine, food: (s.refine.food || []).filter((x) => x !== v) } }),
    });
  });
  (state.refine.saleType || []).forEach((v) => {
    chips.push({
      id: `saleType:${v}`,
      label: v === "NEW_BOOKING" ? "New booking" : "Resale",
      remove: (s) => ({ ...s, refine: { ...s.refine, saleType: (s.refine.saleType || []).filter((x) => x !== v) } }),
    });
  });
  (state.refine.possessionStatus || []).forEach((v) => {
    chips.push({
      id: `possession:${v}`,
      label: v === "READY_TO_MOVE" ? "Ready To Move" : "Under Construction",
      remove: (s) => ({ ...s, refine: { ...s.refine, possessionStatus: (s.refine.possessionStatus || []).filter((x) => x !== v) } }),
    });
  });
  (state.refine.bhkTypes || []).forEach((v) => {
    chips.push({
      id: `bhk:${v}`,
      label: v,
      remove: (s) => {
        const nextBhkTypes = (s.refine.bhkTypes || []).filter((x) => x !== v);
        const isAutoSynced = s.bedroomsMin != null && v === `${s.bedroomsMin} BHK`;
        return { 
          ...s, 
          bedroomsMin: isAutoSynced ? undefined : s.bedroomsMin,
          refine: { ...s.refine, bhkTypes: nextBhkTypes } 
        };
      }
    });
  });
  (state.refine.gatedCommunity || []).forEach((v) => {
    chips.push({
      id: "gatedCommunity",
      label: "Gated Society",
      remove: (s) => ({ ...s, refine: { ...s.refine, gatedCommunity: [] } }),
    });
  });
  (state.refine.amenities || []).forEach((v) => {
    chips.push({
      id: `amenity:${v}`,
      label: v.replace(/_/g, " "),
      remove: (s) => ({ ...s, refine: { ...s.refine, amenities: (s.refine.amenities || []).filter((x) => x !== v) } }),
    });
  });
  if (state.refine.bathroomsMin != null) {
    chips.push({
      id: "bath",
      label: `${state.refine.bathroomsMin}+ Bath`,
      remove: (s) => ({ ...s, refine: { ...s.refine, bathroomsMin: undefined } }),
    });
  }
  if (state.refine.areaMin != null || state.refine.areaMax != null) {
    const lo = state.refine.areaMin != null ? `${state.refine.areaMin}` : "Any";
    const hi = state.refine.areaMax != null ? `${state.refine.areaMax}` : "Any";
    chips.push({
      id: "area",
      label: `${lo} – ${hi} sq.ft`,
      remove: (s) => ({ ...s, refine: { ...s.refine, areaMin: undefined, areaMax: undefined } }),
    });
  }
  return chips;
}

export function applyFlatmateRefinements(
  items: FlatmateListing[],
  state: SearchState,
): FlatmateListing[] {
  const { refine, priceMin, priceMax } = state;

  return items.filter((item) => {
    // 1. Mode filter
    if (refine.flatmateMode?.length) {
      const itemMode = (item.mode as string) === "BUDDY_UP" ? "NEED_ROOM" : item.mode;
      if (!refine.flatmateMode.includes(itemMode)) return false;
    }

    // 2. Room Type filter
    if (refine.roomType?.length) {
      const roomType = (item.roomType || "").toLowerCase();
      const match = refine.roomType.some((rt) => {
        const needle = rt.toLowerCase();
        return roomType.includes(needle) || needle.includes(roomType);
      });
      if (!match) return false;
    }

    // 3. Gender preference filter
    if (refine.gender?.length) {
      const preferred = (item.preferredGenders || []).map((g) => g.toLowerCase());
      const profileGender = (item.profile?.gender || "").toLowerCase();
      const match = refine.gender.some((g) => {
        const needle = g.toLowerCase();
        if (needle.includes("any")) return true;
        const isFemaleWanted = needle.includes("female");
        const isMaleWanted = !isFemaleWanted && needle.includes("male");
        if (isFemaleWanted) {
          return preferred.some((p) => p.includes("female") || p.includes("any")) || profileGender === "female";
        }
        if (isMaleWanted) {
          return preferred.some((p) => (!p.includes("female") && p.includes("male")) || p.includes("any")) || profileGender === "male";
        }
        return preferred.includes(needle);
      });
      if (!match) return false;
    }

    // 4. Dietary preference filter
    if (refine.diet?.length) {
      const itemDiet = (item.preferredDiet || item.profile?.diet || "").toLowerCase();
      const match = refine.diet.some((d) => {
        const needle = d.toLowerCase();
        if (needle.includes("any")) return true;
        return itemDiet.includes(needle) || needle.includes(itemDiet);
      });
      if (!match) return false;
    }

    // 5. Lifestyle & House rules
    if (refine.lifestyle?.length) {
      for (const rule of refine.lifestyle) {
        if (rule === "PET_FRIENDLY" && !item.petsAllowed && !item.profile?.hasPets) return false;
        if (rule === "NON_SMOKER" && (item.smokingAllowed || item.profile?.smoking === "Yes")) return false;
        if (rule === "SMOKING_ALLOWED" && !item.smokingAllowed) return false;
        if (rule === "DRINKING_ALLOWED" && !item.drinkingAllowed && item.profile?.drinking === "No") return false;
      }
    }

    // 6. BHK filter
    if (refine.bhkTypes?.length) {
      const itemBhk = item.bhk ? `${item.bhk} BHK` : "";
      if (itemBhk) {
        const match = refine.bhkTypes.some((b) => b.includes(String(item.bhk)) || (b.includes("4+") && (item.bhk ?? 0) >= 4));
        if (!match) return false;
      }
    }

    // 7. Furnishing filter
    if (refine.furnishing?.length) {
      // Compare normalised values: "Semi-furnished" == "Semi-Furnished", but
      // "Unfurnished" must not match "Fully Furnished".
      const norm = (v: string) => v.toLowerCase().replace(/[^a-z]/g, "").replace(/^fully/, "");
      const f = norm(item.furnishing || "");
      const match = f !== "" && refine.furnishing.some((wanted) => norm(wanted) === f);
      if (!match) return false;
    }

    // 8. Budget / Price range
    if (priceMin != null || priceMax != null) {
      const min = priceMin ?? 0;
      const max = priceMax ?? Infinity;
      if (item.mode === "HAVE_ROOM") {
        if (item.rent != null && (item.rent < min || item.rent > max)) return false;
      } else {
        const itemMax = item.budgetMax ?? item.budgetMin ?? 0;
        const itemMin = item.budgetMin ?? 0;
        if (itemMax < min) return false;
        if (priceMax != null && itemMin > priceMax) return false;
      }
    }

    // 9. Locality filter (if selected)
    if (state.localities.length > 0) {
      const needles = state.localities.map((l) => l.label.toLowerCase());
      const hay = [item.locality, ...(item.preferredLocalities || []), item.title, item.cityName]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!needles.some((n) => hay.includes(n))) return false;
    }

    return true;
  });
}

export function clearAllFilters(state: SearchState): SearchState {
  return {
    ...state,
    priceMin: undefined,
    priceMax: undefined,
    bedroomsMin: undefined,
    transaction: undefined,
    refine: emptyRefine(),
  };
}

export function locationSummary(state: SearchState): string {
  const parts = [...state.localities.map((l) => l.label), state.q, state.cityName].filter(Boolean);
  if (!parts.length) return "Anywhere";
  if (parts.length <= 2) return parts.join(" · ");
  return `${parts[0]} +${parts.length - 1} more`;
}

/** A commercial search narrowed to co-working centres (the "Co-working space" type chip). */
export const isCoworkingSearch = (state: Pick<SearchState, "intent" | "refine">) =>
  state.intent === "COMMERCIAL" && state.refine.subType.includes(COWORKING_SUBCATEGORY_SLUG);
