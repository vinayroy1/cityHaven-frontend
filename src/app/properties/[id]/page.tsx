import { GALLERY_HERO_WIDTH, sizedImageUrl } from "@/app/homePage/lib/homeImage";
import { isYearlyRent, withYearlyRent } from "@/lib/rentPeriod";
import React, { cache } from "react";
import { bedLabel, displayWord } from "@/lib/countryWords";
import { CoworkingPlansCard } from "./components/CoworkingPlansCard";
import { unitLabel, type CoworkingPlan } from "@/features/coworking/model";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { BadgeCheck, Bath, BedDouble, Building2, CalendarClock, ChevronRight, Home, Landmark, Maximize } from "lucide-react";
import { HeaderNav } from "@/app/homePage/components/HeaderNav";
import { API_ENDPOINTS } from "@/constants/api-endpoints";
import { toInternalApiUrl } from "@/lib/api/internalApi";
import { buildCanonical, SITE_URL, OG_IMAGE_URL } from "@/constants/seo";
import { AboutHighlights } from "./components/AboutHighlights";
import { GalleryStrip } from "@/components/common/GalleryStrip";
import { isVideoUrl } from "@/lib/media/isVideoUrl";
import { HeroHeader } from "./components/HeroHeader";
import { NearbyPlaces } from "@/components/nearby/NearbyPlaces";
import { LocationCard } from "./components/LocationCard";
import { OwnerContactCard } from "./components/OwnerContactCard";
import { PropertyDetailsGrid, type DetailGroup } from "./components/PropertyDetailsGrid";
import { QuickFactsGrid, type QuickFact } from "./components/QuickFactsGrid";
import { TransactionCard } from "./components/TransactionCard";
import { PropertyEmiCard } from "./components/PropertyEmiCard";
import { getBrokerageDisplay } from "@/lib/propertyListing/formatBrokerage";
import { buildingRows, commercialRows, type PlaceDetails } from "@/lib/propertyListing/placeDetails";
import { BackButton } from "@/components/common/BackButton";
import { PageBreadcrumbs } from "@/components/common/PageBreadcrumbs";
import { toSearchSlug } from "@/components/search/searchQuery";
import { DEFAULT_COUNTRY, getCountry } from "@/config/countries";
import { DISPLAY_LOCALE } from "@/lib/locale";

type PropertyMedia = { url?: string | null; type?: string | null };
type AmenityGroup = {
  categoryName?: string | null;
  amenities?: Array<{ id?: number; name?: string | null; slug?: string | null; value?: unknown }>;
};
type PropertyDetails = PlaceDetails & {
  id: number;
  // Co-working centre: price is the cheapest plan in `priceUnit`; plans carry their own prices.
  priceUnit?: string | null;
  coworkingPlans?: CoworkingPlan[] | null;
  workspaceOperator?: string | null;
  seatsAvailable?: number | null;
  open24x7?: boolean | null;
  openingTime?: string | null;
  closingTime?: string | null;
  openDays?: string[] | null;
  workspaceInclusions?: string[] | null;
  lockInMonths?: number | null;
  noticePeriodDays?: number | null;
  depositMonths?: number | null;
  countryCode?: string | null;
  currencyCode?: string | null;
  slug?: string | null;
  status?: string | null;
  title?: string | null;
  description?: string | null;
  price?: number | null;
  priceType?: string | null;
  deposit?: number | null;
  bedrooms?: number | null;
  bathrooms?: number | null;
  balconies?: number | null;
  washrooms?: number | null;
  totalRooms?: number | null;
  totalFloors?: number | null;
  floorNumber?: string | null;
  carpetArea?: number | null;
  carpetAreaUnit?: string | null;
  builtUpArea?: number | null;
  builtUpAreaUnit?: string | null;
  superBuiltUpArea?: number | null;
  superBuiltUpAreaUnit?: string | null;
  plotArea?: number | null;
  plotAreaUnit?: string | null;
  plotLength?: number | null;
  plotBreadth?: number | null;
  widthOfFacingRoad?: number | null;
  widthUnit?: string | null;
  areaUnit?: string | null;
  listingType?: string | null;
  resCom?: string | null;
  postedAs?: string | null;
  agentLicenceNumber?: string | null;
  adPermitNumber?: string | null;
  saleType?: "RESALE" | "NEW_BOOKING" | null;
  furnishing?: string | null;
  possessionStatus?: string | null;
  possessionType?: string | null;
  possessionBy?: string | null;
  possessionByMonth?: string | null;
  ageOfProperty?: string | null;
  transactionType?: string | null;
  ownershipType?: string | null;
  availabilityStatus?: string | null;
  availableFrom?: string | null;
  maintenance?: number | null;
  maintenancePaymentPeriod?: string | null;
  brokerage?: number | null;
  brokerageType?: string | null;
  brokerageNegotiable?: boolean | null;
  pricePerSqFt?: number | null;
  priceNegotiable?: boolean | null;
  allInclusivePrice?: boolean | null;
  taxAndGovtExcluded?: boolean | null;
  parkingAvailable?: boolean | null;
  noOfParkings?: number | null;
  lift?: boolean | null;
  foodIncluded?: boolean | null;
  acAvailable?: boolean | null;
  attachedBathroom?: boolean | null;
  attachedBalcony?: boolean | null;
  roomType?: string | null;
  sharingCapacity?: number | null;
  availableBeds?: number | null;
  totalBeds?: number | null;
  availableFor?: string | null;
  pantryType?: string | null;
  conferenceRoom?: boolean | null;
  receptionArea?: boolean | null;
  centralAirConditioning?: boolean | null;
  zoneType?: string | null;
  // PG & Student Accommodation fields
  accommodationType?: string | null;
  pricingBasis?: string | null;
  maxPersonsInRoom?: number | null;
  totalRoomsAvailable?: number | null;
  foodOption?: string | null;
  messCharges?: number | null;
  electricityType?: string | null;
  electricityRatePerUnit?: number | null;
  electricityMonthlyCharge?: number | null;
  hasStudyTable?: boolean | null;
  hasRoWater?: boolean | null;
  hasPowerBackup?: boolean | null;
  gateClosingTime?: string | null;
  sharingType?: string | null;
  pgFor?: string | null;
  mealType?: string | null;
  locatedInside?: { name?: string | null } | null;
  cityName?: string | null;
  locality?: string | null;
  localityId?: number | null;
  latitude?: number | null;
  longitude?: number | null;
  nearbyLandmarks?: unknown;
  subLocality?: string | null;
  address?: string | null;
  createdAt?: string | null;
  media?: PropertyMedia[];
  owner?: { name?: string | null; mobileNumber?: string | null } | null;
  city?: { name?: string | null } | null;
  localityRef?: { name?: string | null } | null;
  project?: { name?: string | null } | null;
  propertyType?: { name?: string | null; slug?: string | null } | null;
  propertySubType?: { name?: string | null; slug?: string | null } | null;
  propertySubCategory?: { name?: string | null } | null;
  amenitiesByCategory?: AmenityGroup[];
};

