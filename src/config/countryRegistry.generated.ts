// GENERATED from awasio-backend/src/config/countryRegistry.ts. Do not edit by hand:
// change the backend file, then run `npm run countries:sync` in awasio-backend.
// registry-sha256: 09e6e5c341fff580c5de83249f62535f42beced4a0b0092941400083eea3ace5

/**
 * Country registry: the MASTER copy. Everything that differs by country (money, phone,
 * address, legal rules, which products are open, SEO and tax) is read from here.
 * Adding a country = adding one entry to PROFILES.
 *
 * The backend owns this file. The frontend copy (awasio-frontend/src/config/countryRegistry.generated.ts)
 * is generated from it: edit here, then run `npm run countries:sync` in awasio-backend.
 * `npm run countries:seed` writes the database Country table from it.
 *
 * Keep this file free of imports so it can be copied as-is.
 * India ("IN") is the default everywhere, so existing data behaves exactly as before.
 */

export type CountryCode = "IN" | "NP" | "BD" | "LK" | "AE" | "AU" | "GB" | "SG" | "IE" | "NZ" | "MY" | "SA" | "QA" | "KW" | "OM" | "BH" | "US" | "CH" | "CA";

/** Products that can be switched on or off per country. */
export type CountryFeature =
  | "property"
  | "pg"
  | "flatmate"
  | "projects"
  | "advisors"
  | "interiors"
  | "construction"
  | "architect"
  | "pandit"
  | "stay"
  // India-only tools
  | "stampDuty"
  | "rentalAgreement"
  | "rentReceipt"
  | "homeLoans";

/** Payment gateways the backend can take money through (src/modules/billing/gateways). */
export type PaymentGatewayId = "cashfree" | "payu" | "razorpay"; // add an id here with its adapter in billing/gateways

export interface CountryProfile {
  code: CountryCode;
  name: string;
  flag: string;
  timeZone: string;
  money: {
    currency: string; // ISO 4217
    symbol: string;
    /** Intl locale used for digit grouping (en-IN groups as 12,34,567). */
    locale: string;
    /** "lakh" = short prices as L / Cr, "million" = K / M. */
    bigNumbers: "lakh" | "million";
    /** Homes are usually let by the year there: the rent form asks whether the rent is per year or per month. */
    yearlyRent?: boolean;
  };
  phone: {
    code: string; // "+91"
    /** Local mobile number without country code or leading trunk 0. */
    pattern: RegExp;
    example: string;
    digits: number;
  };
  address: {
    regionLabel: string; // State / Province / Division
    /** First-level regions for the listing forms. */
    regions?: string[];
    /** Region field label in forms ("State / Union Territory"); defaults to regionLabel. */
    formRegionLabel: string;
    /** Short form for placeholders ("State / UT"); defaults to regionLabel. */
    formRegionShort: string;
    /** "full": we hold every city (India, API + data files); "popular": only popularCities, typing others is allowed. */
    cityData: "full" | "popular";
    /** State and city must be picked from the lists (no free typing). */
    closedLists: boolean;
    postalLabel: string;
    postalPattern: RegExp;
    /** Postal code is mandatory where a form asks for it. */
    postalRequired: boolean;
    /** Digits only (numeric keypad); otherwise letters are upper-cased. */
    postalNumeric: boolean;
    postalMaxLength: number;
    /** Placeholder example, e.g. "201301". */
    postalExample?: string;
  };
  legal: {
    /** RERA fields in the listing form (India only). */
    rera: boolean;
    /**
     * Property ads must say who is advertising: agents give their licence number, everyone else confirms they own
     * the property or may advertise it, and the government ad permit number can be added. Off unless set.
     */
    advertiserProof: boolean;
    /** The rental agreement wizard has a jurisdiction pack for this country. */
    rentalAgreement: boolean;
    /** Rental agreements this long (months) or longer need registration; null = no such rule shown. */
    rentalRegistrationMonths: number | null;
  };
  features: Record<CountryFeature, boolean>;
  seo: {
    /** URL prefix for country pages ("" = no prefix; India keeps its existing URLs). */
    urlPrefix: string;
    hreflang: string;
    /** City pages fall back to this when the visitor has not picked one. */
    defaultCity: string;
    /** Shown first in city pickers (India keeps its API-driven list). */
    popularCities: string[];
    /** Open Graph locale ("en_IN"). */
    ogLocale: string;
    /** Word for postal code in page titles and descriptions. */
    postalWord: string;
    /** false = none of the country's pages are listed in the sitemaps (the pages themselves stay). */
    sitemap: boolean;
  };
  payments: {
    /** Name of the sales tax shown on invoices; null where there is none. */
    taxLabel: string | null;
    /** UPI is offered as a payment method. */
    upi: boolean;
    /**
     * Payment gateways that take money in this country, in order of preference. Checkout uses the
     * first one that is set up on the server (keys present) and accepts the price's currency.
     * Empty: buying is switched off in this country.
     */
    gateways: PaymentGatewayId[];
    /**
     * Plan prices where an admin has not set this country's own price (PlanPrice rows always win):
     * "convert" = the Indian price at today's exchange rate x markup, rounded to a clean local price
     * (markup 1.5 = 50% dearer than India); "hide" = paid plans are not offered here.
     * India's own plan prices are the base and are never converted.
     */
    planPricing: {
      whenNotSet: "convert" | "hide";
      markup: number;
      /** Show and charge this country's prices, in its currency (Kuwait pays the UAE price in AED). A price an admin set for the country itself still wins. */
      sameAs?: CountryCode;
    };
  };
  /** Words the listing forms use in this country (see ListingWording). */
  listing: ListingWording;
}

