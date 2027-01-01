// Small derivations from the form state: the "2 BHK" style configuration label
// and a suggested listing title.

import { PROPERTY_SUBTYPES } from "@/constants/backend-schema";
import { YEARLY_RENT } from "@/lib/rentPeriod";
import { COWORKING_SUBCATEGORY_SLUG, hoursLine, inclusionLabel, monthlySeatPrice, summarizePlans } from "@/features/coworking/model";
import type { PropertyListingFormValues } from "@/types/propertyListing.types";
import { getCountry } from "@/config/countries";
import { predicates } from "./conditions";
import { localTypeName, term } from "./terms";
import { formatMoney, formatMoneyShort, moneyPrefix } from "@/lib/money";
import { pgLegacyFlags } from "../pgRoomFeatures";

const subTypeName = (slug?: string, countryCode?: string) =>
  localTypeName(slug, countryCode, PROPERTY_SUBTYPES.find((s) => s.slug === slug)?.name ?? "Property");

/** e.g. "3 BHK", "Studio", "Plot", "Office", "2 Sharing in Student Lodge". */
export function deriveConfiguration(v: PropertyListingFormValues): string {
  const slug = v.context.propertySubTypeSlug ?? "";
  if (slug.includes("plot-land")) return "Plot";
  if (slug === "1rk-studio-apartment") return "Studio";
  if (v.context.listingType === "PG") {
    const accTypeMap: Record<string, string> = {
      LODGE: "Student Lodge",
      PG: "PG",
      HOSTEL: "Hostel",
      STUDENT_ROOM: "Student Room",
    };
    const accType = (v.details?.accommodationType && accTypeMap[v.details.accommodationType]) || "PG / Lodge";
    if (v.details?.pricingBasis === "PER_ROOM") {
      const cap = v.details?.maxPersonsInRoom ? ` (${v.details.maxPersonsInRoom} Person Room)` : " (Full Room)";
      return `${accType}${cap}`;
    }
    const share = v.details?.sharingType ? `${v.details.sharingType} Bed` : "Bed";
    return `${share} in ${accType}`;
  }
  const cc = v.location?.countryCode;
  if (v.context.resCom === "COMMERCIAL") return subTypeName(slug, cc);
  const beds = v.details.bedrooms;
  return beds ? `${beds}${beds >= 6 ? "+" : ""} ${term("bedroomUnit", cc, "BHK")}` : subTypeName(slug, cc);
}

const listingVerb: Record<string, string> = { SELL: "for Sale", RENT: "for Rent", PG: "for Stay" };

/** e.g. "3 BHK Apartment for Rent in Whitefield, Bengaluru". */
export function suggestTitle(v: PropertyListingFormValues): string {
  const config = isCoworkingForm(v) ? "" : deriveConfiguration(v);
  const name = isCoworkingForm(v) ? "Co-working Space" : subTypeName(v.context.propertySubTypeSlug, v.location?.countryCode);
  const verb = listingVerb[v.context.listingType] ?? "";
  const sectorStr = v.location?.sectorNumber
    ? v.location.sectorNumber.toLowerCase().startsWith("sector")
      ? v.location.sectorNumber
      : `Sector ${v.location.sectorNumber}`
    : undefined;
  const where = [
    v.location?.societyOrProjectName,
    sectorStr,
    v.location?.subLocality,
    v.location?.locality,
    v.location?.cityName,
  ]
    .filter(Boolean)
    .join(", ");

  // Don't repeat: if config is equal to or already contained in the type name (Plot, Studio, Commercial), use name alone.
  const head =
    !config || name.toLowerCase().includes(config.toLowerCase()) || config.toLowerCase() === name.toLowerCase()
      ? name
      : `${config} ${name}`;
  return [head, verb, where && `in ${where}`].filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
}

