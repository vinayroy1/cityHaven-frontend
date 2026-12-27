// "Tell us about your property" — one scrollable step whose sections/fields are
// gated by the predicate registry. Every field is tied to a Basic-Details
// selection (listing type + category + sub-type); nothing generic is asked.

import { preset } from "../conditions";
import { hideForCoworking } from "../coworkingScope";
import { OPEN_DAYS, WORKSPACE_INCLUSIONS } from "@/features/coworking/model";
import {
  accommodationTypeOptions,
  ageOfPropertyOptions,
  areaUnitOptions,
  businessUseOptions,
  constructionStatusOptions,
  constructionTypeOptions,
  electricityTypeOptions,
  facingOptions,
  fireSafetyOptions,
  floorOptions,
  foodOptionOptions,
  furnishingItems,
  furnishingOptions,
  gateClosingTimeOptions,
  kitchenTypeOptions,
  lengthUnitOptions,
  locatedNearOptions,
  mealTypeOptions,
  officeTypeOptions,
  otherRoomsOptions,
  ownershipOptions,
  pantryTypeOptions,
  pgForOptions,
  possessionByOptions,
  pricingBasisOptions,
  qualityRatingOptions,
  sharingTypeOptions,
} from "../options";
import type { FieldConfig, Option, SectionConfig, StepConfig } from "../types";

const measure = (id: string, label: string, extra?: Partial<FieldConfig>): FieldConfig => ({
  id,
  label,
  type: "measure",
  unitField: `${id}Unit`,
  unitOptions: areaUnitOptions,
  ...extra,
});

const counter = (id: string, label: string, extra?: Partial<FieldConfig>): FieldConfig => ({
  id,
  label,
  type: "counter",
  min: 0,
  max: 20,
  ...extra,
});

const num = (id: string, label: string, extra?: Partial<FieldConfig>): FieldConfig => ({
  id,
  label,
  type: "number",
  min: 0,
  ...extra,
});

// BHK quick-select — the primary residential descriptor.
const bhkOptions: Option[] = [
  { value: 1, label: "1 BHK / 1 RK" },
  { value: 2, label: "2 BHK" },
  { value: 3, label: "3 BHK" },
  { value: 4, label: "4 BHK" },
  { value: 5, label: "5 BHK" },
  { value: 6, label: "6+ BHK" },
];