/**
 * Listing-form wording for a country. The forms are written in Indian English; a country only lists what
 * reads differently there, so India (preset "local") has no overrides and shows today's text exactly.
 *
 * text keys:
 *   "<fieldId>=<optionValue>"  an option's label, e.g. "details.bedrooms=2" -> "2 Bed"
 *   "name=<subTypeSlug>"       the property-type name used in titles, e.g. "name=storage" -> "Warehouse"
 *   "term.<word>"              a word used when building text, e.g. "term.bedroomUnit" -> "Bed"
 *   "label=<exact text>"       a shown word outside the form (filters, cards, pages), e.g. "label=Godown" -> "Warehouse"
 *   any other key              the exact form text it replaces (a label, placeholder or help line)
 * hidden (what is not asked in that country; a value already saved on a listing always stays visible):
 *   "<fieldId>=<optionValue>"  one option of a question, e.g. "details.otherRooms=POOJA_ROOM"
 *   "field=<fieldId or key>"   a whole question, e.g. "field=amenities.approvedBy" (amenity groups use their key,
 *                              e.g. "field=amenities.powerBackup")
 *   "section=<sectionId>"      a whole section of the form
 *   "search=<filterKey>"       a whole search filter, e.g. "search=gatedCommunity"
 *   "search=<filterKey>=<value>" one search filter option, e.g. "search=amenities=POWER_BACKUP"
 * Result cards and the property page reword their labels with the same "label=<exact text>" keys.
 *
 * A country = one preset + any packs (in order) + its own text / hidden on top. Packs are reusable sets,
 * so a new country usually needs one line, e.g. listing: { packs: ["no-india-questions"] }.
 */
export interface ListingWording {
  preset: ListingPreset;
  text: Record<string, string>;
  hidden: string[];
}

/** Ready-made wording sets; a country picks one and may add its own overrides on top. */
export type ListingPreset = "local" | "international";

const BEDS: Record<string, string> = {
  "details.bedrooms=1": "1 Bed / Studio",
  "details.bedrooms=2": "2 Bed",
  "details.bedrooms=3": "3 Bed",
  "details.bedrooms=4": "4 Bed",
  "details.bedrooms=5": "5 Bed",
  "details.bedrooms=6": "6+ Bed",
};

export const LISTING_PRESETS: Record<ListingPreset, Omit<ListingWording, "preset">> = {
  local: { text: {}, hidden: [] },
  international: {
    text: {
      "context.listingType=PG": "Room / Shared housing",
      "context.propertySubTypeSlug=independent-house-villa": "House / Villa",
      "context.propertySubTypeSlug=1rk-studio-apartment": "Studio",
      "context.propertySubTypeSlug=serviced-apartment": "Serviced apartment",
      "context.propertySubTypeSlug=storage": "Warehouse",
      "name=independent-house-villa": "House / Villa",
      "name=independent-builder-floor": "Floor / Unit",
      "name=1rk-studio-apartment": "Studio",
      "name=serviced-apartment": "Serviced Apartment",
      "name=storage": "Warehouse",
      "term.bedroomUnit": "Bed",
      ...BEDS,
      // Shown words on search filters, result cards and listing pages ("label=<exact text>").
      "label=1 RK": "Studio",
      "label=1RK": "Studio",
      "label=1 RK / Studio": "Studio",
      "label=1 Room-Kitchen (1 RK / Studio)": "Studio",
      "label=Godown": "Warehouse",
      "label=Warehouse / Godown": "Warehouse",
      "label=Own House / Personal Home (Kothi / Villa)": "House / Villa",
      "label=Builder Floor": "Floor / Unit",
      "label=Builder Floor / Separate Floor": "Floor / Unit",
      "label=Furnished / Serviced Flat": "Serviced Apartment",
      "label=PG / Hostel / Lodge": "Room / Shared housing",
      "label=Bedrooms (BHK)": "Bedrooms",
      "PG / Hostel / Lodge Accommodation Details": "Room / Shared housing details",
      // "Carpet area" is an Indian legal term; the saved field is the same.
      "Carpet area": "Indoor area",
      "Carpet + walls and balconies": "Indoor area + walls and balconies",
      "label=Carpet area": "Indoor area",
      "label=Room / Carpet area": "Room / indoor area",
      "details.otherRooms=POOJA_ROOM": "Prayer room",
      "label=Pooja Room": "Prayer room",
      "label=Servant Room": "Maid's room",
      "details.otherRooms=SERVANT_ROOM": "Maid's room",
      "e.g. Spacious 3 BHK Apartment in Green View Residency, Koramangala": "e.g. Spacious 3 Bed Apartment in Green View Residency, Downtown",
      "Expected price (e.g. 50,00,000)": "Expected price (e.g. 500,000)",
      "Monthly rent (e.g. 25,000)": "Monthly rent (e.g. 2,500)",
      "Rent per bed / month (e.g. 5,000)": "Rent per bed / month (e.g. 800)",
      "Monthly room rent (e.g. 4,000)": "Monthly room rent (e.g. 1,200)",
    },
    hidden: [
      "context.propertySubTypeSlug=independent-builder-floor",
      "field=amenities.approvedBy", // DDA, MCD, NDMC, RERA: Indian authorities
    ],
  },
};

/**
 * Reusable sets on top of a preset. Add a pack here once; any country switches it on by name.
 *   no-india-questions  questions and options that only make sense in India (authorities, Vaastu, power backup…)
 *   us-terms            US words (single-family home, condo, HOA fee, lot size, elevator…)
 */
export type ListingPack = "no-india-questions" | "us-terms";

