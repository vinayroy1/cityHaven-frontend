// Where each question of the one-page listing form goes, for the property being listed:
//   first      type questions, above the location
//   main       required questions, after the location (photos and title/description apart)
//   about      optional: what describes this kind of place (office cabins, shop frontage, plot size)
//   key        optional: what everyone checks (floor, ownership, deposit, parking), beside the required ones
//   questions  a few more, asked one by one once everything required is filled
//   rest       every other optional question ("Add more details", opens after the last question)
// Nothing is dropped: an optional question that isn't picked for `about`, `key` or `questions` is in `rest`.

import { initialPropertyListingFormValues } from "../slice";
import { getValue, predicates } from "./conditions";
import { isPhotoSection } from "./steps";
import { isFieldShown, isSectionShown } from "./terms";
import type { FieldConfig, FormValues, SectionConfig, StepConfig } from "./types";
import { isFieldFilled } from "./validation";

export type GuidedQuestion = { id: string; title: string; hint?: string; section: SectionConfig };

export type ListingLayout = {
  first: SectionConfig[];
  main: SectionConfig[];
  about: SectionConfig | null;
  key: SectionConfig | null;
  photos: SectionConfig | null;
  titleDesc: SectionConfig | null;
  questions: GuidedQuestion[];
  rest: SectionConfig[];
};

const AMENITIES = "amenities-more";
const MAX_QUESTIONS = 5;

type Ask = { id: string; title: string; hint?: string; keys: string[] };

const FLOOR = ["details.floorNumber", "details.totalFloors"];
const PARKING = ["ui.parkingKinds", "amenities.noOfParkings"];
const LIFT = ["details.lift", "details.passengerLifts", "details.serviceLifts"];
const FURNITURE = "amenities.furnishingDetails.";

const ask = {
  lift: { id: "lift", title: "Is there a lift in the building?", keys: LIFT },
  facing: { id: "facing", title: "Which way does it face?", keys: ["details.propertyFacing"] },
  furniture: { id: "furniture", title: "What furniture is included?", keys: [FURNITURE] },
  maintenance: { id: "maintenance", title: "Is there a maintenance charge?", hint: "Leave it if it's included in the rent.", keys: ["pricing.maintenance"] },
  locatedInside: { id: "located-inside", title: "What is it located inside?", keys: ["context.locatedInsideSlug"] },
  openSides: { id: "open-sides", title: "How many sides are open?", keys: ["details.openSides"] },
  approvedBy: { id: "approved-by", title: "Who has approved it?", hint: "Tap all that apply.", keys: ["amenities.approvedBy"] },
  fire: { id: "fire", title: "What fire safety does it have?", keys: ["amenities.fireNoc", "amenities.fireSafety"] },
  road: { id: "road", title: "How wide is the road in front?", keys: ["details.widthOfFacingRoad"] },
  floorsAllowed: { id: "floors-allowed", title: "How many floors can be built?", keys: ["details.floorsAllowed"] },
  pgRoom: { id: "in-the-room", title: "What's in the room?", hint: "Tap all that apply.", keys: ["amenities.furnishingDetails"] },
  pgIncluded: { id: "included", title: "What's included?", hint: "Tap what tenants get.", keys: ["amenities.services", "amenities.powerBackup"] },
  pgBath: { id: "attached-washroom", title: "Does the room have an attached washroom?", keys: ["details.attachedBathroom"] },
  gate: { id: "gate", title: "When does the gate close?", keys: ["details.gateClosingTime"] },
  inclusions: { id: "inclusions", title: "What's included in the price?", hint: "Tap all that apply.", keys: ["details.workspaceInclusions"] },
  hours: { id: "hours", title: "When is it open?", keys: ["details.open24x7", "details.openDays", "details.openingTime", "details.closingTime"] },
  terms: { id: "terms", title: "Any contract terms?", keys: ["details.lockInMonths", "details.noticePeriodDays", "details.depositMonths"] },
} satisfies Record<string, Ask>;