import { CDN_ASSETS, cdnImageUrl } from "@/config/cdn";
import { propertyDetailCacheTag } from "@/lib/propertyListing/cacheTags";
import { formatMoney as fullMoney, formatMoneyShort, currencySymbol } from "@/lib/money";
import { FooterLinks } from "@/app/homePage/components/FooterLinks";

export const revalidate = 60;

// Render each page on first request, then serve it from the ISR cache and refresh it in the
// background every `revalidate` seconds. Without this, Next renders the route on every request
// (no-store), so crawler cache misses cost ~1-1.7s each.
export async function generateStaticParams() {
  return [];
}

const FALLBACK_IMAGES = [CDN_ASSETS.placeholderWebp];

const normalizeR2Url = (url?: string | null): string => {
  if (!url) return "";
  return cdnImageUrl(url);
};

/** Type names in the listing country's words ("Warehouse" for "Godown" outside India); India unchanged. */
/** Detail rows in the listing country's words ("Maintenance" -> "HOA fee" in the US); India reads as written. */
function inLocalLabels<G extends { title: string; items: Array<{ label: string; value?: string | number | boolean | null }> }>(groups: G[], cc?: string | null): G[] {
  return groups.map((g) => ({ ...g, title: displayWord(g.title, cc), items: g.items.map((i) => ({ ...i, label: displayWord(i.label, cc), ...(i.label === "Additional rooms" && typeof i.value === "string" ? { value: i.value.split(", ").map((v) => displayWord(v, cc)).join(", ") } : {}) })) }));
}

function inLocalWords(p: PropertyDetails): PropertyDetails {
  const cc = p.countryCode;
  const sub = p.propertySubType?.name;
  const type = p.propertyType?.name;
  if (displayWord(sub, cc) === sub && displayWord(type, cc) === type) return p;
  return {
    ...p,
    ...(p.propertySubType ? { propertySubType: { ...p.propertySubType, name: displayWord(sub, cc) } } : {}),
    ...(p.propertyType ? { propertyType: { ...p.propertyType, name: displayWord(type, cc) } } : {}),
  } as PropertyDetails;
}

const getProperty = cache(async (id: string): Promise<PropertyDetails | null> => {
  try {
    const rawEndpoint = API_ENDPOINTS.propertyListing.update(id);
    const endpoint = toInternalApiUrl(rawEndpoint);
    const response = await fetch(endpoint, {
      next: { revalidate: 60, tags: [propertyDetailCacheTag(id)] },
      headers: { Accept: "application/json" },
    });
    if (response.status === 404) return null;
    // Real failures must throw, not return null: a cached notFound() would serve a 404 to Google
    // for the whole revalidate window. A thrown error is not cached; the last good page stays.
    if (!response.ok) throw new Error(`property API responded ${response.status}`);
    const payload = (await response.json()) as { data?: PropertyDetails };
    return payload.data ? inLocalWords(payload.data) : null;
  } catch (error) {
    console.error(`[getProperty] Failed to fetch property ${id}:`, error);
    throw error;
  }
});