export const LISTING_PACKS: Record<ListingPack, Omit<ListingWording, "preset">> = {
  "no-india-questions": {
    text: {},
    hidden: [
      // Whole questions
      "field=amenities.approvedBy",
      "field=details.widthOfFacingRoad",
      "field=details.propertyFacing",
      "field=details.carpetArea",
      "field=details.superBuiltUpArea",
      "field=amenities.powerBackup",
      "field=amenities.waterSupply",
      "field=pricing.taxAndGovtExcluded",
      "field=amenities.fireNoc",
      "field=amenities.boundaryWall",
      "field=availability.constructionType",
      "field=details.kitchenType",
      // Single options
      "details.otherRooms=POOJA_ROOM",
      "details.otherRooms=SERVANT_ROOM",
      "amenities.ownershipType=CO_OPERATIVE",
      "amenities.ownershipType=POWER_OF_ATTORNEY",
      "amenities.amenityIds=feng-shui-vaastu-compliant",
      "amenities.amenityIds=separate-entry-servant-room",
      "amenities.amenityIds=no-open-drainage-around",
      "amenities.amenityIds=low-density-society",
      // Search filters
      "search=amenities=POWER_BACKUP",
      "search=subType=independent-builder-floor",
      "amenities.amenityIds=mosaic-flooring",
    ],
  },
  "us-terms": {
    text: {
      // Property types (form choices, titles, and shown words on cards / filters / pages)
      "context.propertySubTypeSlug=independent-house-villa": "Single-family home",
      "context.propertySubTypeSlug=apartment": "Condo / Apartment",
      "context.propertySubTypeSlug=plot-land-res": "Land / Lot",
      "context.propertySubTypeSlug=farmhouse": "Farm / Ranch",
      "context.propertySubTypeSlug=serviced-apartment": "Furnished rental",
      "name=independent-house-villa": "Single-Family Home",
      "name=apartment": "Condo / Apartment",
      "name=plot-land-res": "Land / Lot",
      "name=farmhouse": "Farm / Ranch",
      "name=serviced-apartment": "Furnished Rental",
      "label=Own House / Personal Home (Kothi / Villa)": "Single-family home",
      "label=Flat / Apartment": "Condo / Apartment",
      "label=Plot / Residential Land": "Land / Lot",
      "label=Farmhouse / Farm Home": "Farm / Ranch",
      "label=Furnished / Serviced Flat": "Furnished rental",
      // Questions
      "Maintenance ({currency})": "HOA fee ({currency})",
      "Built-up area": "Living area",
      "Plot area": "Lot size",
      "Brokerage details": "Agent commission",
      "Brokerage terms": "Commission terms",
      "Age of property": "Property age",
      "Possession by": "Closing / move-in by",
      "Lift in the building": "Elevator in the building",
      "Property on floor": "Floor / unit level",
      "Society & building": "Community & building",
      "amenities.amenityIds=in-gated-society": "Gated community",
      // Search filters, result cards and the property page ("label=<exact text>")
      "label=Independent House": "Single-family home",
      "label=Farmhouse": "Farm / Ranch",
      "label=Plot / Land": "Land / Lot",
      "label=New booking": "New construction",
      "label=In a gated society": "Gated community",
      "label=Maintenance": "HOA fee",
      "label=Maintenance period": "HOA billing",
      "label=Lift": "Elevator",
      "label=Possession by": "Closing / move-in by",
      "label=Built-up area": "Living area",
      "label=Plot area": "Lot size",
      "label=Brokerage": "Agent commission",
      // Search page headings
      "label=Flats, Houses & Builder Floors for Sale": "Homes for Sale",
      "label=Flats & Houses for Rent": "Homes for Rent",
      "label=PG & Co-Living Spaces": "Rooms & Shared Housing",
      "label=Flatmates & Shared Homes": "Roommates & Shared Homes",
      "label=Plots & Land": "Land & Lots",
    },
    hidden: [],
  },
};

type ListingSettings = { preset?: ListingPreset; packs?: ListingPack[]; text?: Record<string, string>; hidden?: string[] };

/** The preset, then each pack in order, then the country's own text / hidden. */
function listingWording(w?: ListingSettings): ListingWording {
  const preset = w?.preset ?? "international";
  const layers = [LISTING_PRESETS[preset], ...(w?.packs ?? []).map((p) => LISTING_PACKS[p]), { text: w?.text ?? {}, hidden: w?.hidden ?? [] }];
  return {
    preset,
    text: Object.assign({}, ...layers.map((l) => l.text)),
    hidden: [...new Set(layers.flatMap((l) => l.hidden))],
  };
}

/** What each entry below writes: the fields with a default may be left out. */
type CountryEntry = Omit<CountryProfile, "address" | "legal" | "seo" | "payments" | "listing"> & {
  /** Listing wording: the "international" preset unless set. */
  listing?: ListingSettings;
  address: Omit<CountryProfile["address"], "formRegionLabel" | "formRegionShort" | "cityData" | "closedLists" | "postalRequired" | "postalNumeric" | "postalMaxLength"> &
    Partial<CountryProfile["address"]>;
  legal: Omit<CountryProfile["legal"], "rentalRegistrationMonths" | "advertiserProof"> & Partial<CountryProfile["legal"]>;
  seo: Omit<CountryProfile["seo"], "ogLocale" | "postalWord" | "sitemap"> & Partial<CountryProfile["seo"]>;
  payments: Omit<CountryProfile["payments"], "upi" | "gateways" | "planPricing"> & Partial<CountryProfile["payments"]>;
};

/** Canadian NANP area codes (CRTC, 2026). +1 numbers with these belong to Canada, all others to the US. */
const CA_AREA_CODES = "204|226|236|249|250|257|263|289|306|343|354|365|367|368|382|387|403|416|418|428|431|437|438|450|460|468|474|506|514|519|548|579|581|584|587|600|604|613|622|639|647|672|683|705|709|742|753|778|780|782|807|819|825|867|873|879|902|905|942";

function withDefaults(e: CountryEntry): CountryProfile {
  return {
    ...e,
    address: {
      formRegionLabel: e.address.regionLabel,
      formRegionShort: e.address.regionLabel,
      cityData: "popular",
      closedLists: false,
      postalRequired: false,
      postalNumeric: false,
      postalMaxLength: 10,
      ...e.address,
    },
    legal: { rentalRegistrationMonths: null, advertiserProof: false, ...e.legal },
    seo: { ogLocale: "en", postalWord: "Postcode", sitemap: true, ...e.seo },
    payments: { upi: false, gateways: [], planPricing: DEFAULT_PLAN_PRICING, ...e.payments },
    listing: listingWording(e.listing),
  };
}

/** Every product is open in every country today; switch one off here to close it. */
const ALL_FEATURES: Record<CountryFeature, boolean> = {
  property: true,
  pg: true,
  flatmate: true,
  projects: true,
  advisors: true,
  interiors: true,
  construction: true,
  architect: true,
  pandit: true,
  stay: true,
  stampDuty: true,
  rentalAgreement: true,
  rentReceipt: true,
  homeLoans: true,
};

