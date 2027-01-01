import { cdnImageUrl } from "@/config/cdn";
import { isYearlyRent, withYearlyRent } from "@/lib/rentPeriod";
import { bedLabel, countryOfCurrency, displayWord } from "@/lib/countryWords";
import { isCoworkingListing, summarizePlans, unitLabel } from "@/features/coworking/model";
import type { PropertySearchItem } from "@/types/propertySearch.types";
import type { ResultCardProps } from "./resultCardTypes";
import { formatMoney, formatMoneyShort } from "@/lib/money";
import { DISPLAY_LOCALE } from "@/lib/locale";

/** Sale prices in lakh/crore (₹28.2 L, ₹3.8 Cr) like project cards; rents in full (₹20,000/month). */
const money = (value?: number | null, listingType?: string | null, currency?: string | null, priceUnit?: string | null, priceType?: string | null) => {
  if (value == null) return "Price on request";
  // Per-unit prices (co-working seat, day pass) read "From ₹9,000/seat/mo", never as a whole rent.
  if (priceUnit) return `From ${formatMoney(value, currency || "INR")}${unitLabel(priceUnit, true)}`;
  if (isYearlyRent({ listingType, priceType })) return withYearlyRent(formatMoney(value, currency || "INR"), { listingType, priceType });
  if (listingType === "RENT" || listingType === "PG") return `${formatMoney(value, currency || "INR")}/month`;
  return shortMoney(value, currency) || formatMoney(value, currency || "INR");
};

const area = (item: PropertySearchItem) => {
  const entries = [
    { label: "Plot", value: item.plotArea, unit: item.plotAreaUnit },
    { label: "Built-up", value: item.builtUpArea, unit: item.builtUpAreaUnit },
    { label: "Carpet", value: item.carpetArea, unit: item.carpetAreaUnit ?? item.areaUnit },
  ];
  const found = entries.find((entry) => entry.value != null && entry.value > 0);
  if (!found?.value) return "Area NA";
  const unit = (found.unit || "sq.ft").replace(/_/g, " ").toLowerCase();
  return `${found.label} ${found.value.toLocaleString(DISPLAY_LOCALE)} ${unit}`;
};

const postedAsLabel = (postedAs?: string | null) => {
  if (!postedAs) return "Listing";
  const normalized = postedAs.toUpperCase();
  if (normalized === "OWNER") return "Owner";
  if (normalized === "AGENT") return "Agent";
  if (normalized === "BUILDER") return "Builder";
  return postedAs[0] + postedAs.slice(1).toLowerCase();
};

const readable = (value?: string | null) =>
  value
    ? value
        .toLowerCase()
        .replace(/_/g, " ")
        .replace(/\b\w/g, (letter) => letter.toUpperCase())
    : "";

function shortMoney(value?: number | null, currency?: string | null) {
  if (value == null || value <= 0) return "";
  return formatMoneyShort(value, currency || "INR", { decimals: "trim" });
}