/** Generates a comprehensive, professional AI property description based on selected details. */
export function suggestDescription(v: PropertyListingFormValues): string {
  const country = getCountry(v.location?.countryCode);
  // Money and numbers in the listing country's format (India: ₹12,34,567).
  const money = (n: number) => formatMoney(n, country.code);
  const sym = moneyPrefix(country.code);
  const num = (n: number) => n.toLocaleString(country.locale);
  const slug = v.context.propertySubTypeSlug ?? "";
  const typeName = subTypeName(slug, country.code);
  const verb = listingVerb[v.context.listingType] ?? "for Sale";
  const isPlotOrLand = slug.includes("plot-land") || v.context.propertyTypeSlug === "plot-land";
  const isCommercial = v.context.resCom === "COMMERCIAL";

  const config = deriveConfiguration(v);
  const propertyLabel =
    !config || typeName.toLowerCase().includes(config.toLowerCase()) || config.toLowerCase() === typeName.toLowerCase()
      ? typeName
      : `${config} ${typeName}`;

  const sectorStr = v.location?.sectorNumber
    ? v.location.sectorNumber.toLowerCase().startsWith("sector")
      ? v.location.sectorNumber
      : `Sector ${v.location.sectorNumber}`
    : undefined;

  const fullAddressStr = [
    v.location?.buildingName,
    v.location?.societyOrProjectName,
    sectorStr,
    v.location?.subLocality,
    v.location?.locality,
    v.location?.cityName,
  ]
    .filter(Boolean)
    .join(", ");

  // Co-working: describe the centre (plans, seats, hours, inclusions), not an office lease.
  if (isCoworkingForm(v)) return coworkingDescription(v, fullAddressStr, country.code);

  const parts: string[] = [];

  // PG / Lodge / Student accommodation intro & details
  if (v.context.listingType === "PG") {
    const acc =
      v.details?.accommodationType === "LODGE"
        ? "student lodge"
        : v.details?.accommodationType === "HOSTEL"
        ? "hostel"
        : "PG / student accommodation";
    const forWhom =
      v.details?.pgFor === "BOYS"
        ? "boys / male students"
        : v.details?.pgFor === "GIRLS"
        ? "girls / female students"
        : "students and working professionals";
    parts.push(`Well-maintained ${acc} suitable for ${forWhom}${fullAddressStr ? ` situated at ${fullAddressStr}` : ""}.`);

    if (v.details?.pricingBasis === "PER_ROOM") {
      const cap = v.details?.maxPersonsInRoom ? `accommodates up to ${v.details.maxPersonsInRoom} students` : "entire room";
      parts.push(`Available on a room-wise rental basis (${cap}).`);
    } else if (v.details?.sharingType) {
      parts.push(`Offered on a ${v.details.sharingType} sharing bed basis.`);
    }

    if (v.details?.foodOption === "INCLUDED") {
      const meal = v.details?.mealType ? ` (${v.details.mealType.replace(/_/g, " ").toLowerCase()})` : "";
      parts.push(`Fresh hygienic meals included in monthly rent${meal}.`);
    } else if (v.details?.foodOption === "OPTIONAL_MESS") {
      const fee = v.details?.messCharges ? ` at ${money(v.details.messCharges)}/month` : "";
      parts.push(`Optional mess / tiffin service available${fee}.`);
    } else if (v.details?.foodOption === "SELF_COOKING") {
      parts.push("Self-cooking kitchen space and gas provision available.");
    }

    if (v.details?.electricityType === "INCLUDED") {
      parts.push("Electricity charges are included in the rent.");
    } else if (v.details?.electricityType === "SUB_METER") {
      const rate = v.details?.electricityRatePerUnit ? ` (${sym}${v.details.electricityRatePerUnit}/unit)` : "";
      parts.push(`Electricity billed as per sub-meter reading${rate}.`);
    } else if (v.details?.electricityType === "FIXED_MONTHLY") {
      const fee = v.details?.electricityMonthlyCharge ? ` (${sym}${v.details.electricityMonthlyCharge}/mo)` : "";
      parts.push(`Fixed monthly electricity surcharge applies${fee}.`);
    }

    const amenitiesList: string[] = [];
    const pg = pgLegacyFlags(v);
    if (v.details?.attachedBathroom) amenitiesList.push("attached washroom");
    if (pg.hasStudyTable) amenitiesList.push("study desk & chair");
    if (pg.hasRoWater) amenitiesList.push("RO clean drinking water");
    if (pg.hasPowerBackup) amenitiesList.push("power backup / inverter");
    if (pg.acAvailable) amenitiesList.push("AC / air cooler");
    if (amenitiesList.length > 0) {
      parts.push(`Features include ${amenitiesList.join(", ")}.`);
    }

    if (v.details?.gateClosingTime && v.details.gateClosingTime !== "NO_RESTRICTION") {
      parts.push(`Main gate closing time: ${v.details.gateClosingTime.replace(/_/g, " ")}.`);
    }

    if (v.pricing?.price) {
      const basis = v.details?.pricingBasis === "PER_ROOM" ? "room / month" : "bed / month";
      parts.push(`Rent: ${money(v.pricing.price)} per ${basis}.`);
    }

    parts.push("Peaceful environment with close proximity to coaching institutes, colleges, and daily markets.");
    return parts.join(" ");
  }

  // 1. Intro sentence for residential/commercial/plot
  if (fullAddressStr) {
    parts.push(`Presenting a well-located ${propertyLabel} ${verb} in the prime area of ${fullAddressStr}.`);
  } else {
    parts.push(`Presenting an attractive ${propertyLabel} ${verb}, ideal for modern development.`);
  }

  // 2. Plot / Land Specific Specs
  if (isPlotOrLand) {
    const area = v.details?.plotArea || v.details?.carpetArea || v.details?.builtUpArea;
    const rawUnit = v.details?.plotAreaUnit || v.details?.carpetAreaUnit || "sq.ft";
    const unit = rawUnit.replace(/_/g, ".").toLowerCase();

    if (area) {
      parts.push(`The property spans an impressive plot area of ${num(area)} ${unit}.`);
    }
    if (v.details?.plotLength && v.details?.plotBreadth) {
      parts.push(`Plot dimensions: ${v.details.plotLength} ft x ${v.details.plotBreadth} ft.`);
    }
    if (v.details?.floorsAllowed) {
      parts.push(`Approved for construction up to ${v.details.floorsAllowed} floors.`);
    }
  } else {
    // 3. Residential / Commercial Layout & Specs
    const layoutDetails: string[] = [];
    if (!isCommercial) {
      if (v.details?.bedrooms) layoutDetails.push(`${v.details.bedrooms} bedroom${v.details.bedrooms > 1 ? "s" : ""}`);
      if (v.details?.bathrooms) layoutDetails.push(`${v.details.bathrooms} bathroom${v.details.bathrooms > 1 ? "s" : ""}`);
      if (v.details?.balconies) layoutDetails.push(`${v.details.balconies} balcony${v.details.balconies > 1 ? "s" : ""}`);
    }

    const area = v.details?.carpetArea || v.details?.builtUpArea || v.details?.plotArea;
    const rawUnit = v.details?.carpetAreaUnit || v.details?.builtUpAreaUnit || "sq.ft";
    const unit = rawUnit.replace(/_/g, ".").toLowerCase();

    let specSentence = "";
    if (layoutDetails.length > 0 && area) {
      specSentence = `The property features ${layoutDetails.join(", ")}, spanning a total area of ${num(area)} ${unit}.`;
    } else if (area) {
      specSentence = `The property spans a total area of ${num(area)} ${unit}.`;
    } else if (layoutDetails.length > 0) {
      specSentence = `The unit is efficiently designed with ${layoutDetails.join(", ")}.`;
    }

    if (v.details?.totalFloors) {
      const floor = String(v.details.floorNumber ?? "").toLowerCase().replace(/_/g, " ");
      const storeys = `a ${v.details.totalFloors}-storey building`;
      if (/^floor \d+$/.test(floor)) specSentence += ` Situated on ${floor} of ${storeys}.`;
      else if (floor) specSentence += ` Situated on the ${/basement|terrace/.test(floor) ? floor : `${floor} floor`} of ${storeys}.`;
      else if (predicates.showFloorNumber(v)) specSentence += ` It is in ${storeys}.`;
      else specSentence += ` It has ${v.details.totalFloors} ${Number(v.details.totalFloors) === 1 ? "floor" : "floors"}.`;
    }

    if (v.details?.propertyFacing) {
      specSentence += ` The property faces ${v.details.propertyFacing.replace(/_/g, " ")} ensuring excellent natural light and ventilation.`;
    }

    if (specSentence) parts.push(specSentence);

    if (v.amenities?.furnishing) {
      const furn = v.amenities.furnishing.replace(/_/g, " ").toLowerCase();
      parts.push(`The property comes ${furn} with quality fixtures and essential fittings.`);
    }
  }

  // 4. Financials & Pricing
  if (v.pricing?.price) {
    // Lakh countries keep the historical "₹ 1.25 Cr" / "₹ 45.00 Lakh" wording; others "AED 1.2 Million".
    const p = v.pricing.price;
    const formattedP =
      country.bigNumbers !== "lakh"
        ? formatMoneyShort(p, country.code, { units: "long" })
        : p >= 10000000
          ? `${country.currencySymbol} ${(p / 10000000).toFixed(2)} Cr`
          : p >= 100000
            ? `${country.currencySymbol} ${(p / 100000).toFixed(2)} Lakh`
            : `${country.currencySymbol} ${num(p)}`;
    const nego = v.pricing.priceNegotiable ? " (price negotiable)" : "";
    const per = v.pricing.rentPeriod === YEARLY_RENT && v.context.listingType === "RENT" ? " per year" : "";
    parts.push(`Offered at an attractive price of ${formattedP}${per}${nego}.`);
  }

  // 5. Closing Location Advantages
  parts.push("Conveniently situated with seamless connectivity to main roads, commercial hubs, and essential facilities.");

  return parts.join(" ");
}