/** Every feature except the ones named: a country lists only what it leaves out. */
const allBut = (...off: CountryFeature[]): Record<CountryFeature, boolean> =>
  Object.fromEntries(Object.keys(ALL_FEATURES).map((k) => [k, !off.includes(k as CountryFeature)])) as Record<CountryFeature, boolean>;

/**
 * Ready-made feature sets (what each country offers on the site). Switch one feature for one
 * country with allBut(...) or by spreading a set: { ...FEATURE_SETS.world, pandit: true }.
 *   all              everything (India)
 *   propertyOnly     property listings (buy, rent, PG / rooms), flatmates, new projects and hotels / stays
 *   propertyPlus     propertyOnly + interior designers (countries that already have those listings)
 *   southAsia        no pandit / vastu
 *   world            no pandit / vastu and no India-only tools (stamp duty, rental agreement, rent receipt, home loans)
 */
const onlyThese = (...on: CountryFeature[]): Record<CountryFeature, boolean> =>
  Object.fromEntries(Object.keys(ALL_FEATURES).map((k) => [k, on.includes(k as CountryFeature)])) as Record<CountryFeature, boolean>;

export const FEATURE_SETS = {
  all: ALL_FEATURES,
  propertyOnly: onlyThese("property", "pg", "flatmate", "projects", "stay"),
  propertyPlus: onlyThese("property", "pg", "flatmate", "projects", "stay", "interiors"),
  southAsia: allBut("pandit"),
  world: allBut("pandit", "stampDuty", "rentalAgreement", "rentReceipt", "homeLoans"),
} satisfies Record<string, Record<CountryFeature, boolean>>;

export const DEFAULT_COUNTRY: CountryCode = "IN";

/** Outside India, until a country gets its own prices: Indian price converted at today's rate. */
const DEFAULT_PLAN_PRICING: CountryProfile["payments"]["planPricing"] = { whenNotSet: "convert", markup: 1 };

