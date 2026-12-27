// Rows for the property page: what the owner filled in about the place itself (office cabins, shop frontage,
// plot sides…). Empty, "no" and zero answers give no row.

import {
  businessUseOptions,
  constructionTypeOptions,
  facingOptions,
  kitchenTypeOptions,
  fireSafetyOptions,
  locatedNearOptions,
  officeTypeOptions,
  otherRoomsOptions,
  qualityRatingOptions,
} from "@/features/propertyListing/formConfig/options";
import type { Option } from "@/features/propertyListing/formConfig/types";

/** Stored as a list (["RETAIL"]) or as ticks ({ RERA: true, OTHER: false }). */
type Picks = string[] | Record<string, unknown> | string | null;

export type PlaceDetails = {
  officeType?: string | null;
  cabins?: number | null;
  meetingRooms?: number | null;
  minNoOfSeats?: number | null;
  maxNoOfSeats?: number | null;
  workstations?: number | null;
  ceilingHeight?: number | null;
  ceilingHeightUnit?: string | null;
  washRoomAvailable?: boolean | null;
  shopFacadeSize?: number | null;
  shopFacadeSizeUnit?: string | null;
  entranceWidth?: number | null;
  entranceWidthUnit?: string | null;
  suitableForBussinessType?: Picks;
  locatedNear?: Picks;
  qualityRating?: string | null;
  fireNoc?: boolean | null;
  fireSafety?: Picks;
  propertyFacing?: string | null;
  openSides?: number | null;
  boundaryWall?: boolean | null;
  floorsAllowed?: number | null;
  staircases?: number | null;
  otherRooms?: Picks;
  constructionType?: Picks;
  approvedBy?: Picks;
  kitchenType?: string | null;
  totalTowers?: number | null;
  totalUnits?: number | null;
};

type Row = { label: string; value?: string | number | null };

const label = (options: Option[], value?: string | null) =>
  value ? (options.find((o) => String(o.value) === value)?.label ?? value) : null;

function names(picks: Picks | undefined, options: Option[] = []): string | null {
  const keys = !picks ? [] : typeof picks === "string" ? [picks] : Array.isArray(picks) ? picks : Object.keys(picks).filter((k) => picks[k] === true);
  // "Other" on its own tells a buyer nothing.
  const known = keys.filter((k) => k !== "OTHER");
  return known.length ? known.map((k) => label(options, k)).join(", ") : null;
}

const yes = (v?: boolean | null) => (v ? "Yes" : null);
const count = (v?: number | null) => (v && v > 0 ? v : null);
const length = (v?: number | null, unit?: string | null) => (count(v) ? `${v} ${unit === "METER" ? "m" : "ft"}` : null);

function seats(min?: number | null, max?: number | null): string | null {
  const [lo, hi] = [count(min), count(max)];
  if (lo && hi && lo !== hi) return `${Math.min(lo, hi)} to ${Math.max(lo, hi)}`;
  return lo || hi ? String(hi ?? lo) : null;
}

/** Offices, shops, warehouses, hotels. */
export function commercialRows(p: PlaceDetails): Row[] {
  return [
    { label: "Office type", value: label(officeTypeOptions, p.officeType) },
    { label: "Cabins", value: count(p.cabins) },
    { label: "Meeting rooms", value: count(p.meetingRooms) },
    { label: "Seats", value: seats(p.minNoOfSeats, p.maxNoOfSeats) },
    { label: "Workstations", value: count(p.workstations) },
    { label: "Ceiling height", value: length(p.ceilingHeight, p.ceilingHeightUnit) },
    { label: "Washroom", value: yes(p.washRoomAvailable) },
    { label: "Shop frontage", value: length(p.shopFacadeSize, p.shopFacadeSizeUnit) },
    { label: "Entrance width", value: length(p.entranceWidth, p.entranceWidthUnit) },
    { label: "Suitable for", value: names(p.suitableForBussinessType, businessUseOptions) },
    { label: "Located near", value: names(p.locatedNear, locatedNearOptions) },
    { label: "Star rating", value: p.qualityRating === "NO_RATING" ? null : label(qualityRatingOptions, p.qualityRating) },
    { label: "Fire NOC", value: yes(p.fireNoc) },
    { label: "Fire safety", value: names(p.fireSafety, fireSafetyOptions) },
  ];
}

/** Any kind of property. */
export function buildingRows(p: PlaceDetails): Row[] {
  return [
    { label: "Facing", value: label(facingOptions, p.propertyFacing) },
    { label: "Open sides", value: count(p.openSides) },
    { label: "Boundary wall", value: yes(p.boundaryWall) },
    { label: "Floors allowed", value: count(p.floorsAllowed) },
    { label: "Staircases", value: count(p.staircases) },
    { label: "Additional rooms", value: names(p.otherRooms, otherRoomsOptions) },
    { label: "Kitchen", value: label(kitchenTypeOptions, p.kitchenType) },
    { label: "Towers in project", value: count(p.totalTowers) },
    { label: "Units in project", value: count(p.totalUnits) },
    { label: "Construction type", value: names(p.constructionType, constructionTypeOptions) },
    // The lister's word, not something we checked.
    { label: "Approved by (as stated by lister)", value: names(p.approvedBy) },
  ];
}