function formatEnum(value?: string | null) {
  if (!value) return "";
  return value
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

/** ₹1.25 Cr / ₹45 L / ₹25,000 in India; the listing's own currency elsewhere. */
function formatMoney(value?: number | null, currency?: string | null) {
  if (!value && value !== 0) return "Price on request";
  return formatMoneyShort(value, currency || "INR");
}

function compact(items: Array<string | null | undefined>) {
  return items.filter(Boolean).join(", ");
}

// Groups whose items mean nothing without their category ("North", "Marble", "Full"): one chip each,
// e.g. "Flooring: Marble, Wood".
const QUALIFIED_AMENITY_GROUPS: Record<string, string> = {
  "property facing": "Facing",
  "type of flooring": "Flooring",
  "power back up": "Power backup",
  "overlooking": "Overlooking",
  "water source": "Water source",
};

function amenityChips(groups?: AmenityGroup[]): string[] | undefined {
  if (!groups) return undefined;
  const chips: string[] = [];
  for (const group of groups) {
    const key = String(group.categoryName ?? "").trim().toLowerCase();
    const names = (group.amenities ?? [])
      .map((item) => String(item.name ?? "").trim())
      .filter((name) => name && !/^others?$/i.test(name));
    if (!names.length) continue;
    const prefix = QUALIFIED_AMENITY_GROUPS[key];
    if (prefix) chips.push(`${prefix}: ${names.join(", ")}`);
    else chips.push(...names);
  }
  return chips;
}

const escapeRegExp = (v: string) => v.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Number grouping of the listing's country (India: 12,34,567). */
const areaLocale = (property: PropertyDetails) => getCountry(property.countryCode).locale;

function getArea(property: PropertyDetails) {
  const loc = areaLocale(property);
  if (property.carpetArea) return { label: displayWord("Carpet area", property.countryCode), value: `${property.carpetArea.toLocaleString(loc)} ${formatEnum(property.carpetAreaUnit ?? property.areaUnit) || "sqft"}` };
  if (property.builtUpArea) return { label: "Built-up area", value: `${property.builtUpArea.toLocaleString(loc)} ${formatEnum(property.builtUpAreaUnit ?? property.areaUnit) || "sqft"}` };
  if (property.plotArea) return { label: "Plot area", value: `${property.plotArea.toLocaleString(loc)} ${formatEnum(property.plotAreaUnit ?? property.areaUnit) || "sqft"}` };
  return { label: "Area", value: "Ask owner" };
}

/**
 * Sale price ÷ the main area (carpet, then built-up, then plot), only when that area is in sq.ft.
 * Worked out instead of typed in, so it always matches the search card's rate.
 */
function pricePerSqFt(property: PropertyDetails): number | null {
  if (property.listingType?.toUpperCase() !== "SELL" || !property.price) return null;
  const main = property.carpetArea
    ? { v: property.carpetArea, u: property.carpetAreaUnit ?? property.areaUnit }
    : property.builtUpArea
      ? { v: property.builtUpArea, u: property.builtUpAreaUnit ?? property.areaUnit }
      : property.plotArea
        ? { v: property.plotArea, u: property.plotAreaUnit ?? property.areaUnit }
        : null;
  if (!main || !(main.v > 0)) return null;
  const unit = (main.u ?? "").toUpperCase().replace(/[^A-Z]/g, "");
  if (unit && !["SQFT", "SQUAREFEET", "SQUAREFOOT", "SQFEET"].includes(unit)) return null;
  const per = Math.round(property.price / main.v);
  return per > 0 ? per : null;
}

function formatArea(value?: number | null, unit?: string | null, locale = getCountry(DEFAULT_COUNTRY).locale) {
  if (!value && value !== 0) return null;
  return `${value.toLocaleString(locale)} ${formatEnum(unit) || "sq.ft"}`;
}

function formatDate(value?: string | null) {
  if (!value) return null;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  return date.toLocaleDateString(DISPLAY_LOCALE, { day: "numeric", month: "short", year: "numeric" });
}

function postedAgo(createdAt?: string | null) {
  if (!createdAt) return "recently";
  const days = Math.max(0, Math.floor((Date.now() - new Date(createdAt).getTime()) / 86400000));
  if (days === 0) return "today";
  if (days === 1) return "1 day ago";
  if (days < 30) return `${days} days ago`;
  const months = Math.floor(days / 30);
  return months === 1 ? "1 month ago" : `${months} months ago`;
}

function isPgRoomWise(property: PropertyDetails): boolean {
  if (property.pricingBasis === "PER_ROOM") return true;
  if (property.pricingBasis === "PER_BED") return false;
  const subTypeSlug = property.propertySubType?.slug?.toLowerCase() ?? "";
  const subTypeName = property.propertySubType?.name?.toLowerCase() ?? "";
  const roomType = property.roomType?.toUpperCase() ?? "";
  return (
    roomType === "PRIVATE_ROOM" ||
    subTypeSlug.includes("private") ||
    subTypeName.includes("private")
  );
}

function buildQuickFacts(property: PropertyDetails): QuickFact[] {
  const isPg = property.listingType?.toUpperCase() === "PG" || property.propertyType?.slug === "pg";
  const area = getArea(property);
  const facts: QuickFact[] = [
    {
      label: area.label,
      value: area.value,
      hint: isPg ? (property.roomType ? formatEnum(property.roomType) : "Room area") : (property.propertySubType?.name ?? property.propertyType?.name ?? "Listed area"),
      icon: Maximize,
    },
  ];

  if (isPg) {
    const roomWise = isPgRoomWise(property);
    const roomModel = roomWise
      ? (property.maxPersonsInRoom ? `${property.maxPersonsInRoom} Person Room` : "Private Room")
      : (property.sharingType
          ? formatEnum(property.sharingType)
          : property.sharingCapacity
          ? `${property.sharingCapacity} Sharing Room`
          : property.propertySubType?.name ?? "Shared Room");
    facts.push({
      label: "Room type",
      value: roomModel,
      hint: roomWise
        ? (property.pgFor ? `For ${formatEnum(property.pgFor)}` : "Single / Full Room Occupancy")
        : (property.availableBeds
          ? `${property.availableBeds} bed${property.availableBeds > 1 ? "s" : ""} available`
          : property.pgFor
          ? `For ${formatEnum(property.pgFor)}`
          : "Room details"),
      icon: BedDouble,
    });
  } else if (property.bedrooms || property.bathrooms || property.balconies) {
    facts.push({
      label: "Configuration",
      value: [property.bedrooms ? bedLabel(property.bedrooms, property.countryCode) : null, property.bathrooms ? `${property.bathrooms} Bath` : null]
        .filter(Boolean)
        .join(" · "),
      hint: property.balconies ? `${property.balconies} ${property.balconies === 1 ? "balcony" : "balconies"}` : "Room details",
      icon: BedDouble,
    });
  } else if (property.propertySubType?.name || property.propertyType?.name) {
    facts.push({
      label: "Property type",
      value: property.propertySubType?.name ?? property.propertyType?.name ?? "Property",
      hint: formatEnum(property.resCom) || "Listing category",
      icon: Home,
    });
  }

  if (property.furnishing) {
    facts.push({
      label: "Furnishing",
      value: formatEnum(property.furnishing),
      hint: isPg ? "Interior setup" : (formatEnum(property.possessionStatus) || "Interior details"),
      icon: Home,
    });
  } else if (property.possessionStatus || property.availabilityStatus) {
    facts.push({
      label: "Availability",
      value: formatEnum(property.possessionStatus ?? property.availabilityStatus),
      hint: property.availableFrom ? `From ${formatDate(property.availableFrom)}` : (isPg ? "Immediate Move-in" : "Possession details"),
      icon: CalendarClock,
    });
  }

  const saleLabel = property.saleType === "NEW_BOOKING" ? "New booking" : property.saleType === "RESALE" ? "Resale" : null;
  facts.push({
    label: "Listed by",
    value: formatEnum(property.postedAs) || "Owner",
    hint: `${saleLabel ? `${saleLabel} · ` : ""}Posted ${postedAgo(property.createdAt)}`,
    icon: BadgeCheck,
  });
  return facts.slice(0, 4);
}

function buildHighlights(property: PropertyDetails) {
  const isPg = property.listingType?.toUpperCase() === "PG" || property.propertyType?.slug === "pg";
  if (isPg) {
    return [
      ...(property.furnishing ? [{ title: formatEnum(property.furnishing), detail: "Furnishing setup", icon: Home }] : []),
      {
        title:
          property.foodOption === "INCLUDED" || property.foodIncluded
            ? "Meals Included"
            : property.foodOption === "OPTIONAL_MESS"
            ? (property.messCharges ? `Optional Mess (${fullMoney(property.messCharges, property.currencyCode)}/mo)` : "Optional Mess Available")
            : property.foodOption === "SELF_COOKING"
            ? "Self Cooking Kitchen"
            : "Outside Food Allowed",
        detail: property.mealType ? formatEnum(property.mealType) : "Food & Mess Policy",
        icon: Landmark,
      },
      {
        title: property.attachedBathroom
          ? "Attached Washroom"
          : property.bathrooms
          ? `${property.bathrooms} Washroom(s)`
          : "Common Washroom",
        detail: "Hygiene & Sanitation",
        icon: Bath,
      },
      {
        title: property.availableFrom ? `From ${formatDate(property.availableFrom)}` : "Immediate Move-in",
        detail:
          property.gateClosingTime && property.gateClosingTime !== "NO_RESTRICTION"
            ? `Gate closes at ${property.gateClosingTime.replace(/_/g, " ")}`
            : "24×7 entry, no closing time",
        icon: CalendarClock,
      },
    ];
  }

  return [
    ...(property.furnishing ? [{ title: formatEnum(property.furnishing), detail: "Furnishing", icon: Home }] : []),
    { title: formatEnum(property.transactionType) || "Transparent transaction", detail: formatEnum(property.ownershipType) || "Ownership details available on enquiry.", icon: Landmark },
    { title: property.bathrooms ? `${property.bathrooms} ${property.bathrooms === 1 ? "bathroom" : "bathrooms"}` : "Usable layout", detail: property.balconies ? `${property.balconies} ${property.balconies === 1 ? "balcony" : "balconies"} included` : "Review room and area details before visit.", icon: Bath },
    { title: "Visit friendly", detail: "Share your contact details to schedule a callback or site visit.", icon: CalendarClock },
  ];
}

function buildDetailGroups(property: PropertyDetails): DetailGroup[] {
  const isPg = property.listingType?.toUpperCase() === "PG" || property.propertyType?.slug === "pg";

  if (isPg) {
    const roomWise = isPgRoomWise(property);
    const foodDisplay =
      property.foodOption === "INCLUDED" || property.foodIncluded
        ? (property.mealType ? `Included (${formatEnum(property.mealType)})` : "Included in Rent")
        : property.foodOption === "OPTIONAL_MESS"
        ? (property.messCharges ? `Optional Mess (${fullMoney(property.messCharges, property.currencyCode)}/mo)` : "Optional Mess Available")
        : property.foodOption === "SELF_COOKING"
        ? "Self Cooking Allowed (Kitchen provided)"
        : "No Food / Outside Tiffin Allowed";

    const electricityDisplay =
      property.electricityType === "INCLUDED"
        ? "Electricity Included in Rent"
        : property.electricityType === "SUB_METER"
        ? (property.electricityRatePerUnit ? `Sub-Meter (${currencySymbol(property.currencyCode || "INR")}${property.electricityRatePerUnit}/unit)` : "Billed as per Sub-Meter Reading")
        : property.electricityType === "FIXED_MONTHLY"
        ? (property.electricityMonthlyCharge ? `Fixed Monthly Surcharge (${fullMoney(property.electricityMonthlyCharge, property.currencyCode)}/mo)` : "Fixed Monthly Surcharge")
        : (() => {
            const desc = property.description?.toLowerCase() ?? "";
            if (desc.includes("electricity charges are included") || desc.includes("electricity included")) {
              return "Electricity Included in Rent";
            }
            if (desc.includes("sub-meter")) {
              const sym = currencySymbol(property.currencyCode || property.countryCode || undefined);
              const match = desc.match(new RegExp(`${escapeRegExp(sym.toLowerCase())}\\s*(\\d+)\\s*\\/\\s*unit`, "i"));
              return match ? `Sub-Meter (${sym}${match[1]}/unit)` : "Billed as per Sub-Meter Reading";
            }
            if (desc.includes("fixed monthly electricity")) {
              const sym = currencySymbol(property.currencyCode || property.countryCode || undefined);
              const match = desc.match(new RegExp(`${escapeRegExp(sym.toLowerCase())}\\s*(\\d+)\\s*\\/\\s*mo`, "i"));
              return match ? `Fixed Monthly Surcharge (${sym}${match[1]}/mo)` : "Fixed Monthly Surcharge";
            }
            return "Separate / Extra as per usage (Confirm with owner)";
          })();

    const curfewDisplay =
      property.gateClosingTime && property.gateClosingTime !== "NO_RESTRICTION"
        ? property.gateClosingTime.replace(/_/g, " ")
        : "24×7 entry, no closing time";

    return [
      {
        title: "Accommodation details",
        items: [
          { label: "Category", value: property.accommodationType ? formatEnum(property.accommodationType) : property.propertySubType?.name ?? "PG" },
          { label: "Allowed for", value: property.pgFor ? formatEnum(property.pgFor) : undefined },
          { label: "Preferred tenant", value: property.availableFor ? formatEnum(property.availableFor) : undefined },
          { label: "Posted as", value: formatEnum(property.postedAs) },
          { label: "Agent licence no.", value: property.agentLicenceNumber },
          { label: "Ad permit no.", value: property.adPermitNumber },
          { label: "Available from", value: property.availableFrom ? formatDate(property.availableFrom) : "Immediate Move-in" },
          { label: "Status", value: formatEnum(property.availabilityStatus) },
        ],
      },
      {
        title: "Room & bed configuration",
        items: [
          { label: "Pricing model", value: roomWise ? "Entire Room Wise" : "Bed / Seat Wise" },
          {
            label: "Room sharing",
            value: roomWise
              ? "Private Room"
              : property.sharingType
              ? formatEnum(property.sharingType)
              : property.sharingCapacity
              ? `${property.sharingCapacity} Sharing Room`
              : property.propertySubType?.name,
          },
          {
            label: "Room occupancy",
            value: property.maxPersonsInRoom
              ? `${property.maxPersonsInRoom} Person${property.maxPersonsInRoom > 1 ? "s" : ""}`
              : (roomWise ? "1 Person (Private Room)" : undefined),
          },
          { label: "Vacant rooms", value: property.totalRoomsAvailable },
          ...(roomWise
            ? []
            : [
                { label: "Available beds", value: property.availableBeds },
                { label: "Total beds", value: property.totalBeds },
              ]),
          {
            label: "Washroom type",
            value: property.attachedBathroom ? "Attached (Private inside room)" : "Common / Floor Shared",
          },
          { label: "Furnishing", value: formatEnum(property.furnishing) },
          { label: "Balcony", value: property.attachedBalcony ? "Attached Balcony" : undefined },
          { label: "Floor", value: formatEnum(property.floorNumber) },
        ],
      },
      {
        title: "Food & living terms",
        items: [
          { label: "Food & mess", value: foodDisplay },
          { label: "Electricity billing", value: electricityDisplay },
          { label: "Gate closing time", value: curfewDisplay },
          { label: "Study table & chair", value: property.hasStudyTable ? "Provided in room" : undefined },
          { label: "RO drinking water", value: property.hasRoWater ? "Clean RO Water" : undefined },
          { label: "Power backup", value: property.hasPowerBackup ? "Inverter / Full Backup" : undefined },
          { label: "AC / Air cooler", value: property.acAvailable ? "Available" : undefined },
          { label: "Lift", value: property.lift ? "Available" : undefined },
          { label: "Parking", value: property.parkingAvailable ? "Available" : undefined },
        ],
      },
      {
        title: "Area",
        items: [
          { label: "Room / Carpet area", value: formatArea(property.carpetArea, property.carpetAreaUnit ?? property.areaUnit, areaLocale(property)) },
          { label: "Built-up area", value: formatArea(property.builtUpArea, property.builtUpAreaUnit ?? property.areaUnit, areaLocale(property)) },
        ],
      },
      {
        title: "Pricing",
        items: [
          {
            label: roomWise ? "Monthly room rent" : "Rent per bed / month",
            value: property.price ? formatMoney(property.price, property.currencyCode) : null,
          },
          { label: "Security deposit", value: property.deposit ? formatMoney(property.deposit, property.currencyCode) : null },
          { label: "Maintenance", value: property.maintenance ? formatMoney(property.maintenance, property.currencyCode) : null },
          {
            label: "Brokerage",
            value:
              property.postedAs === "OWNER"
                ? "0% Brokerage (Direct Owner)"
                : getBrokerageDisplay(property.brokerage, property.brokerageType, property.brokerageNegotiable, property.currencyCode).fullText,
          },
          { label: "Price negotiable", value: property.priceNegotiable ? "Yes" : "No" },
        ],
      },
    ];
  }

  const isCommercial = property.resCom?.toUpperCase() === "COMMERCIAL";
  const groups: DetailGroup[] = [
    {
      title: "Basic details",
      items: [
        { label: "Listing type", value: formatEnum(property.listingType) },
        { label: "Category", value: formatEnum(property.resCom) },
        {
          label: "Property type",
          value:
            property.propertyType?.name?.toLowerCase() === property.resCom?.toLowerCase() ? null : property.propertyType?.name,
        },
        { label: "Property subtype", value: property.propertySubType?.name },
        { label: "Sub-category", value: property.propertySubCategory?.name },
        { label: "Located inside", value: property.locatedInside?.name },
        { label: "Transaction", value: property.saleType === "NEW_BOOKING" ? "New booking" : property.saleType === "RESALE" ? "Resale" : undefined },
        { label: "Posted as", value: formatEnum(property.postedAs) },
        { label: "Agent licence no.", value: property.agentLicenceNumber },
        { label: "Ad permit no.", value: property.adPermitNumber },
        { label: "Status", value: formatEnum(property.availabilityStatus) },
      ],
    },
    {
      title: "Configuration",
      items: [
        { label: "Bedrooms", value: property.bedrooms },
        { label: "Bathrooms", value: property.bathrooms },
        { label: "Balconies", value: property.balconies },
        { label: "Washrooms", value: property.washrooms },
        { label: "Total rooms", value: property.totalRooms },
        { label: "Floor", value: formatEnum(property.floorNumber) },
        { label: "Total floors", value: property.totalFloors },
        { label: "Furnishing", value: formatEnum(property.furnishing) },
        { label: "Age of property", value: formatEnum(property.ageOfProperty) },
      ],
    },
    {
      title: "Area",
      items: [
        { label: "Carpet area", value: formatArea(property.carpetArea, property.carpetAreaUnit ?? property.areaUnit, areaLocale(property)) },
        { label: "Built-up area", value: formatArea(property.builtUpArea, property.builtUpAreaUnit ?? property.areaUnit, areaLocale(property)) },
        { label: "Super built-up area", value: formatArea(property.superBuiltUpArea, property.superBuiltUpAreaUnit ?? property.areaUnit, areaLocale(property)) },
        { label: "Plot area", value: formatArea(property.plotArea, property.plotAreaUnit ?? property.areaUnit, areaLocale(property)) },
        { label: "Plot length", value: formatArea(property.plotLength, property.widthUnit, areaLocale(property)) },
        { label: "Plot breadth", value: formatArea(property.plotBreadth, property.widthUnit, areaLocale(property)) },
        { label: "Facing road width", value: formatArea(property.widthOfFacingRoad, property.widthUnit, areaLocale(property)) },
      ],
    },
    { title: "Building & plot", items: buildingRows(property) },
    {
      title: "Pricing",
      items: [
        { label: "Price", value: property.price ? withYearlyRent(formatMoney(property.price, property.currencyCode), property) : null },
        { label: "Deposit", value: property.deposit ? formatMoney(property.deposit, property.currencyCode) : null },
        { label: "Price per sq.ft", value: (() => { const per = pricePerSqFt(property); return per ? formatMoney(per, property.currencyCode) : null; })() },
        { label: "Maintenance", value: property.maintenance ? formatMoney(property.maintenance, property.currencyCode) : null },
        { label: "Maintenance period", value: formatEnum(property.maintenancePaymentPeriod) },
        {
          label: "Brokerage",
          value:
            property.postedAs === "OWNER"
              ? "0% Brokerage (Direct Owner)"
              : getBrokerageDisplay(property.brokerage, property.brokerageType, property.brokerageNegotiable, property.currencyCode).fullText,
        },
        { label: "Negotiable", value: property.priceNegotiable },
        { label: "All inclusive", value: property.allInclusivePrice },
        { label: "Tax/Govt excluded", value: property.taxAndGovtExcluded },
      ],
    },
    {
      title: "Availability",
      items: [
        { label: "Possession status", value: formatEnum(property.possessionStatus) },
        { label: "Possession type", value: formatEnum(property.possessionType) },
        { label: "Possession by", value: formatEnum(property.possessionBy) },
        { label: "Possession month", value: formatEnum(property.possessionByMonth) },
        { label: "Available from", value: formatDate(property.availableFrom) },
      ],
    },
    {
      title: "Facilities",
      items: [
        { label: "Parking available", value: property.parkingAvailable || Number(property.noOfParkings) > 0 },
        { label: "No. of parkings", value: property.noOfParkings },
        { label: "Lift", value: property.lift },
        { label: "AC available", value: property.acAvailable },
        { label: "Attached bathroom", value: property.attachedBathroom },
        { label: "Attached balcony", value: property.attachedBalcony },
        { label: "Food included", value: property.foodIncluded },
      ],
    },
    {
      title: "Commercial details",
      items: [
        ...commercialRows(property),
        { label: "Room type", value: formatEnum(property.roomType) },
        { label: "Sharing capacity", value: property.sharingCapacity },
        { label: "Available beds", value: property.availableBeds },
        { label: "Total beds", value: property.totalBeds },
        { label: "Available for", value: formatEnum(property.availableFor) },
        { label: "Pantry type", value: formatEnum(property.pantryType) },
        { label: "Conference room", value: property.conferenceRoom },
        { label: "Reception area", value: property.receptionArea },
        { label: "Central AC", value: property.centralAirConditioning },
        { label: "Zone type", value: formatEnum(property.zoneType) },
      ],
    },
  ];

  // Only show features that are present: "No" rows are noise, and commercial fields don't apply to homes.
  return groups
    .filter((g) => isCommercial || g.title !== "Commercial details")
    .map((g) => ({ ...g, items: g.items.filter((it) => it.value !== false) }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  let property: PropertyDetails | null = null;
  try {
    property = await getProperty(id);
  } catch {
    property = null;
  }

  if (!property || property.status === "INACTIVE" || property.status === "DRAFT") {
    return {
      title: "Property Listing Not Found",
      description: "The requested property listing is not currently available on Awasio.",
    };
  }

  const isPg = property.listingType?.toUpperCase() === "PG" || property.propertyType?.slug === "pg";
  const roomWise = isPgRoomWise(property);
  const pgRoomType = roomWise
    ? "Private Room"
    : (property.sharingCapacity ? `${property.sharingCapacity} Sharing Room` : property.propertySubType?.name ?? "PG");

  const fallbackTitle = isPg
    ? `${pgRoomType} in ${property.locality ?? property.cityName ?? getCountry(property.countryCode).name}`
    : `${property.bedrooms ? `${bedLabel(property.bedrooms, property.countryCode)} ` : ""}${property.propertySubType?.name ?? property.propertyType?.name ?? "Property"} in ${property.locality ?? property.cityName ?? getCountry(property.countryCode).name}`;

  const rawTitle = property.title || fallbackTitle;
  const title = isPg ? rawTitle.replace(/^1\s*(?:BHK|Bed)\s*[-–·,]?\s*/i, "") : rawTitle;
  const location = compact([property.subLocality, property.localityRef?.name ?? property.locality, property.city?.name ?? property.cityName]);
  const price = headlinePrice(property);
  const area = getArea(property);
  // Lead with the facts (intent, place, price, size), then a cleaned-up slice of the owner's text.
  const intentWord = isPg ? "PG" : property.listingType?.toLowerCase().includes("rent") ? "for rent" : "for sale";
  const titleHasIntent = isPg || /\b(sale|rent|lease|pg)\b/i.test(title);
  const where = location || property.cityName || "";
  const titleHasPlace = !!property.cityName && title.toLowerCase().includes(property.cityName.toLowerCase());
  const lead = `${title}${titleHasIntent ? "" : ` ${intentWord}`}${where && !titleHasPlace ? ` in ${where}` : ""}`;
  const facts = [lead, price, area.value !== "Ask owner" ? area.value : ""]
    .filter(Boolean)
    .join(" · ");
  const ownerText = (property.description || "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[A-Z][A-Z0-9 ,.&–-]{12,}/g, (m) => m.charAt(0) + m.slice(1).toLowerCase());
  const rawDescription = ownerText ? `${facts}. ${ownerText}` : `${facts}. Contact the owner directly on Awasio.`;
  const description = rawDescription.length > 158 ? `${rawDescription.slice(0, 155).replace(/\s+\S*$/, "")}…` : rawDescription;

  const ogImages = property.media?.map((m) => m.url).filter((u) => u && !isVideoUrl(u)) as string[] | undefined;
  const canonicalUrl = buildCanonical(`/properties/${property.slug || id}`);

  return {
    title: `${title} | ${price}`,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title: `${title} | ${price} | Awasio`,
      description,
      url: canonicalUrl,
      type: "website",
      images: ogImages && ogImages.length > 0 ? ogImages.slice(0, 4).map((url) => ({ url })) : [OG_IMAGE_URL],
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} | ${price}`,
      description,
      images: ogImages && ogImages.length > 0 ? [ogImages[0]] : [OG_IMAGE_URL],
    },
  };
}

export default async function PropertyDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const property = await getProperty(id);
  if (!property || property.status === "INACTIVE" || property.status === "DRAFT") notFound();

  // Consolidate legacy numeric URLs or older paths to the canonical SEO slug
  if (property.slug && id !== property.slug) {
    permanentRedirect(`/properties/${property.slug}`);
  }

  const isPg = property.listingType?.toUpperCase() === "PG" || property.propertyType?.slug === "pg";
  const roomWise = isPgRoomWise(property);
  const images = property.media?.map((item) => normalizeR2Url(item.url)).filter(Boolean) as string[] | undefined;
  const location = compact([property.subLocality, property.localityRef?.name ?? property.locality, property.city?.name ?? property.cityName]);

  const pgRoomType = roomWise
    ? "Private Room"
    : (property.sharingCapacity ? `${property.sharingCapacity} Sharing Room` : property.propertySubType?.name ?? "PG");

  const fallbackTitle = isPg
    ? `${pgRoomType} in ${property.locality ?? property.cityName ?? "Awasio"}`
    : `${property.bedrooms ? `${bedLabel(property.bedrooms, property.countryCode)} ` : ""}${property.propertySubType?.name ?? property.propertyType?.name ?? "Property"} in ${property.locality ?? property.cityName ?? "Awasio"}`;

  const rawTitle = property.title || fallbackTitle;
  const title = isPg ? rawTitle.replace(/^1\s*(?:BHK|Bed)\s*[-–·,]?\s*/i, "") : rawTitle;

  const price = headlinePrice(property);
  const area = getArea(property);
  const isCoworking = Boolean(property.priceUnit) || (property.coworkingPlans?.length ?? 0) > 0;
  const tags = isPg
    ? [
        "PG / Lodge",
        property.availableFor && property.availableFor !== "ALL"
          ? `For ${formatEnum(property.availableFor)}`
          : (property.pgFor ? `For ${formatEnum(property.pgFor)}` : null),
        property.postedAs ? `Posted by ${formatEnum(property.postedAs)}` : null,
      ].filter(Boolean) as string[]
    : [
        formatEnum(property.listingType),
        formatEnum(property.resCom),
        property.postedAs ? `Posted by ${formatEnum(property.postedAs)}` : null,
        property.project?.name,
      ].filter(Boolean) as string[];

  const amenities = amenityChips(property.amenitiesByCategory);

  // Schema.org: a RealEstateListing (the page) whose `about` is the place itself, typed by property kind.
  const subTypeName = `${property.propertySubType?.name ?? ""} ${property.propertyType?.name ?? ""}`.toLowerCase();
  const isPlot = /plot|land/.test(subTypeName);
  const isCommercial = property.resCom?.toLowerCase() === "commercial";
  const placeType = isPlot || isCommercial
    ? "Place"
    : isPg
    ? "Room"
    : /house|villa|bungalow|independent/.test(subTypeName)
    ? "SingleFamilyResidence"
    : "Apartment";
  const isAccommodation = placeType !== "Place";
  const listingUrl = buildCanonical(`/properties/${property.slug || id}`);

  const propertyJsonLd = {
    "@context": "https://schema.org",
    "@type": "RealEstateListing",
    name: title,
    description: property.description || `${title} in ${location || "prime location"}`,
    url: listingUrl,
    ...(images?.some((u) => !isVideoUrl(u)) ? { image: images.filter((u) => !isVideoUrl(u)) } : {}),
    ...(property.createdAt ? { datePosted: property.createdAt } : {}),
    offers: {
      "@type": "Offer",
      ...(property.price ? { price: property.price } : {}),
      priceCurrency: property.currencyCode || "INR",
      // Per-unit prices (seat / day) say so, so search engines don't read a seat price as the rent.
      ...(property.priceUnit
        ? { priceSpecification: { "@type": "UnitPriceSpecification", price: property.price, priceCurrency: property.currencyCode || "INR", unitText: unitLabel(property.priceUnit) } }
        : isYearlyRent(property) && property.price
          ? { priceSpecification: { "@type": "UnitPriceSpecification", price: property.price, priceCurrency: property.currencyCode || "INR", unitCode: "ANN", unitText: "per year" } }
          : {}),
      availability: "https://schema.org/InStock",
      businessFunction: property.listingType?.toLowerCase().includes("rent") || isPg ? "https://schema.org/LeaseOut" : "https://schema.org/Sell",
      url: listingUrl,
    },
    about: {
      "@type": placeType,
      name: title,
      address: {
        "@type": "PostalAddress",
        addressLocality: property.localityRef?.name ?? property.locality ?? property.cityName ?? undefined,
        addressRegion: property.cityName ?? undefined,
        addressCountry: property.countryCode || "IN",
      },
      ...(isAccommodation && property.bedrooms ? { numberOfRooms: property.bedrooms, numberOfBedrooms: property.bedrooms } : {}),
      ...(isAccommodation && property.bathrooms ? { numberOfBathroomsTotal: property.bathrooms } : {}),
      ...(isAccommodation && property.carpetArea
        ? { floorSize: { "@type": "QuantitativeValue", value: property.carpetArea, unitText: property.carpetAreaUnit || "SQFT" } }
        : {}),
    },
  };

  const propIntent = isPg
    ? "pg"
    : property.resCom === "COMMERCIAL"
    ? "commercial"
    : (property.propertyType?.name || "").toLowerCase().includes("plot")
    ? "plot"
    : (property.listingType || "").toLowerCase().includes("rent")
    ? "rent"
    : "buy";

  const propIntentLabel =
    propIntent === "pg"
      ? "PG & Co-Living"
      : propIntent === "commercial"
      ? "Commercial"
      : propIntent === "plot"
      ? "Plots & Land"
      : propIntent === "rent"
      ? "Rent"
      : "Buy";

  const citySlug = property.cityName ? toSearchSlug(property.cityName) : "";
  const localitySlug = property.locality ? toSearchSlug(property.locality) : "";

  const propertyBreadcrumbs = [
    {
      label: property.cityName ? `${propIntentLabel} in ${property.cityName}` : `${propIntentLabel} Properties`,
      href: citySlug ? `/${propIntent}/${citySlug}` : `/${propIntent}`,
    },
    ...(property.locality && citySlug
      ? [
          {
            label: property.locality,
            href: `/${propIntent}/${citySlug}/${localitySlug}`,
          },
        ]
      : []),
    {
      label: title,
    },
  ];

  const heroImage = images?.find((u) => !isVideoUrl(u));

  return (
    <main className="min-h-screen bg-white text-zinc-900 [letter-spacing:0] dark:bg-slate-950 dark:text-slate-100 transition-colors duration-150">
      {heroImage && (
        <link rel="preload" as="image" href={sizedImageUrl(heroImage, GALLERY_HERO_WIDTH)} fetchPriority="high" />
      )}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(propertyJsonLd) }}
      />
      <HeaderNav />

      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-5 sm:px-6 lg:py-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <BackButton fallbackHref="/propertySearch" label="Back to Search" variant="pill" size="sm" />
          <PageBreadcrumbs items={propertyBreadcrumbs} renderJsonLd={true} />
        </div>

        {/* Phones and tablets: photos first, above the title and price. */}
        <div className="lg:hidden">
          <GalleryStrip images={images?.length ? images : FALLBACK_IMAGES} title={property.propertySubType?.name ?? "Property gallery"} subtitle={`${images?.length ?? 0} photos available`} />
        </div>

        <section className="py-4">
          <HeroHeader
            propertyId={String(property.id)}
            title={title}
            subtitle={location || property.address || "Location available on request"}
            price={price}
            priceHint={
              property.priceUnit
                ? unitLabel(property.priceUnit)
                : isPg
                ? (roomWise ? "per room / month" : "per bed / month")
                : (property.priceType && property.listingType?.toUpperCase() === "RENT" && !isYearlyRent(property) ? formatEnum(property.priceType) : area.value !== "Ask owner" ? area.value : "")
            }
            category={property.propertySubCategory?.name ?? property.propertySubType?.name ?? property.propertyType?.name ?? "Property details"}
            tags={tags}
            ownerName={property.owner?.name || "Property owner"}
            locality={property.locality ?? property.cityName}
            cityName={property.cityName}
            bedrooms={property.bedrooms}
            propertySubType={property.propertySubType?.name}
            propertyType={property.propertyType?.name}
            listingType={property.listingType}
            postedAs={property.postedAs}
            nearbyLandmarks={property.nearbyLandmarks}
            coverImage={images?.find((u) => !isVideoUrl(u))}
          />
          <div className="mt-5">
            <QuickFactsGrid items={buildQuickFacts(property)} />
          </div>

        </section>

        <section className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
          <div className="min-w-0 space-y-8">
            <div className="hidden lg:block">
              <GalleryStrip images={images?.length ? images : FALLBACK_IMAGES} title={property.propertySubType?.name ?? "Property gallery"} subtitle={`${images?.length ?? 0} photos available`} />
            </div>

            {property.project?.name && (
              <div className="flex items-center justify-between rounded-2xl border border-rose-200 bg-rose-50/70 p-4 dark:border-rose-900/40 dark:bg-rose-950/20">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-rose-600 shadow-sm dark:bg-slate-900 dark:text-rose-400">
                    <Building2 className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                      Master Project / Society
                    </div>
                    <div className="text-sm font-black text-slate-900 dark:text-white">
                      Part of {property.project.name}
                    </div>
                  </div>
                </div>
                <Link
                  href={`/new-projects/${(property.project as { slug?: string }).slug || property.project.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-rose-600 shadow-sm transition hover:bg-rose-50 dark:bg-slate-900 dark:text-rose-400 dark:hover:bg-slate-800"
                >
                  <span>View Project Brochure</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            )}

            <nav aria-label="Property sections" className="flex gap-6 overflow-x-auto border-b border-zinc-200 dark:border-slate-800 text-sm font-semibold">
              {[...(isCoworking ? [['plans', 'Plans']] : []), ['overview', 'Overview'], ['details', 'Property details'], ['location', 'Location'], ['nearby', 'Nearby']].map(([anchor, label]) => <a key={anchor} href={`#${anchor}`} className="shrink-0 border-b-2 border-transparent pb-3 text-zinc-600 dark:text-slate-400 transition hover:border-emerald-600 hover:text-emerald-700 dark:hover:text-emerald-400">{label}</a>)}
            </nav>
            {isCoworking && (
              <CoworkingPlansCard
                plans={property.coworkingPlans ?? []}
                currencyCode={property.currencyCode}
                operator={property.workspaceOperator}
                totalSeats={property.maxNoOfSeats}
                seatsAvailable={property.seatsAvailable}
                open24x7={property.open24x7}
                openingTime={property.openingTime}
                closingTime={property.closingTime}
                openDays={property.openDays}
                inclusions={property.workspaceInclusions}
                lockInMonths={property.lockInMonths}
                noticePeriodDays={property.noticePeriodDays}
                depositMonths={property.depositMonths}
                taxExtra={property.taxAndGovtExcluded}
              />
            )}
            <AboutHighlights aboutCopy={property.description || "This property is listed on Awasio with key pricing, location, media, and owner information. Contact the owner to confirm visit slots, documents, and negotiation details."} highlights={buildHighlights(property)} amenities={(amenities ?? []).map((a) => displayWord(a, property.countryCode))} />
            <PropertyDetailsGrid groups={inLocalLabels(buildDetailGroups(property), property.countryCode)} />
            <LocationCard
              headline={location || property.address || "Location details"}
              description="Exact address (flat / house no.) is shared after you unlock the owner's contact."
              nearby={([
                property.project?.name ? `Project: ${property.project.name}` : null,
                property.subLocality ? `Area: ${property.subLocality}` : null,
                property.localityRef?.name ?? property.locality ? `Locality: ${property.localityRef?.name ?? property.locality}` : null,
                property.city?.name ?? property.cityName ? `City: ${property.city?.name ?? property.cityName}` : null,
              ]).filter((x): x is string => Boolean(x))}
              infra={[]}
            />
            <NearbyPlaces
              stored={property.nearbyLandmarks}
              localityId={property.localityId}
              locality={property.localityRef?.name ?? property.locality}
              cityName={property.city?.name ?? property.cityName}
              latitude={property.latitude}
              longitude={property.longitude}
            />
          </div>

          <aside id="contact" className="scroll-mt-24 space-y-4 lg:sticky lg:top-24">
            <OwnerContactCard
              propertyId={property.id}
              name={property.owner?.name || "Property owner"}
              postedAgo={postedAgo(property.createdAt)}
              title={title}
              locality={property.locality ?? property.cityName}
              cityName={property.cityName}
              price={price}
              postedAs={property.postedAs}
            />
            <TransactionCard transactionType={property.transactionType} ownershipType={property.ownershipType} listingType={property.listingType} deposit={property.deposit} currencyCode={property.currencyCode} />
            {property.listingType?.toUpperCase() === "SELL" && (property.price ?? 0) > 0 && (!property.currencyCode || property.currencyCode === "INR") && (
              <PropertyEmiCard price={Number(property.price)} currencyCode={property.currencyCode} />
            )}
          </aside>
        </section>
      </div>
      <FooterLinks />
    </main>
  );
}

/** "₹20,000", or "From ₹9,000" for a co-working centre whose price is its cheapest plan. */
function headlinePrice(property: PropertyDetails) {
  const amount = formatMoney(property.price, property.currencyCode);
  if (!property.price) return amount;
  return property.priceUnit ? `From ${amount}` : withYearlyRent(amount, property);
}