const ENTRIES: Record<CountryCode, CountryEntry> = {
  IN: {
    code: "IN",
    name: "India",
    flag: "🇮🇳",
    timeZone: "Asia/Kolkata",
    money: { currency: "INR", symbol: "₹", locale: "en-IN", bigNumbers: "lakh" },
    phone: { code: "+91", pattern: /^[6-9]\d{9}$/, example: "98765 43210", digits: 10 },
    address: {
      regionLabel: "State",
      regions: ["Andaman and Nicobar Islands", "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chandigarh", "Chhattisgarh", "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jammu and Kashmir", "Jharkhand", "Karnataka", "Kerala", "Ladakh", "Lakshadweep", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Puducherry", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal"],
      formRegionLabel: "State / Union Territory",
      formRegionShort: "State / UT",
      cityData: "full",
      closedLists: true,
      postalLabel: "Pincode",
      postalPattern: /^\d{6}$/,
      postalRequired: true,
      postalNumeric: true,
      postalMaxLength: 6,
      postalExample: "201301",
    },
    legal: { rera: true, rentalAgreement: true, rentalRegistrationMonths: 12 },
    listing: { preset: "local" },
    features: FEATURE_SETS.all,
    seo: { urlPrefix: "", hreflang: "en-IN", defaultCity: "New Delhi", popularCities: [], ogLocale: "en_IN", postalWord: "Pincode" },
    payments: { taxLabel: "GST", upi: true, gateways: ["cashfree", "payu", "razorpay"] },
  },
  NP: {
    code: "NP",
    name: "Nepal",
    flag: "🇳🇵",
    timeZone: "Asia/Kathmandu",
    money: { currency: "NPR", symbol: "Rs.", locale: "en-IN", bigNumbers: "lakh" },
    phone: { code: "+977", pattern: /^9[678]\d{8}$/, example: "98012 34567", digits: 10 },
    address: {
      regionLabel: "Province",
      regions: ["Koshi","Madhesh","Bagmati","Gandaki","Lumbini","Karnali","Sudurpashchim"],
      postalLabel: "Postal code",
      postalPattern: /^\d{5}$/,
    },
    legal: { rera: false, rentalAgreement: true },
    features: FEATURE_SETS.world,
    seo: { urlPrefix: "np", hreflang: "en-NP", defaultCity: "Kathmandu", popularCities: ["Kathmandu","Lalitpur","Bhaktapur","Pokhara","Biratnagar","Bharatpur","Butwal","Birgunj"] },
    payments: { taxLabel: "VAT", gateways: ["razorpay"], planPricing: { whenNotSet: "convert", markup: 1.5 } },
  },
  BD: {
    code: "BD",
    name: "Bangladesh",
    flag: "🇧🇩",
    timeZone: "Asia/Dhaka",
    money: { currency: "BDT", symbol: "৳", locale: "en-IN", bigNumbers: "lakh" },
    phone: { code: "+880", pattern: /^1[3-9]\d{8}$/, example: "1712 345678", digits: 10 },
    address: {
      regionLabel: "Division",
      regions: ["Barishal Division","Chattogram Division","Dhaka Division","Khulna Division","Mymensingh Division","Rajshahi Division","Rangpur Division","Sylhet Division"],
      postalLabel: "Postal code",
      postalPattern: /^\d{4}$/,
    },
    legal: { rera: false, rentalAgreement: true },
    features: FEATURE_SETS.world,
    seo: { urlPrefix: "bd", hreflang: "en-BD", defaultCity: "Dhaka", popularCities: ["Dhaka","Chattogram","Khulna","Rajshahi","Sylhet","Gazipur","Narayanganj","Cumilla"] },
    payments: { taxLabel: "VAT", gateways: ["razorpay"], planPricing: { whenNotSet: "convert", markup: 1.5 } },
  },
  LK: {
    code: "LK",
    name: "Sri Lanka",
    flag: "🇱🇰",
    timeZone: "Asia/Colombo",
    money: { currency: "LKR", symbol: "Rs.", locale: "en-US", bigNumbers: "million" },
    phone: { code: "+94", pattern: /^7\d{8}$/, example: "71 234 5678", digits: 9 },
    address: {
      regionLabel: "Province",
      regions: ["Western Province","Central Province","Southern Province","Northern Province","Eastern Province","North Western Province","North Central Province","Uva Province","Sabaragamuwa Province"],
      postalLabel: "Postal code",
      postalPattern: /^\d{5}$/,
    },
    legal: { rera: false, rentalAgreement: true },
    features: FEATURE_SETS.world,
    seo: { urlPrefix: "lk", hreflang: "en-LK", defaultCity: "Colombo", popularCities: ["Colombo","Negombo","Kandy","Galle","Moratuwa","Dehiwala-Mount Lavinia","Jaffna","Kurunegala"] },
    payments: { taxLabel: "VAT", gateways: ["razorpay"], planPricing: { whenNotSet: "convert", markup: 1.5 } },
  },
  AE: {
    code: "AE",
    name: "United Arab Emirates",
    flag: "🇦🇪",
    timeZone: "Asia/Dubai",
    money: { currency: "AED", symbol: "AED", locale: "en-AE", bigNumbers: "million", yearlyRent: true },
    phone: { code: "+971", pattern: /^5[024568]\d{7}$/, example: "50 123 4567", digits: 9 },
    address: {
      regionLabel: "Emirate",
      regions: ["Abu Dhabi","Dubai","Sharjah","Ajman","Umm al-Quwain","Ras al-Khaimah","Fujairah"],
      postalLabel: "PO Box",
      postalPattern: /^\d{0,6}$/,
    },
    legal: { rera: false, rentalAgreement: true, advertiserProof: true },
    listing: { text: { "Monthly rent ({currency})": "Rent ({currency})", "Monthly rent (e.g. 25,000)": "Rent (e.g. 60,000)" } },
    features: FEATURE_SETS.world,
    seo: { urlPrefix: "ae", hreflang: "en-AE", defaultCity: "Dubai", popularCities: ["Dubai","Abu Dhabi","Sharjah","Ajman","Al Ain","Ras al-Khaimah","Fujairah"] },
    payments: { taxLabel: "VAT", gateways: ["razorpay"], planPricing: { whenNotSet: "convert", markup: 3 } },
  },
  AU: {
    code: "AU",
    name: "Australia",
    flag: "🇦🇺",
    timeZone: "Australia/Sydney",
    money: { currency: "AUD", symbol: "A$", locale: "en-AU", bigNumbers: "million" },
    phone: { code: "+61", pattern: /^4\d{8}$/, example: "412 345 678", digits: 9 },
    address: {
      regionLabel: "State",
      regions: ["New South Wales","Victoria","Queensland","Western Australia","South Australia","Tasmania","Australian Capital Territory","Northern Territory"],
      postalLabel: "Postcode",
      postalPattern: /^\d{4}$/,
    },
    legal: { rera: false, rentalAgreement: true },
    features: FEATURE_SETS.world,
    seo: { urlPrefix: "au", hreflang: "en-AU", defaultCity: "Sydney", popularCities: ["Sydney","Melbourne","Brisbane","Perth","Adelaide","Gold Coast","Canberra"] },
    payments: { taxLabel: "GST", gateways: ["razorpay"], planPricing: { whenNotSet: "convert", markup: 5 } },
  },
  GB: {
    code: "GB",
    name: "United Kingdom",
    flag: "🇬🇧",
    timeZone: "Europe/London",
    money: { currency: "GBP", symbol: "£", locale: "en-GB", bigNumbers: "million" },
    phone: { code: "+44", pattern: /^7\d{9}$/, example: "7400 123456", digits: 10 },
    address: {
      regionLabel: "Nation",
      regions: ["England","Scotland","Wales","Northern Ireland"],
      postalLabel: "Postcode",
      postalPattern: /^[A-Za-z]{1,2}\d[A-Za-z\d]?( ?\d[A-Za-z]{2})?$/,
    },
    legal: { rera: false, rentalAgreement: true },
    features: FEATURE_SETS.world,
    seo: { urlPrefix: "uk", hreflang: "en-GB", defaultCity: "London", popularCities: ["London","Manchester","Birmingham","Leeds","Glasgow","Edinburgh","Bristol","Leicester"], ogLocale: "en_GB" },
    payments: { taxLabel: "VAT", gateways: ["razorpay"], planPricing: { whenNotSet: "convert", markup: 25 } },
  },
  SG: {
    code: "SG",
    name: "Singapore",
    flag: "🇸🇬",
    timeZone: "Asia/Singapore",
    money: { currency: "SGD", symbol: "S$", locale: "en-SG", bigNumbers: "million" },
    phone: { code: "+65", pattern: /^[89]\d{7}$/, example: "8123 4567", digits: 8 },
    address: {
      regionLabel: "Region",
      regions: ["Central Region","East Region","North Region","North-east Region","West Region"],
      postalLabel: "Postal code",
      postalPattern: /^\d{6}$/,
    },
    legal: { rera: false, rentalAgreement: true },
    features: FEATURE_SETS.world,
    seo: { urlPrefix: "sg", hreflang: "en-SG", defaultCity: "Singapore", popularCities: ["Singapore"] },
    payments: { taxLabel: "GST", gateways: ["razorpay"], planPricing: { whenNotSet: "convert", markup: 5 } },
  },
  IE: {
    code: "IE",
    name: "Ireland",
    flag: "🇮🇪",
    timeZone: "Europe/Dublin",
    money: { currency: "EUR", symbol: "€", locale: "en-IE", bigNumbers: "million" },
    phone: { code: "+353", pattern: /^8[35-9]\d{7}$/, example: "85 123 4567", digits: 9 },
    address: {
      regionLabel: "County",
      regions: ["County Carlow","County Cavan","County Clare","County Cork","County Donegal","County Dublin","County Galway","County Kerry","County Kildare","County Kilkenny","County Laois","County Leitrim","County Limerick","County Longford","County Louth","County Mayo","County Meath","County Monaghan","County Offaly","County Roscommon","County Sligo","County Tipperary","County Waterford","County Westmeath","County Wexford","County Wicklow"],
      postalLabel: "Eircode",
      postalPattern: /^[A-Za-z]\d[\dWw] ?[A-Za-z\d]{4}$/,
    },
    legal: { rera: false, rentalAgreement: true },
    features: FEATURE_SETS.world,
    seo: { urlPrefix: "ie", hreflang: "en-IE", defaultCity: "Dublin", popularCities: ["Dublin","Cork","Galway","Limerick","Waterford"] },
    payments: { taxLabel: "VAT", gateways: ["razorpay"], planPricing: { whenNotSet: "convert", markup: 5 } },
  },
  NZ: {
    code: "NZ",
    name: "New Zealand",
    flag: "🇳🇿",
    timeZone: "Pacific/Auckland",
    money: { currency: "NZD", symbol: "NZ$", locale: "en-NZ", bigNumbers: "million" },
    phone: { code: "+64", pattern: /^2\d{7,9}$/, example: "21 123 4567", digits: 9 },
    address: {
      regionLabel: "Region",
      regions: ["Auckland","Bay of Plenty","Canterbury","Chatham Islands","Gisborne","Hawke's Bay","Manawatū-Whanganui","Marlborough","Nelson","Northland","Otago","Southland","Taranaki","Tasman","Waikato","Wellington","West Coast"],
      postalLabel: "Postcode",
      postalPattern: /^\d{4}$/,
    },
    legal: { rera: false, rentalAgreement: true },
    features: FEATURE_SETS.world,
    seo: { urlPrefix: "nz", hreflang: "en-NZ", defaultCity: "Auckland", popularCities: ["Auckland","Wellington","Christchurch","Hamilton","Tauranga","Dunedin"] },
    payments: { taxLabel: "GST", gateways: ["razorpay"], planPricing: { whenNotSet: "convert", markup: 5 } },
  },
  MY: {
    code: "MY",
    name: "Malaysia",
    flag: "🇲🇾",
    timeZone: "Asia/Kuala_Lumpur",
    money: { currency: "MYR", symbol: "RM", locale: "en-MY", bigNumbers: "million" },
    phone: { code: "+60", pattern: /^1\d{8,9}$/, example: "12 345 6789", digits: 10 },
    address: {
      regionLabel: "State",
      regions: ["Johor","Kedah","Kelantan","Kuala Lumpur","Labuan","Melaka","Negeri Sembilan","Pahang","Penang","Perak","Perlis","Putrajaya","Sabah","Sarawak","Selangor","Terengganu"],
      postalLabel: "Postcode",
      postalPattern: /^\d{5}$/,
    },
    legal: { rera: false, rentalAgreement: false },
    features: FEATURE_SETS.world,
    seo: { urlPrefix: "my", hreflang: "en-MY", defaultCity: "Kuala Lumpur", popularCities: ["Kuala Lumpur","Johor Bahru","George Town","Petaling Jaya","Shah Alam","Ipoh","Kota Kinabalu","Kuching"] },
    payments: { taxLabel: "SST", gateways: ["razorpay"], planPricing: { whenNotSet: "convert", markup: 3 } },
  },
  SA: {
    code: "SA",
    name: "Saudi Arabia",
    flag: "🇸🇦",
    timeZone: "Asia/Riyadh",
    money: { currency: "SAR", symbol: "SAR", locale: "en-SA", bigNumbers: "million" },
    phone: { code: "+966", pattern: /^5\d{8}$/, example: "50 123 4567", digits: 9 },
    address: {
      regionLabel: "Region",
      regions: ["Al Jawf","Al-Bahah","Al-Qassim","Asir","Eastern","Ha'il","Jazan","Makkah","Medina","Najran","Northern Borders","Riyadh","Tabuk"],
      postalLabel: "Postal code",
      postalPattern: /^\d{5}$/,
    },
    legal: { rera: false, rentalAgreement: false },
    // Saudi property ads need a government ad licence and a licensed platform, so homes, rooms and projects are closed.
    features: { ...FEATURE_SETS.world, property: false, pg: false, flatmate: false, projects: false },
    seo: { urlPrefix: "sa", hreflang: "en-SA", defaultCity: "Riyadh", popularCities: ["Riyadh","Jeddah","Dammam","Mecca","Medina","Khobar","Dhahran"], sitemap: false },
    // No gateway on purpose: property, room and project ads are switched off here, so nothing is sold.
    payments: { taxLabel: "VAT", planPricing: { whenNotSet: "convert", markup: 3 } },
  },
  QA: {
    code: "QA",
    name: "Qatar",
    flag: "🇶🇦",
    timeZone: "Asia/Qatar",
    money: { currency: "QAR", symbol: "QAR", locale: "en-QA", bigNumbers: "million" },
    phone: { code: "+974", pattern: /^[3567]\d{7}$/, example: "5512 3456", digits: 8 },
    address: {
      regionLabel: "Municipality",
      regions: ["Al Khor and Al Thakhira","Al Rayyan","Al Shahaniya","Al Wakrah","Al-Daayen","Ash Shamal","Doha","Umm Salal"],
      postalLabel: "PO Box",
      postalPattern: /^\d{0,6}$/,
    },
    legal: { rera: false, rentalAgreement: false },
    features: FEATURE_SETS.world,
    seo: { urlPrefix: "qa", hreflang: "en-QA", defaultCity: "Doha", popularCities: ["Doha","Al Wakrah","Al Rayyan","Lusail"] },
    payments: { taxLabel: null, gateways: ["razorpay"], planPricing: { whenNotSet: "convert", markup: 3 } },
  },
  KW: {
    code: "KW",
    name: "Kuwait",
    flag: "🇰🇼",
    timeZone: "Asia/Kuwait",
    money: { currency: "KWD", symbol: "KWD", locale: "en-KW", bigNumbers: "million" },
    phone: { code: "+965", pattern: /^[569]\d{7}$/, example: "5012 3456", digits: 8 },
    address: {
      regionLabel: "Governorate",
      regions: ["Ahmadi","Capital","Farwaniya","Hawalli","Jahra","Mubarak al-Kabir"],
      postalLabel: "Postal code",
      postalPattern: /^\d{5}$/,
    },
    legal: { rera: false, rentalAgreement: false },
    features: FEATURE_SETS.world,
    seo: { urlPrefix: "kw", hreflang: "en-KW", defaultCity: "Kuwait City", popularCities: ["Kuwait City","Salmiya","Hawalli","Farwaniya","Jahra"] },
    payments: { taxLabel: null, gateways: ["razorpay"], planPricing: { whenNotSet: "convert", markup: 3, sameAs: "AE" } },
  },
  OM: {
    code: "OM",
    name: "Oman",
    flag: "🇴🇲",
    timeZone: "Asia/Muscat",
    money: { currency: "OMR", symbol: "OMR", locale: "en-OM", bigNumbers: "million" },
    phone: { code: "+968", pattern: /^[79]\d{7}$/, example: "9212 3456", digits: 8 },
    address: {
      regionLabel: "Governorate",
      regions: ["Ad Dakhiliyah","Ad Dhahirah","Al Batinah North","Al Batinah South","Al Buraimi","Al Wusta","Ash Sharqiyah North","Ash Sharqiyah South","Dhofar","Musandam","Muscat"],
      postalLabel: "Postal code",
      postalPattern: /^\d{3}$/,
    },
    legal: { rera: false, rentalAgreement: false },
    features: FEATURE_SETS.world,
    seo: { urlPrefix: "om", hreflang: "en-OM", defaultCity: "Muscat", popularCities: ["Muscat","Seeb","Salalah","Sohar","Nizwa"] },
    payments: { taxLabel: "VAT", gateways: ["razorpay"], planPricing: { whenNotSet: "convert", markup: 3, sameAs: "AE" } },
  },
  BH: {
    code: "BH",
    name: "Bahrain",
    flag: "🇧🇭",
    timeZone: "Asia/Bahrain",
    money: { currency: "BHD", symbol: "BHD", locale: "en-BH", bigNumbers: "million" },
    phone: { code: "+973", pattern: /^[36]\d{7}$/, example: "3612 3456", digits: 8 },
    address: {
      regionLabel: "Governorate",
      regions: ["Capital","Muharraq","Northern","Southern"],
      postalLabel: "Postal code",
      postalPattern: /^\d{3,4}$/,
    },
    legal: { rera: false, rentalAgreement: false },
    features: FEATURE_SETS.world,
    seo: { urlPrefix: "bh", hreflang: "en-BH", defaultCity: "Manama", popularCities: ["Manama","Riffa","Muharraq","Hamad Town","Isa Town"] },
    payments: { taxLabel: "VAT", gateways: ["razorpay"], planPricing: { whenNotSet: "convert", markup: 3, sameAs: "AE" } },
  },
  US: {
    code: "US",
    name: "United States",
    flag: "🇺🇸",
    timeZone: "America/New_York",
    money: { currency: "USD", symbol: "$", locale: "en-US", bigNumbers: "million" },
    // +1 is shared with Canada: Canadian area codes (CA_AREA_CODES) belong to CA, every other one to the US.
    phone: { code: "+1", pattern: new RegExp(`^(?!(?:${CA_AREA_CODES})\\d{7}$)[2-9]\\d{2}[2-9]\\d{6}$`), example: "212 555 0123", digits: 10 },
    address: {
      regionLabel: "State",
      regions: ["Alabama","Alaska","Arizona","Arkansas","California","Colorado","Connecticut","Delaware","District of Columbia","Florida","Georgia","Hawaii","Idaho","Illinois","Indiana","Iowa","Kansas","Kentucky","Louisiana","Maine","Maryland","Massachusetts","Michigan","Minnesota","Mississippi","Missouri","Montana","Nebraska","Nevada","New Hampshire","New Jersey","New Mexico","New York","North Carolina","North Dakota","Ohio","Oklahoma","Oregon","Pennsylvania","Rhode Island","South Carolina","South Dakota","Tennessee","Texas","Utah","Vermont","Virginia","Washington","West Virginia","Wisconsin","Wyoming"],
      postalLabel: "ZIP code",
      postalPattern: /^\d{5}(-\d{4})?$/,
    },
    legal: { rera: false, rentalAgreement: false },
    // US words and no India-only questions; reuse "no-india-questions" for any other country.
    listing: { packs: ["no-india-questions", "us-terms"] },
    features: FEATURE_SETS.world,
    seo: { urlPrefix: "us", hreflang: "en-US", defaultCity: "New York City", popularCities: ["New York City","Los Angeles","Chicago","Houston","Miami","San Francisco","Seattle","Austin"], ogLocale: "en_US" },
    payments: { taxLabel: "Sales tax", gateways: ["razorpay"], planPricing: { whenNotSet: "convert", markup: 25 } },
  },
  CH: {
    code: "CH",
    name: "Switzerland",
    flag: "🇨🇭",
    timeZone: "Europe/Zurich",
    money: { currency: "CHF", symbol: "CHF", locale: "en-CH", bigNumbers: "million" },
    phone: { code: "+41", pattern: /^7[5-9]\d{7}$/, example: "78 123 45 67", digits: 9 },
    address: {
      regionLabel: "Canton",
      regions: ["Aargau","Appenzell Ausserrhoden","Appenzell Innerrhoden","Basel-Landschaft","Basel-Stadt","Bern","Fribourg","Geneva","Glarus","Graubünden","Jura","Lucerne","Neuchâtel","Nidwalden","Obwalden","Schaffhausen","Schwyz","Solothurn","St. Gallen","Thurgau","Ticino","Uri","Valais","Vaud","Zug","Zurich"],
      postalLabel: "Postcode",
      postalPattern: /^\d{4}$/,
    },
    legal: { rera: false, rentalAgreement: false },
    features: FEATURE_SETS.world,
    seo: { urlPrefix: "ch", hreflang: "en-CH", defaultCity: "Zürich", popularCities: ["Zürich","Geneva","Basel","Lausanne","Bern","Winterthur","Luzern","Lugano"] },
    payments: { taxLabel: "VAT", gateways: ["razorpay"], planPricing: { whenNotSet: "convert", markup: 5 } },
  },
  CA: {
    code: "CA",
    name: "Canada",
    flag: "🇨🇦",
    timeZone: "America/Toronto",
    money: { currency: "CAD", symbol: "C$", locale: "en-CA", bigNumbers: "million" },
    // North American numbering plan, shared +1 with the US: only Canadian area codes
    phone: { code: "+1", pattern: new RegExp(`^(?:${CA_AREA_CODES})[2-9]\\d{6}$`), example: "416 555 0123", digits: 10 },
    address: {
      regionLabel: "Province",
      formRegionLabel: "Province / Territory",
      formRegionShort: "Province",
      regions: ["Alberta","British Columbia","Manitoba","New Brunswick","Newfoundland and Labrador","Northwest Territories","Nova Scotia","Nunavut","Ontario","Prince Edward Island","Quebec","Saskatchewan","Yukon"],
      postalLabel: "Postal code",
      postalPattern: /^[A-Za-z]\d[A-Za-z][ -]?\d[A-Za-z]\d$/,
      postalMaxLength: 7,
      postalExample: "M5V 3L9",
    },
    legal: { rera: false, rentalAgreement: false },
    // North American listing words (condo, single-family home, lot size…) like the US
    listing: { packs: ["no-india-questions", "us-terms"] },
    features: FEATURE_SETS.world,
    seo: { urlPrefix: "ca", hreflang: "en-CA", defaultCity: "Toronto", popularCities: ["Toronto","Montreal","Vancouver","Calgary","Edmonton","Ottawa","Mississauga","Winnipeg"], ogLocale: "en_CA", postalWord: "Postal code" },
    payments: { taxLabel: "GST/HST", gateways: ["razorpay"], planPricing: { whenNotSet: "convert", markup: 25 } },
  },
};