const DEPOSIT = ["pricing.deposit"];
const AVAILABLE_FROM = ["availability.availableFrom"];
const AGE = ["details.ageOfProperty"];
/** Sale only (hidden for rent). Starts at "Ready to move", so it must be seen: buyers search on it. */
const STATUS = ["availability.availabilityStatus", "availability.possessionBy"];
const OWNERSHIP = ["amenities.ownershipType"];
const APPROVED_BY = ["amenities.approvedBy"];

/**
 * `about`: what describes this kind of place (cabins, frontage, plot size), in its own card. `key`: what every buyer or
 * tenant checks (status, floor, ownership, deposit, parking). `ask`: a few more, one by one. Most useful first;
 * questions that don't apply to the property are passed over.
 */
type Plan = { about?: { title: string; keys: string[] }; key: string[][]; ask: Ask[] };

function priorities(v: FormValues): Plan {
  const is = (name: string) => predicates[name](v);
  const rent = is("isRent");
  if (!getValue(v, "context.propertySubTypeSlug") && !is("isPG")) return { key: [], ask: [] };
  if (is("isPG")) {
    return {
      key: [DEPOSIT, AVAILABLE_FROM, ["details.availableFor"], ["details.sharingType"], ["details.availableBeds"]],
      ask: [ask.pgBath, ask.pgIncluded, ask.pgRoom, ask.gate],
    };
  }
  if (is("isPlot")) {
    return {
      about: {
        title: "About the plot",
        keys: ["details.plotLength", "details.plotBreadth", "details.propertyFacing", "details.widthOfFacingRoad", "amenities.boundaryWall"],
      },
      key: rent ? [DEPOSIT] : [OWNERSHIP, APPROVED_BY],
      ask: [ask.openSides, ask.floorsAllowed, ...(rent ? [ask.approvedBy] : [])],
    };
  }
  if (is("isCoworking")) {
    return {
      key: [STATUS, ["details.workspaceOperator"], ["details.seatsAvailable"], FLOOR, ...(rent ? [] : [OWNERSHIP]), PARKING],
      ask: [ask.inclusions, ask.hours, ask.terms, ask.lift, ask.locatedInside],
    };
  }
  // What a buyer or a tenant of any building checks first.
  const terms = rent ? [DEPOSIT, AVAILABLE_FROM] : [STATUS];
  const saleOnly = rent ? [] : [AGE, OWNERSHIP];
  if (is("isOffice")) {
    return {
      about: {
        title: "About the office",
        keys: ["details.cabins", "details.meetingRooms", "details.minNoOfSeats", "details.maxNoOfSeats", "details.workstations", "ui.officeFacilities", "amenities.pantryType"],
      },
      key: [...terms, FLOOR, ...saleOnly, PARKING],
      ask: [ask.lift, ask.locatedInside, ask.fire, ask.maintenance],
    };
  }
  if (is("isRetail")) {
    return {
      about: {
        title: is("isShopCategory") ? "About the shop" : "About the showroom",
        keys: ["details.shopFacadeSize", "details.entranceWidth", "details.ceilingHeight", "details.washRoomAvailable", "details.suitableForBussinessType", "details.locatedNear"],
      },
      key: [...terms, FLOOR, ...saleOnly, PARKING],
      ask: [ask.locatedInside, ask.lift, ask.fire, ask.road, ask.maintenance],
    };
  }
  if (is("isCommercial")) {
    return {
      about: {
        title: is("isHospitality") ? "About the hotel" : "About the building",
        keys: ["details.totalRooms", "details.bathrooms", "details.qualityRating", "details.washrooms", ...(is("isHospitality") ? [] : ["details.ceilingHeight"]), "amenities.fireNoc", ...(is("isHospitality") ? [] : ["amenities.fireSafety"])],
      },
      key: [...terms, ["details.totalFloors"], ...saleOnly, PARKING],
      ask: [ask.lift, ask.fire, ask.facing, ask.maintenance],
    };
  }
  const floor = is("showFloorNumber") ? FLOOR : ["details.totalFloors"];
  return rent
    ? { key: [DEPOSIT, AVAILABLE_FROM, floor, PARKING], ask: [ask.lift, ask.furniture, ask.maintenance, ask.facing] }
    : { key: [STATUS, floor, AGE, OWNERSHIP, PARKING], ask: [ask.lift, ask.facing, ask.furniture, ask.maintenance] };
}