const decisionDetails = (item: PropertySearchItem): string[] => {
  const listingType = item.listingType?.toUpperCase();
  const subtype = (item.propertySubType?.slug || item.propertySubTypeSlug || "").toLowerCase();
  const isPlot = subtype.includes("plot-land") || item.propertyTypeSlug === "plot-land";
  const details: Array<string | null | undefined | false> = [];

  if (listingType === "PG") {
    details.push(
      item.sharingType && readable(item.sharingType),
      item.pgFor && `For ${readable(item.pgFor)}`,
      item.foodOption && readable(item.foodOption),
      item.availableBeds ? `${item.availableBeds} beds vacant` : item.totalRoomsAvailable ? `${item.totalRoomsAvailable} rooms vacant` : null,
    );
  } else if (isPlot) {
    details.push(
      area(item),
      item.plotLength && item.plotBreadth ? `${item.plotLength} × ${item.plotBreadth} ft` : null,
      item.propertyFacing && `${readable(item.propertyFacing)} facing`,
      item.openSides ? `${item.openSides} open sides` : null,
    );
  } else if (isCoworkingItem(item)) {
    // Co-working: what it sells, how many seats are free, and hours, as renters compare them.
    const seats = item.seatsAvailable ?? null;
    details.push(
      summarizePlans(item.coworkingPlans) || "Co-working",
      seats ? `${seats} seats available` : item.maxNoOfSeats ? `${item.maxNoOfSeats} seats` : null,
      item.open24x7 ? "Open 24×7" : null,
      area(item),
    );
  } else if (item.resCom === "COMMERCIAL") {
    details.push(
      area(item),
      item.maxNoOfSeats
        ? `${item.minNoOfSeats ? `${item.minNoOfSeats}–` : "Up to "}${item.maxNoOfSeats} seats`
        : null,
      item.shopFacadeSize ? `${item.shopFacadeSize} ${readable(item.shopFacadeSizeUnit || "ft")} frontage` : null,
      listingType === "RENT" && item.deposit ? `${shortMoney(item.deposit, item.currencyCode)} deposit` : null,
      item.officeType && readable(item.officeType),
      item.furnishing && readable(item.furnishing),
    );
  } else {
    details.push(
      item.bedrooms ? bedLabel(item.bedrooms, countryOfCurrency(item.currencyCode)) : null,
      area(item),
      listingType === "RENT" && item.deposit ? `${shortMoney(item.deposit, item.currencyCode)} deposit` : null,
      item.furnishing && readable(item.furnishing),
      item.floorNumber != null && item.floorNumber !== "" ? `Floor ${item.floorNumber}${item.totalFloors ? `/${item.totalFloors}` : ""}` : null,
    );
  }

  return details.filter((detail): detail is string => Boolean(detail) && detail !== "Area NA").slice(0, 3);
};

export const isFreshListing = (createdAt?: string) => {
  if (!createdAt) return false;
  const created = new Date(createdAt).getTime();
  if (!Number.isFinite(created)) return false;
  return Date.now() - created <= 1000 * 60 * 60 * 24 * 30;
};

const normalizeR2Url = (url?: string | null): string => {
  if (!url) return "";
  return cdnImageUrl(url);
};

export function toResultCardProps(item: PropertySearchItem): ResultCardProps {
  return {
    id: item.id,
    slug: item.slug,
    title: item.title,
    subtitle: [item.locality, item.subLocality, item.cityName].filter(Boolean).join(" · "),
    price: money(item.price, item.listingType, item.currencyCode, item.priceUnit, item.priceType),
    area: area(item),
    owner: postedAsLabel(item.postedAs),
    bedrooms: item.bedrooms,
    bathrooms: item.bathrooms,
    // Most specific first: "Commercial Shops" beats "Retail".
    type: displayWord(
      item.propertySubCategory?.name ||
        item.propertySubCategoryName ||
        item.propertySubType?.name ||
        item.propertySubTypeName || item.propertyType?.name || item.propertyTypeName,
      countryOfCurrency(item.currencyCode),
    ),
    listingType: item.listingType,
    resCom: item.resCom,
    decisionDetails: decisionDetails(item),
    isNew: isFreshListing(item.createdAt),
    isVerified: item.qcStatus === "APPROVED",
    isBoosted: item.isBoosted,
    isSponsored: item.isSponsored,
    saleType: item.saleType ?? null,
    boostTier: item.boostTier,
    posterBadge: postedAsLabel(item.postedAs),
    ownerId: item.ownerId ?? item.createdById ?? undefined,
    images: Array.from(
      new Set(
        [item.thumbnailUrl, ...(item.media?.map((m) => m.url) ?? [])]
          .filter((u): u is string => Boolean(u))
          .map(normalizeR2Url)
      )
    ),
  };
}

const isCoworkingItem = (item: PropertySearchItem) =>
  Boolean(item.priceUnit) ||
  isCoworkingListing({
    propertySubCategorySlug: item.propertySubCategorySlug,
    propertySubCategory: item.propertySubCategory,
    officeType: item.officeType,
  });