export const PROFILES = Object.fromEntries(
  Object.entries(ENTRIES).map(([code, e]) => [code, withDefaults(e)]),
) as Record<CountryCode, CountryProfile>;

export const PROFILE_LIST: CountryProfile[] = Object.values(PROFILES);

/** The country pages are rendered for on the server and data defaults to (India). */
export function isDefaultCountry(code?: string | null): boolean {
  return (code || DEFAULT_COUNTRY).toUpperCase() === DEFAULT_COUNTRY;
}

export function isCountryCode(v: unknown): v is CountryCode {
  return typeof v === "string" && v.toUpperCase() in PROFILES;
}

/** Never throws: unknown / empty codes fall back to India. */
export function getCountryProfile(code?: string | null): CountryProfile {
  const c = (code || "").toUpperCase();
  return PROFILES[c as CountryCode] ?? PROFILES[DEFAULT_COUNTRY];
}

/** Is this product open in the country? Use instead of `country === "IN"` checks. */
export function hasFeature(code: string | null | undefined, feature: CountryFeature): boolean {
  return getCountryProfile(code).features[feature];
}

/** Countries where this product is closed: their rows stay in the database but are not shown or accepted. */
export function countriesWithout(feature: CountryFeature): CountryCode[] {
  return PROFILE_LIST.filter((c) => !c.features[feature]).map((c) => c.code);
}