const allProfileSections: StepConfig["sections"] = [
    {
      id: "titleDesc",
      title: "Title & description",
      fields: [
        {
          id: "meta.title",
          label: "Property title",
          type: "textarea",
          rows: 2,
          required: true,
          placeholder: "e.g. Spacious 3 BHK Apartment in Green View Residency, Koramangala",
          helpText: "A clear title with configuration + locality gets more views. Complete title is visible and editable.",
        },
        {
          id: "meta.description",
          label: "Description",
          type: "textarea",
          placeholder: "Describe the property, connectivity, nearby landmarks and what makes it special.",
        },
      ],
    },

    {
      id: "config",
      title: "Configuration",
      visibleWhen: { or: [preset("hasBhkConfig"), preset("isStudio"), preset("isPG"), preset("isHospitality")] },
      fields: [
        {
          id: "details.bedrooms",
          label: "Bedrooms",
          type: "chip-radio",
          options: bhkOptions,
          visibleWhen: preset("showBedrooms"),
          requiredWhen: { and: [preset("isResidential"), preset("isSellOrRent")] },
        },
        counter("details.bathrooms", "Bathrooms", {
          visibleWhen: preset("showBathrooms"),
          requiredWhen: { and: [preset("isResidential"), preset("isSellOrRent")] },
          max: 10,
          pills: [1, 2, 3, 4, 5],
        }),
        counter("details.balconies", "Balconies", { upFront: true, visibleWhen: preset("showBalconies"), max: 10, pills: [0, 1, 2, 3, 4] }),
      ],
    },

    {
      id: "area",
      title: "Area details",
      requiredHint: "Enter at least one area",
      // Co-working centres describe themselves by seats and plans, so area stays optional there.
      requireAny: { not: preset("isCoworking") },
      visibleWhen: preset("showAreaSection"),
      fields: [
        measure("details.carpetArea", "Carpet area", { visibleWhen: preset("showCarpetArea") }),
        measure("details.builtUpArea", "Built-up area", { visibleWhen: preset("showBuiltUpArea") }),
        measure("details.superBuiltUpArea", "Super built-up area", {
          visibleWhen: preset("showSuperBuiltUpArea"),
        }),
        measure("details.plotArea", "Plot area", {
          placeholder: "e.g. 1200",
          visibleWhen: preset("showPlotArea"),
          requiredWhen: preset("isPlot"),
        }),
        num("details.plotLength", "Plot length (ft.)", { placeholder: "e.g. 50", later: true, visibleWhen: preset("isPlot") }),
        num("details.plotBreadth", "Plot breadth (ft.)", { placeholder: "e.g. 30", later: true, visibleWhen: preset("isPlot") }),
      ],
    },

    {
      id: "layout",
      title: "Layout & floor",
      visibleWhen: {
        or: [
          preset("showKitchenType"),
          preset("showFloorNumber"),
          preset("showTotalFloors"),
          preset("showFloorsAllowed"),
          preset("showOpenSides"),
          preset("showPropertyFacing"),
        ],
      },
      fields: [
        {
          id: "details.kitchenType",
          label: "Kitchen type",
          type: "select",
          options: kitchenTypeOptions,
          visibleWhen: preset("showKitchenType"),
        },
        {
          id: "details.floorNumber",
          label: "Property on floor",
          type: "select",
          options: floorOptions,
          placeholder: "Choose floor",
          visibleWhen: preset("showFloorNumber"),
          requiredWhen: preset("isApartmentOrBuilder"),
        },
        num("details.totalFloors", "Total floors", {
          placeholder: "e.g. 12",
          visibleWhen: preset("showTotalFloors"),
          requiredWhen: preset("isApartmentOrBuilder"),
        }),
        num("details.floorsAllowed", "Floors allowed for construction", {
          visibleWhen: preset("showFloorsAllowed"),
        }),
        {
          id: "details.multiFloorSelect",
          label: "Unit spans multiple floors",
          type: "toggle",
          visibleWhen: preset("showMultiFloor"),
        },
        num("details.multiFloorNum", "Number of floors in this unit", {
          visibleWhen: { field: "details.multiFloorSelect", equals: true },
        }),
        counter("details.openSides", "Open sides", { visibleWhen: preset("showOpenSides"), max: 4, pills: [1, 2, 3, 4] }),
        num("details.staircases", "Staircases", { visibleWhen: preset("showStaircases") }),
        {
          id: "details.propertyFacing",
          label: "Property facing",
          placeholder: "Choose",
          type: "select",
          options: facingOptions,
          visibleWhen: preset("showPropertyFacing"),
        },
        {
          id: "details.widthOfFacingRoad",
          label: "Width of facing road",
          placeholder: "e.g. 30",
          type: "measure",
          unitField: "details.widthUnit",
          unitOptions: lengthUnitOptions,
          visibleWhen: preset("showWidthOfFacingRoad"),
        },
      ],
    },

    {
      id: "otherRooms",
      title: "Other rooms",
      visibleWhen: preset("showOtherRooms"),
      fields: [
        { id: "details.otherRooms", label: "Additional rooms", type: "chip-add", options: otherRoomsOptions },
      ],
    },

    {
      id: "furnishing",
      title: "Furnishing",
      mobileColumns: 2,
      visibleWhen: preset("showFurnishing"),
      fields: [
        {
          id: "amenities.furnishing",
          label: "Furnishing status",
          type: "chip-radio",
          // Optional for PG: nearly all are furnished, and "In the room" says what's there.
          requiredWhen: preset("isNotPG"),
          options: furnishingOptions,
        },
        ...furnishingItems.map<FieldConfig>((item) => ({
          id: `amenities.furnishingDetails.${item.key}`,
          label: item.label,
          type: "counter",
          tile: true,
          min: 0,
          max: 20,
          visibleWhen: { and: [preset("isNotPG"), { field: "amenities.furnishing", in: item.modes }] },
        })),
        {
          // PG: tenants rent a bed / room, so "what's in the room" chips, not counts of chimneys.
          id: "amenities.furnishingDetails",
          label: "In the room",
          type: "chip-flags",
          numericFlags: true,
          hideOptionalTag: true,
          // Shown unless the PG is marked unfurnished (furnishing is optional for PG).
          visibleWhen: { and: [preset("isPG"), { field: "amenities.furnishing", notEquals: "UNFURNISHED" }] },
          options: [
            ["wardrobe", "Wardrobe"], ["ac", "AC"], ["cooler", "Cooler"], ["geyser", "Geyser"], ["fans", "Fan"],
            ["lights", "Lights"], ["studyTable", "Study table"], ["balcony", "Balcony"], ["refrigerator", "Fridge"],
            ["tv", "TV"], ["washingMachine", "Washing machine"],
          ].map(([key, label]) => ({ value: `amenities.furnishingDetails.${key}`, label })),
        },
      ],
    },

    {
      id: "pg",
      title: "PG / Hostel / Lodge Accommodation Details",
      visibleWhen: preset("isPG"),
      fields: [
        {
          id: "details.accommodationType",
          label: "Accommodation category",
          type: "chip-radio",
          options: accommodationTypeOptions,
          required: true,
        },
        {
          id: "details.pgFor",
          label: "Available for (Gender / Occupant)",
          type: "chip-radio",
          options: pgForOptions,
          required: true,
        },
        {
          id: "details.availableFor",
          label: "Preferred tenant",
          type: "chip-radio",
          options: [
            { value: "STUDENTS", label: "Students" },
            { value: "WORKING_PROFESSIONALS", label: "Working pros" },
            { value: "ANY", label: "Anyone" },
          ],
        },
        {
          id: "details.pricingBasis",
          label: "Pricing & room model",
          type: "chip-radio",
          options: pricingBasisOptions,
          required: true,
        },

        // Per-room fields (when renting entire room)
        counter("details.maxPersonsInRoom", "Max students / persons allowed per room", {
          visibleWhen: preset("isPgRoomBasis"),
          min: 1,
          max: 6,
        }),
        counter("details.totalRoomsAvailable", "Total vacant rooms available", {
          visibleWhen: preset("isPgRoomBasis"),
          min: 1,
          max: 50,
        }),

        // Per-bed fields (when renting per bed/seat)
        {
          id: "details.sharingType",
          label: "Room sharing (Capacity)",
          type: "select",
          options: sharingTypeOptions,
          visibleWhen: preset("isPgBedBasis"),
        },
        counter("details.totalBeds", "Total beds in property", {
          visibleWhen: preset("isPgBedBasis"),
          max: 100,
        }),
        counter("details.availableBeds", "Vacant beds currently available", {
          visibleWhen: preset("isPgBedBasis"),
          max: 100,
        }),

        // Food & Mess Policy
        {
          id: "details.foodOption",
          label: "Food & mess facility",
          type: "chip-radio",
          options: foodOptionOptions,
          required: true,
        },
        {
          id: "details.mealType",
          label: "Meals included in rent",
          type: "select",
          options: mealTypeOptions,
          visibleWhen: preset("pgHasFoodIncluded"),
        },
        num("details.messCharges", "Optional mess charges ({currency} / month)", {
          visibleWhen: preset("pgHasOptionalMess"),
          min: 0,
        }),

        // Electricity Policy
        {
          id: "details.electricityType",
          label: "Electricity billing terms",
          type: "chip-radio",
          options: electricityTypeOptions,
          required: true,
        },
        num("details.electricityRatePerUnit", "Electricity rate per unit ({currency} / unit)", {
          visibleWhen: preset("pgHasSubMeter"),
          min: 0,
        }),
        num("details.electricityMonthlyCharge", "Fixed monthly electricity fee ({currency} / month)", {
          visibleWhen: preset("pgHasFixedElectricity"),
          min: 0,
        }),

        // Room basics
        { id: "details.attachedBathroom", label: "Attached washroom (Private for room)", type: "toggle" },
        // Study table, AC / cooler and balcony are "In the room" chips; RO water and power backup are
        // under "What's included" — asked once each (see pgRoomFeatures.ts).

        // Gate closing time & rules
        {
          id: "details.gateClosingTime",
          label: "Gate closing time",
          type: "select",
          options: gateClosingTimeOptions,
        },
      ],
    },

    {
      id: "workspaceCentre",
      title: "Co-working centre",
      visibleWhen: preset("isCoworking"),
      fields: [
        { id: "details.workspaceOperator", label: "Operator / brand", type: "text", placeholder: "e.g. Awfis, WeWork, or your centre's name" },
        num("details.maxNoOfSeats", "Total seats", { resetOnHide: false, required: true, placeholder: "e.g. 150" }),
        num("details.seatsAvailable", "Seats available now", { placeholder: "e.g. 40" }),
        { id: "details.open24x7", label: "Open 24×7", type: "toggle" },
        {
          id: "details.openDays",
          label: "Open on",
          type: "chip-multi",
          options: OPEN_DAYS.map((d) => ({ value: d.value, label: d.label })),
          visibleWhen: { not: { field: "details.open24x7", equals: true } },
        },
        { id: "details.openingTime", label: "Opens at", type: "text", placeholder: "09:00", visibleWhen: { not: { field: "details.open24x7", equals: true } } },
        { id: "details.closingTime", label: "Closes at", type: "text", placeholder: "20:00", visibleWhen: { not: { field: "details.open24x7", equals: true } } },
        {
          id: "details.workspaceInclusions",
          label: "Included in the price",
          type: "chip-multi",
          options: WORKSPACE_INCLUSIONS.map((i) => ({ value: i.value, label: i.label })),
          weight: 2,
        },
      ],
    },
    {
      id: "commercial",
      title: "Commercial details",
      visibleWhen: preset("isCommercial"),
      fields: [
        // Co-working centres get their own seat / hours fields in the "workspaceCentre" section below.
        { id: "details.officeType", label: "Office type", type: "select", options: officeTypeOptions, visibleWhen: preset("isOfficeNotCoworking") },
        num("details.minNoOfSeats", "Min. seats", { placeholder: "e.g. 10", visibleWhen: preset("isOfficeNotCoworking"), resetOnHide: false }),
        num("details.maxNoOfSeats", "Max. seats", { placeholder: "e.g. 40", visibleWhen: preset("isOfficeNotCoworking"), resetOnHide: false }),
        counter("details.meetingRooms", "Meeting rooms", { visibleWhen: preset("isOffice") }),
        counter("details.cabins", "Cabins", { visibleWhen: preset("isOffice") }),
        num("details.workstations", "Workstations", { placeholder: "e.g. 30", fullRow: true, visibleWhen: preset("isOffice") }),
        {
          id: "ui.officeFacilities",
          label: "Facilities",
          type: "chip-flags",
          visibleWhen: preset("isOffice"),
          options: [
            { value: "details.washRoomAvailable", label: "Washroom" },
            { value: "amenities.conferenceRoom", label: "Conference room" },
            { value: "amenities.receptionArea", label: "Reception" },
          ],
        },
        { id: "amenities.pantryType", label: "Pantry", type: "select", fullRow: true, options: pantryTypeOptions, visibleWhen: preset("isOffice") },
        measure("details.shopFacadeSize", "Shop frontage", {
          placeholder: "e.g. 20",
          unitOptions: lengthUnitOptions,
          unitField: "details.shopFacadeSizeUnit",
          visibleWhen: preset("isShopCategory"),
        }),
        {
          id: "details.entranceWidth",
          label: "Entrance width",
          placeholder: "e.g. 10",
          type: "measure",
          unitField: "details.entranceWidthUnit",
          unitOptions: lengthUnitOptions,
          visibleWhen: preset("isRetail"),
        },
        // Yes / no: the old private / shared choice had nowhere to be saved.
        { id: "details.washRoomAvailable", label: "Washroom available", type: "toggle", visibleWhen: preset("isRetail") },
        {
          id: "details.locatedNear",
          label: "Located near",
          type: "chip-multi",
          options: locatedNearOptions,
          visibleWhen: preset("isRetail"),
        },
        {
          id: "details.suitableForBussinessType",
          label: "Suitable for business",
          type: "chip-multi",
          options: businessUseOptions,
          visibleWhen: preset("isShopCategory"),
        },
        counter("details.washrooms", "Washrooms", { visibleWhen: preset("isWarehouse") }),
        num("details.totalRooms", "Total rooms", { placeholder: "e.g. 20", visibleWhen: preset("isHospitality") }),
        {
          id: "details.qualityRating",
          label: "Quality / star rating",
          type: "select",
          options: qualityRatingOptions,
          visibleWhen: preset("isHospitality"),
        },
        {
          id: "details.ceilingHeight",
          label: "Ceiling height",
          type: "measure",
          unitField: "details.ceilingHeightUnit",
          unitOptions: lengthUnitOptions,
          placeholder: "e.g. 12",
          visibleWhen: { not: preset("isPlot") },
        },
      ],
    },

    {
      id: "legal",
      title: "Construction & legal",
      visibleWhen: preset("showLegalOrPlot"),
      fields: [
        {
          id: "availability.availabilityStatus",
          // The one status that is saved, shown on the property page and searched on.
          label: "Construction status",
          type: "chip-radio",
          required: true,
          visibleWhen: preset("showAvailabilityStatus"),
          options: constructionStatusOptions.concat(
            { value: "POSSESSION_SOON", label: "Possession soon" },
            { value: "NEW_LAUNCH", label: "New launch" },
          ),
        },
        {
          id: "availability.availableFrom",
          label: "Available from",
          type: "date",
          visibleWhen: preset("showAvailableFrom"),
        },
        {
          id: "availability.possessionBy",
          label: "Possession by",
          type: "select",
          fullRow: true,
          options: possessionByOptions,
          visibleWhen: { field: "availability.availabilityStatus", equals: "UNDER_CONSTRUCTION" },
        },
        {
          id: "availability.constructionType",
          label: "Construction type",
          type: "select",
          options: constructionTypeOptions,
          visibleWhen: preset("showConstructionType"),
        },
        {
          id: "details.ageOfProperty",
          label: "Age of property",
          type: "chip-radio",
          options: ageOfPropertyOptions,
          visibleWhen: preset("showAgeOfProperty"),
        },
        {
          id: "amenities.ownershipType",
          label: "Ownership",
          type: "chip-radio",
          requiredWhen: preset("isSell"),
          options: ownershipOptions,
          visibleWhen: preset("showOwnership"),
        },
        {
          id: "amenities.approvedBy",
          label: "Approved by",
          type: "chip-add",
          visibleWhen: preset("showAuthority"),
          options: [
            { value: "DDA", label: "DDA" },
            { value: "MCD", label: "MCD" },
            { value: "NDMC", label: "NDMC" },
            { value: "RERA", label: "RERA" },
            { value: "OTHER", label: "Other" },
          ],
        },
        { id: "amenities.boundaryWall", label: "Boundary wall", type: "toggle", visibleWhen: preset("showBoundaryWall") },
        {
          id: "amenities.fireSafety",
          label: "Fire safety",
          type: "chip-add",
          options: fireSafetyOptions,
          visibleWhen: preset("showFireSafety"),
        },
        { id: "amenities.fireNoc", label: "Fire NOC obtained", type: "toggle", visibleWhen: preset("showFireSafety") },
      ],
    },

    {
      id: "society",
      title: "Project details",
      visibleWhen: preset("showSociety"),
      fields: [
        // Society name is asked with the location. Towers / units only help a buyer judge a project,
        // so they are shown for sale listings only; for rent the whole section disappears.
        num("location.totalTowers", "Total towers", { placeholder: "e.g. 6", visibleWhen: { and: [preset("isApartmentOrBuilder"), preset("isSell")] } }),
        num("location.totalUnits", "Total units", { placeholder: "e.g. 480", visibleWhen: { and: [preset("isApartmentOrBuilder"), preset("isSell")] } }),
        // No second construction status / possession date here: those were never saved. See "legal" above.
      ],
    },

    {
      id: "liftsParking",
      title: "Lifts & parking",
      mobileColumns: 2,
      visibleWhen: preset("showLiftsAndParking"),
      fields: [
        { id: "details.lift", label: "Lift in the building", type: "toggle", visibleWhen: preset("showLift") },
        num("details.passengerLifts", "Passenger lifts", {
          visibleWhen: { and: [{ field: "details.lift", equals: true }, preset("showLiftCounts")] },
        }),
        num("details.serviceLifts", "Service lifts", {
          visibleWhen: { and: [{ field: "details.lift", equals: true }, preset("showLiftCounts")] },
        }),
        {
          // One row of chips: picking any marks parking as available. No separate "Parking available" question.
          id: "ui.parkingKinds",
          label: "Parking",
          type: "chip-flags",
          anyFlagPath: "amenities.parkingAvailable",
          visibleWhen: preset("showParking"),
          options: [
            { value: "amenities.privateParkingBasement", label: "Covered / basement" },
            { value: "amenities.privateParkingOutside", label: "Open / outside" },
            { value: "amenities.publicParking", label: "Public parking nearby" },
            { value: "amenities.multilevelParking", label: "Multilevel", visibleWhen: preset("isShopCategory") },
          ],
        },
        num("amenities.noOfParkings", "Number of parkings", {
          visibleWhen: { and: [{ field: "amenities.parkingAvailable", equals: true }, preset("showParkingCount")] },
        }),
      ],
    },
];