const isCoworkingForm = (v: PropertyListingFormValues) =>
  v.context.propertySubTypeSlug === "office" &&
  (v.context.propertySubCategorySlug === COWORKING_SUBCATEGORY_SLUG || v.details?.officeType === "CO_WORKING");

/** e.g. "Co-working space at Prestige Cube, Koramangala, Bengaluru, run by Awfis, with 420 seats (65 available now). ..." */
function coworkingDescription(v: PropertyListingFormValues, where: string, currency: string): string {
  const d = v.details ?? {};
  const plans = (d.coworkingPlans ?? []).filter((p) => p && p.isAvailable !== false);
  const seats = d.maxNoOfSeats
    ? ` with ${d.maxNoOfSeats} seats${d.seatsAvailable ? ` (${d.seatsAvailable} available now)` : ""}`
    : "";
  const parts = [`Co-working space${where ? ` at ${where}` : ""}${d.workspaceOperator ? `, run by ${d.workspaceOperator}` : ""}${seats}.`];

  const offered = summarizePlans(plans);
  if (offered) parts.push(`Plans: ${offered}.`);
  const seatPrices = plans.map(monthlySeatPrice).filter((n): n is number => n != null);
  if (seatPrices.length) parts.push(`Seats from ${formatMoney(Math.round(Math.min(...seatPrices)), currency)} per seat a month.`);

  const hours = hoursLine(d);
  if (hours) parts.push(`${hours}.`);
  const inclusions = (d.workspaceInclusions ?? []).slice(0, 6).map((i) => inclusionLabel(i).toLowerCase());
  if (inclusions.length) parts.push(`Includes ${inclusions.join(", ")}.`);
  if (d.lockInMonths) parts.push(`Minimum lock-in ${d.lockInMonths} month${d.lockInMonths === 1 ? "" : "s"}.`);
  parts.push("Book a visit to see the space.");
  return parts.join(" ");
}