export function countryByUrlPrefix(prefix?: string | null): CountryProfile | undefined {
  const p = (prefix || "").toLowerCase();
  return p ? PROFILE_LIST.find((c) => c.seo.urlPrefix === p) : undefined;
}

// ---------------------------------------------------------------------------
// Flat view: the shape the app used before the registry was grouped. Existing code
// reads these fields; new code should prefer getCountryProfile().
// ---------------------------------------------------------------------------

export interface CountryConfig {
  code: CountryCode;
  name: string;
  flag: string;
  currency: string;
  currencySymbol: string;
  locale: string;
  bigNumbers: "lakh" | "million";
  phoneCode: string;
  phonePattern: RegExp;
  phoneExample: string;
  phoneDigits: number;
  timeZone: string;
  regionLabel: string;
  regions?: string[];
  postalLabel: string;
  postalPattern: RegExp;
  hasRera: boolean;
  defaultCity: string;
  popularCities: string[];
}

function flat(p: CountryProfile): CountryConfig {
  return {
    code: p.code,
    name: p.name,
    flag: p.flag,
    currency: p.money.currency,
    currencySymbol: p.money.symbol,
    locale: p.money.locale,
    bigNumbers: p.money.bigNumbers,
    phoneCode: p.phone.code,
    phonePattern: p.phone.pattern,
    phoneExample: p.phone.example,
    phoneDigits: p.phone.digits,
    timeZone: p.timeZone,
    regionLabel: p.address.regionLabel,
    ...(p.address.regions ? { regions: p.address.regions } : {}),
    postalLabel: p.address.postalLabel,
    postalPattern: p.address.postalPattern,
    hasRera: p.legal.rera,
    defaultCity: p.seo.defaultCity,
    popularCities: p.seo.popularCities,
  };
}

export const COUNTRIES = Object.fromEntries(PROFILE_LIST.map((p) => [p.code, flat(p)])) as Record<CountryCode, CountryConfig>;

export const COUNTRY_LIST: CountryConfig[] = Object.values(COUNTRIES);

const CURRENCY_TO_COUNTRY: Record<string, CountryCode> = Object.fromEntries(
  COUNTRY_LIST.map((c) => [c.currency, c.code]),
) as Record<string, CountryCode>;

/** Never throws: unknown / empty codes fall back to India. */
export function getCountry(code?: string | null): CountryConfig {
  const c = (code || "").toUpperCase();
  return COUNTRIES[c as CountryCode] ?? COUNTRIES[DEFAULT_COUNTRY];
}

export function countryForCurrency(currency?: string | null): CountryConfig {
  return getCountry(CURRENCY_TO_COUNTRY[(currency || "").toUpperCase()]);
}