const keyOf = (f: FieldConfig) => f.key ?? f.id;
const matches = (f: FieldConfig, key: string) => (key.endsWith(".") ? f.id.startsWith(key) : keyOf(f) === key);

/** Fields narrow enough to sit two in a row on a phone. */
const NARROW = new Set(["number", "date", "select"]);

export function listingLayout(
  step: StepConfig,
  values: FormValues,
  /** Editing, staff and copied listings: no one-by-one questions, everything optional is in the list. */
  { guided = true }: { guided?: boolean } = {},
): ListingLayout {
  const sections = step.sections ?? [];
  const optional = sections.filter((s) => s.group === "more" && isSectionShown(s, values));
  const required = sections.filter((s) => s.afterLocation);
  const used = new Set<FieldConfig>();

  /** The optional fields behind these keys that apply to this property and aren't placed yet. */
  const take = (keys: string[]) => {
    const found = keys.flatMap((key) =>
      optional.flatMap((s) => s.fields.filter((f) => matches(f, key) && !used.has(f) && isFieldShown(f, values)).map((f) => ({ f, s }))),
    );
    found.forEach(({ f }) => used.add(f));
    return found;
  };

  const plan = priorities(values);
  /** One always-visible card of optional fields, or null when none apply. */
  const card = (id: string, title: string, keys: string[]): SectionConfig | null => {
    const fields = take(keys).map(({ f }) => ({ ...f, hideOptionalTag: true }));
    return fields.length ? { id, title, mobileColumns: 2, fields } : null;
  };
  const about = plan.about ? card("about", plan.about.title, plan.about.keys) : null;
  const key = card("key", "Good to add", plan.key.flat());

  const questions: GuidedQuestion[] = [];
  if (guided) {
    for (const { id, title, hint, keys } of plan.ask) {
      if (questions.length === MAX_QUESTIONS) break;
      const found = take(keys);
      if (!found.length) continue;
      const source = found[0].s;
      questions.push({
        id,
        title,
        hint,
        section: {
          id: `ask-${id}`,
          layout: source.layout,
          mobileColumns: source.mobileColumns ?? (found.every(({ f }) => NARROW.has(f.type)) ? 2 : undefined),
          fields: found.map(({ f }) => ({ ...f, hideOptionalTag: true })),
        },
      });
    }
  }

  const rest = optional
    .map((s) => ({ ...s, fields: s.fields.filter((f) => !used.has(f)).map((f) => ({ ...f, hideOptionalTag: true })) }))
    .filter((s) => s.fields.some((f) => isFieldShown(f, values)))
    // Amenities first: the most useful of these, and too long a list for a quick question.
    .sort((a, b) => Number(b.id === AMENITIES) - Number(a.id === AMENITIES));

  return {
    first: sections.filter((s) => !s.afterLocation && s.group !== "more"),
    main: required.filter((s) => !isPhotoSection(s) && s.id !== "titleDesc"),
    about,
    key,
    photos: required.find(isPhotoSection) ?? null,
    titleDesc: required.find((s) => s.id === "titleDesc") ?? null,
    questions,
    rest,
  };
}

/** Whether the person has answered this: a value the form started with (a switch at "no", 24×7 entry) doesn't count. */
export function isAnswered(field: FieldConfig, values: FormValues): boolean {
  if (field.type === "chip-flags") {
    return (field.options ?? []).some((o) => {
      const v = getValue(values, String(o.value));
      return v === true || Number(v) > 0;
    });
  }
  const v = getValue(values, field.id);
  if (v === false || !isFieldFilled(values, field.id)) return false;
  // Several amenity groups share one list: only this group's options count.
  if (Array.isArray(v)) return field.options ? field.options.some((o) => v.includes(o.value)) : v.length > 0;
  if (typeof v === "object") return Object.values(v as Record<string, unknown>).some(Boolean);
  if (field.type === "counter" && !field.pills && Number(v) === 0) return false;
  return v !== getValue(initialPropertyListingFormValues, field.id);
}