const pick = (ids: string[]) =>
  hideForCoworking(
    ids.map((id) => {
      const sec = (allProfileSections ?? []).find((x) => x.id === id);
      if (!sec) throw new Error(`profile section ${id} missing`);
      return sec;
    }),
  );

/** Title & description are auto-generated, so they're shown on the final review step. */
export const titleDescSection = pick(["titleDesc"])[0];

/** Optional extras under "More details": shown open (they matter to tenants and buyers), nothing required. */
const moreDetails = (sections: SectionConfig[]): SectionConfig[] =>
  sections.map((sec) => ({
    ...sec,
    group: "more",
    collapsible: true,
    defaultCollapsed: false,
    requireAny: undefined,
    requiredHint: undefined,
    fields: sec.fields.map(({ required: _r, requiredWhen: _rw, ...f }) => f),
  }));

// One step: the essentials up front (BHK, area, furnishing, PG / co-working / commercial basics), the rest optional.
export const propertyProfileStep: StepConfig = {
  id: "profile",
  label: "Property",
  title: "Tell us about your property",
  caption: "Rooms, area & furnishing",
  kind: "config",
  sections: [
    ...pick(["config", "area", "furnishing", "pg", "workspaceCentre", "commercial"]),
    ...moreDetails(pick(["layout", "otherRooms", "legal", "society", "liftsParking"])),
  ],
};
