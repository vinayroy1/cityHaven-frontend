import type { PropertyListingFormValues } from "@/types/propertyListing.types";
import { COWORKING_SUBCATEGORY_SLUG } from "@/features/coworking/model";
import { propertyTypes, propertySubTypeCatalog } from "./constants";
import { toIsoStringOrNull } from "@/lib/date";
import { getCountryProfile } from "@/config/countries";
import { pgLegacyFlags } from "./pgRoomFeatures";

const toNumber = (value?: string | number | null) => {
  if (value === null || value === undefined || value === "") return undefined;
  const num = Number(value);
  return Number.isFinite(num) ? num : undefined;
};

const stripEmpty = <T extends Record<string, unknown>>(obj: T): T => {
  const cleaned: Record<string, unknown> = {};
  Object.entries(obj).forEach(([key, value]) => {
    if (value === undefined || value === null) return;
    if (typeof value === "string" && value.trim() === "") return;
    if (typeof value === "object" && !Array.isArray(value) && Object.keys(value).length === 0) return;
    cleaned[key] = value;
  });
  return cleaned as T;
};

const floorEnumFromValue = (value?: string | number | null) => {
  if (value === null || value === undefined || value === "") return undefined;
  const allowed = [
    "LOWER_BASEMENT",
    "BASEMENT",
    "LOWER_GROUND",
    "GROUND",
    "ROOFTOP_TERRACE",
    ...Array.from({ length: 20 }, (_, i) => `FLOOR_${i + 1}`),
  ];
  const asString = typeof value === "number" ? value.toString() : `${value}`.toUpperCase();
  if (asString.startsWith("FLOOR_") && allowed.includes(asString)) return asString;
  const num = Number(asString.replace(/[^0-9]/g, ""));
  if (Number.isFinite(num) && allowed.includes(`FLOOR_${num}`)) return `FLOOR_${num}`;
  if (allowed.includes(asString)) return asString;
  return undefined;
};

/** Only what this country and this kind of poster are asked, so switching agent to owner drops the licence. */
const advertiserPayload = (v: PropertyListingFormValues) => {
  if (!getCountryProfile(v.location?.countryCode).legal.advertiserProof) return {};
  const agent = v.context?.postedAs === "AGENT";
  return {
    agentLicenceNumber: (agent && v.advertiser?.licenceNumber?.trim()) || undefined,
    adPermitNumber: v.advertiser?.permitNumber?.trim() || undefined,
    advertiserConfirmed: (!agent && v.advertiser?.confirmed === true) || undefined,
  };
};

/** Per year or per month where the form asks it (the UAE); monthly everywhere else. */
const rentPeriodOf = (pricing: PropertyListingFormValues["pricing"], countryCode?: string) =>
  (getCountryProfile(countryCode).money.yearlyRent && pricing.rentPeriod) || pricing.priceType || undefined;

/**
 * possessionStatus and constructionDone have no question of their own (they start at "ready"), but the property page
 * and search read them. They follow the construction status, so an unfinished property never shows as ready.
 */
const POSSESSION_FOR: Record<string, string> = {
  READY_TO_MOVE: "READY_TO_MOVE",
  UNDER_CONSTRUCTION: "UNDER_CONSTRUCTION",
  POSSESSION_SOON: "UNDER_CONSTRUCTION",
  NEW_LAUNCH: "LAUNCH",
};

export const mapFormToApiPayload = (form: PropertyListingFormValues) => {
  const { context, location, details, pricing, availability, amenities, meta, publishOptions } = form;

  const baseTitle = meta.title?.trim() || location.societyOrProjectName || location.address || "Property listing";

  const selectedType = propertyTypes.find((p) => p.id === `${context.propertyTypeId ?? ""}`);
  const selectedSubType = selectedType
    ? (propertySubTypeCatalog[selectedType.subTypeGroupSlug] ?? []).find((s) => s.id === `${context.propertySubTypeId ?? ""}`)
    : undefined;
  const selectedSubCategory = selectedSubType?.categories?.find((c) => c.id === `${context.propertySubCategoryId ?? ""}`);
  const selectedLocatedInside = selectedSubType?.locatedInsideOptions?.find((l) => l.id === `${context.locatedInsideId ?? ""}`);

  // The config-driven flow stores slugs directly; prefer them when present.
  const resolvedTypeSlug =
    context.propertyTypeSlug ||
    selectedType?.slug ||
    (context.resCom === "COMMERCIAL" ? "commercial" : context.listingType === "PG" ? "pg" : "residential");
  const resolvedSubTypeSlug = context.propertySubTypeSlug || selectedSubType?.slug;
  const resolvedSubCategorySlug = context.propertySubCategorySlug || selectedSubCategory?.slug;
  const resolvedLocatedInsideSlug = context.locatedInsideSlug || selectedLocatedInside?.slug;

  // The form select yields a single string (e.g. "RCC"); the API stores a record.
  const safeConstructionType =
    typeof availability.constructionType === "string" && availability.constructionType
      ? { [availability.constructionType]: true }
      : availability.constructionType && typeof availability.constructionType === "object"
        ? availability.constructionType
        : undefined;
  const safeApprovedBy = amenities.approvedBy && typeof amenities.approvedBy === "object" ? amenities.approvedBy : undefined;
  const safeFireSafety = amenities.fireSafety && typeof amenities.fireSafety === "object" ? amenities.fireSafety : undefined;
  const safeFacilities = amenities.facilities && typeof amenities.facilities === "object" ? amenities.facilities : undefined;
  const safeSocietyFeatures =
    amenities.societyFeatures && typeof amenities.societyFeatures === "object" ? amenities.societyFeatures : undefined;
  const safeReservedParking =
    amenities.reservedParking && typeof amenities.reservedParking === "object" ? amenities.reservedParking : undefined;
  const safeOtherRooms = details.otherRooms && typeof details.otherRooms === "object" ? details.otherRooms : undefined;

  const isPgListing = context.listingType === "PG" || resolvedTypeSlug === "pg";
  const pgFlags = isPgListing ? pgLegacyFlags(form) : undefined;
  const rawBedrooms = details.bedrooms;
  const cleanBedrooms = isPgListing
    ? undefined
    : rawBedrooms !== undefined && rawBedrooms !== null && !isNaN(Number(rawBedrooms)) && Number(rawBedrooms) > 0
      ? Math.round(Number(rawBedrooms))
      : undefined;

  const rawBalconies = details.balconies;
  const cleanBalconies = isPgListing
    ? undefined
    : rawBalconies !== undefined && rawBalconies !== null && !isNaN(Number(rawBalconies))
      ? Math.round(Number(rawBalconies))
      : undefined;

  const base = {
    title: baseTitle,
    description: meta.description?.trim() || undefined,
    listingType: context.listingType,
    resCom: context.resCom,
    postedAs: context.postedAs,
    ...advertiserPayload(form),
    // Only meaningful for sales; cleared otherwise so a SELL→RENT switch doesn't leave it behind.
    saleType: context.listingType === "SELL" && context.saleType ? context.saleType : null,
    propertyTypeSlug: resolvedTypeSlug,
    propertySubTypeSlug: resolvedSubTypeSlug,
    propertySubCategorySlug: resolvedSubCategorySlug,
    locatedInsideSlug: resolvedLocatedInsideSlug,
    organizationId: toNumber(context.organizationId),
    ownerId: context.ownerId ?? undefined,
    createdById: context.createdById ?? undefined,
    ownerName: context.ownerName || undefined,
    ownerContact: context.ownerContact || undefined,
    ownerPassword: context.ownerPassword || undefined,
    // Workflow-only values are persisted in draftState below. They must not be
    // duplicated at the top level because they are not Property model columns.
    adminNotes: context.adminNotes || undefined,
    status: publishOptions?.status || undefined,
    qcStatus: publishOptions?.qcRequired === false ? "APPROVED" : undefined,
    draftState: {
      ...((meta?.draftState as any) || {}),
      ownerName: context.ownerName || undefined,
      ownerContact: context.ownerContact || undefined,
      ownerPassword: context.ownerPassword || undefined,
      source: context.source || undefined,
      isAssistedListing: context.isAssistedListing ?? undefined,
      sendOwnerNotification: context.sendOwnerNotification ?? undefined,
      adminNotes: context.adminNotes || undefined,
    },

    // location (backend derives currencyCode from countryCode)
    countryCode: location.countryCode || undefined,
    cityId: toNumber(location.cityId),
    cityName: location.cityName || undefined,
    localityId: toNumber(location.localityId),
    locality: location.locality || undefined,
    subLocality: location.subLocality || undefined,
    sectorNumber: location.sectorNumber || undefined,
    projectId: toNumber(location.projectId),
    societyOrProjectName: location.societyOrProjectName || undefined,
    buildingName: location.buildingName || undefined,
    mall: location.mall || undefined,
    address: location.address || undefined,
    flatNumber: location.flatNumber || undefined,
    houseNumber: location.houseNumber || undefined,
    towerNumber: location.towerNumber || undefined,
    plotNumber: location.plotNumber || undefined,
    pincode: location.pincode || undefined,
    latitude: location.latitude ?? undefined,
    longitude: location.longitude ?? undefined,
    nearbyLandmarks: location.nearbyLandmarks || undefined,

    // details (structure)
    areaSize: details.areaSize ?? undefined,
    areaUnit: details.areaUnit || undefined,
    carpetArea: details.carpetArea ?? undefined,
    carpetAreaUnit: details.carpetAreaUnit || undefined,
    builtUpArea: details.builtUpArea ?? undefined,
    builtUpAreaUnit: details.builtUpAreaUnit || undefined,
    superBuiltUpArea: details.superBuiltUpArea ?? undefined,
    superBuiltUpAreaUnit: details.superBuiltUpAreaUnit || undefined,
    plotArea: details.plotArea ?? undefined,
    plotAreaUnit: details.plotAreaUnit || undefined,
    // superArea/minArea/maxArea not present in PropertyDetailsBlock; keep omitted
    plotLength: details.plotLength ?? undefined,
    plotBreadth: details.plotBreadth ?? undefined,
    widthOfFacingRoad: details.widthOfFacingRoad ?? undefined,
    widthUnit: details.widthUnit || undefined,
    entranceWidth: details.entranceWidth ?? undefined,
    entranceWidthUnit: details.entranceWidthUnit || undefined,
    ceilingWidth: details.ceilingWidth ?? undefined,
    ceilingWidthUnit: details.ceilingWidthUnit || undefined,
    bedrooms: cleanBedrooms,
    bathrooms: details.bathrooms ?? undefined,
    balconies: cleanBalconies,
    otherRooms: safeOtherRooms,
    totalFloors: details.totalFloors ?? undefined,
    floorNumber: floorEnumFromValue(details.floorNumber),
    floorsAllowed: details.floorsAllowed ?? undefined,
    lift: details.lift ?? undefined,
    propertyFacing: details.propertyFacing || undefined,
    roomType: details.roomType || undefined,
    pgFor: details.pgFor || undefined,
    sharingType: details.sharingType || undefined,
    mealType: details.mealType || undefined,
    officeType: details.officeType || undefined,
    sharingCapacity: details.sharingCapacity ?? undefined,
    totalBeds: details.totalBeds ?? undefined,
    availableBeds: details.availableBeds ?? undefined,
    foodIncluded:
      details.foodOption === "INCLUDED" ? true : details.foodIncluded ?? undefined,
    accommodationType: details.accommodationType || undefined,
    // PG-only fields: the form starts with PG defaults (PER_BED, NO_FOOD, NO_RESTRICTION) for every
    // listing, so they are sent only for PG; otherwise a house for sale would be stored as "per bed".
    pricingBasis: !isPgListing
      ? undefined
      : (resolvedSubTypeSlug === "pg-private-room" || details.roomType === "PRIVATE_ROOM")
        ? "PER_ROOM"
        : (details.pricingBasis || undefined),
    maxPersonsInRoom: details.maxPersonsInRoom ?? undefined,
    totalRoomsAvailable: details.totalRoomsAvailable ?? undefined,
    foodOption: isPgListing ? details.foodOption || undefined : undefined,
    messCharges: details.messCharges ?? undefined,
    electricityType: details.electricityType || undefined,
    electricityRatePerUnit: details.electricityRatePerUnit ?? undefined,
    electricityMonthlyCharge: details.electricityMonthlyCharge ?? undefined,
    hasStudyTable: pgFlags ? pgFlags.hasStudyTable : details.hasStudyTable ?? undefined,
    hasRoWater: pgFlags ? pgFlags.hasRoWater : details.hasRoWater ?? undefined,
    hasPowerBackup: pgFlags ? pgFlags.hasPowerBackup : details.hasPowerBackup ?? undefined,
    gateClosingTime: isPgListing ? details.gateClosingTime || undefined : undefined,
    acAvailable: pgFlags ? pgFlags.acAvailable : details.acAvailable ?? undefined,
    attachedBathroom: details.attachedBathroom ?? undefined,
    attachedBalcony: pgFlags ? pgFlags.attachedBalcony : details.attachedBalcony ?? undefined,
    availableFor: details.availableFor || undefined,
    maxNoOfSeats: details.maxNoOfSeats ?? undefined,
    minNoOfSeats: details.minNoOfSeats ?? undefined,
    noOfPrivateWashroom: details.noOfPrivateWashroom ?? undefined,
    noOfSharedWashroom: details.noOfSharedWashroom ?? undefined,
    washRoomAvailable: details.washRoomAvailable ?? undefined,
    totalRooms: details.totalRooms ?? undefined,
    meetingRooms: details.meetingRooms ?? undefined,
    cabins: details.cabins ?? undefined,
    washrooms: details.washrooms ?? undefined,
    multiFloorSelect: details.multiFloorSelect ?? undefined,
    multiFloorNum: details.multiFloorNum ?? undefined,
    openSides: details.openSides ?? undefined,
    staircases: details.staircases ?? undefined,
    zoneType: details.zoneType || undefined,
    suitableForBussinessType: details.suitableForBussinessType?.length ? details.suitableForBussinessType : undefined,
    shopFacadeSize: details.shopFacadeSize ?? undefined,
    shopFacadeSizeUnit: details.shopFacadeSize ? details.shopFacadeSizeUnit || undefined : undefined,
    locatedNear: details.locatedNear?.length ? details.locatedNear : undefined,
    passengerLifts: details.passengerLifts ?? undefined,
    serviceLifts: details.serviceLifts ?? undefined,
    qualityRating: details.qualityRating || undefined,
    workstations: details.workstations ?? undefined,
    ceilingHeight: details.ceilingHeight ?? undefined,
    ceilingHeightUnit: details.ceilingHeight ? details.ceilingHeightUnit || undefined : undefined,
    kitchenType: details.kitchenType || undefined,
    totalTowers: location.totalTowers ?? undefined,
    totalUnits: location.totalUnits ?? undefined,

    // pricing
    price: pricing.price ?? undefined,
    // "Monthly" etc. only applies to rent; the form defaults it, so don't send it with a sale.
    priceType: context.listingType === "RENT" ? rentPeriodOf(pricing, location?.countryCode) : undefined,
    pricePerSqFt: pricing.pricePerSqFt ?? undefined,
    pricePerUnitArea: pricing.pricePerUnitArea ?? undefined,
    pricePerUnitAreaUnit: pricing.pricePerUnitAreaUnit || undefined,
    priceNegotiable: typeof pricing.priceNegotiable === "boolean" ? pricing.priceNegotiable : undefined,
    priceInWords: pricing.priceInWords || undefined,
    deposit: pricing.deposit ?? undefined,
    maintenance: pricing.maintenance ?? undefined,
    // The form shows Monthly until another frequency is picked, so an amount without one is monthly.
    maintenancePaymentPeriod: pricing.maintenancePaymentPeriod || (pricing.maintenance ? "MONTHLY" : undefined),
    allInclusivePrice: typeof pricing.allInclusivePrice === "boolean" ? pricing.allInclusivePrice : undefined,
    taxAndGovtExcluded: typeof pricing.taxAndGovtExcluded === "boolean" ? pricing.taxAndGovtExcluded : undefined,
    inclusive: typeof pricing.inclusive === "boolean" ? pricing.inclusive : undefined,
    bookingAmount: pricing.bookingAmount ?? undefined,
    membershipCharge: pricing.membershipCharge ?? undefined,
    annualDuesPayable: pricing.annualDuesPayable ?? undefined,
    expectedRental: pricing.expectedRental ?? undefined,
    expectedAnnualReturns: pricing.expectedAnnualReturns ?? undefined,
    brokerage: pricing.brokerage ?? undefined,
    brokerageType: pricing.brokerageType || undefined,
    brokerageNegotiable: pricing.brokerageNegotiable ?? undefined,
    taxGovtCharges: pricing.taxGovtCharges ?? undefined,

    // availability / legal
    availabilityStatus: availability.availabilityStatus || undefined,
    availableFrom: toIsoStringOrNull(availability.availableFrom),
    possessionStatus: POSSESSION_FOR[availability.availabilityStatus ?? ""] ?? (availability.possessionStatus || undefined),
    possessionType: availability.possessionType || undefined,
    possessionBy: availability.possessionBy || undefined,
    possessionByMonth: availability.possessionByMonth ?? undefined,
    constructionDone: availability.availabilityStatus
      ? availability.availabilityStatus === "READY_TO_MOVE"
      : availability.constructionDone ?? undefined,
    constructionType: safeConstructionType,
    ownershipType: amenities.ownershipType || undefined,
    approvedBy: safeApprovedBy,
    boundaryWall: amenities.boundaryWall ?? undefined,
    fireNoc: amenities.fireNoc ?? undefined,
    authorityIds: amenities.authorityIds?.length ? amenities.authorityIds : undefined,
    ageOfProperty: details.ageOfProperty || availability.ageOfProperty || undefined,
    pantryType: amenities.pantryType || undefined,
    pantrySize: amenities.pantrySize ?? undefined,
    pantryUnit: amenities.pantryUnit || undefined,
    conferenceRoom: amenities.conferenceRoom ?? undefined,
    receptionArea: amenities.receptionArea ?? undefined,
    fireSafety: safeFireSafety,
    facilities: safeFacilities,
    societyFeatures: safeSocietyFeatures,
    parkingAvailable: amenities.parkingAvailable ?? undefined,
    privateParkingBasement: amenities.privateParkingBasement ?? undefined,
    privateParkingOutside: amenities.privateParkingOutside ?? undefined,
    publicParking: amenities.publicParking ?? undefined,
    noOfParkings: amenities.noOfParkings ?? undefined,
    reservedParking: safeReservedParking,
    centralAirConditioning: amenities.centralAirConditioning ?? undefined,
    oxygenDuct: amenities.oxygenDuct ?? undefined,
    ups: amenities.ups ?? undefined,

    aiMetadata: meta.aiMetadata ?? undefined,
    structure: stripEmpty({
      bedrooms: cleanBedrooms,
      bathrooms: details.bathrooms ?? undefined,
      balconies: cleanBalconies,
      washrooms: details.washrooms ?? undefined,
      meetingRooms: details.meetingRooms ?? undefined,
      cabins: details.cabins ?? undefined,
      totalRooms: details.totalRooms ?? undefined,
      totalFloors: details.totalFloors ?? undefined,
      floorsAllowed: details.floorsAllowed ?? undefined,
      openSides: details.openSides ?? undefined,
      staircases: details.staircases ?? undefined,
      multiFloorSelect: details.multiFloorSelect ?? undefined,
      multiFloorNum: details.multiFloorNum ?? undefined,
      areaSize: details.areaSize ?? undefined,
      builtUpArea: details.builtUpArea ?? undefined,
      carpetArea: details.carpetArea ?? undefined,
      superBuiltUpArea: details.superBuiltUpArea ?? undefined,
      plotArea: details.plotArea ?? undefined,
      plotLength: details.plotLength ?? undefined,
      plotBreadth: details.plotBreadth ?? undefined,
      widthOfFacingRoad: details.widthOfFacingRoad ?? undefined,
      widthUnit: details.widthUnit || undefined,
      // superArea/minArea/maxArea not captured in frontend form; omit
      areaUnit: details.areaUnit || undefined,
      roomType: details.roomType || undefined,
      sharingCapacity: details.sharingCapacity ?? undefined,
      availableBeds: details.availableBeds ?? undefined,
      foodIncluded: details.foodIncluded ?? undefined,
      acAvailable: pgFlags ? pgFlags.acAvailable : details.acAvailable ?? undefined,
      attachedBathroom: details.attachedBathroom ?? undefined,
      attachedBalcony: pgFlags ? pgFlags.attachedBalcony : details.attachedBalcony ?? undefined,
      pantryType: amenities.pantryType || undefined,
      pantrySize: amenities.pantrySize ?? undefined,
      pantryUnit: amenities.pantryUnit || undefined,
      furnishing: amenities.furnishing || undefined,
      furnishingDetails: amenities.furnishingDetails,
      conferenceRoom: amenities.conferenceRoom ?? undefined,
      receptionArea: amenities.receptionArea ?? undefined,
      // centralAirConditioning / ups / oxygenDuct not present in PropertyDetailsBlock typing; omit
      fireSafety: safeFireSafety,
      facilities: safeFacilities,
      societyFeatures: safeSocietyFeatures,
      parkingAvailable: amenities.parkingAvailable ?? undefined,
      privateParkingBasement: amenities.privateParkingBasement ?? undefined,
      privateParkingOutside: amenities.privateParkingOutside ?? undefined,
      publicParking: amenities.publicParking ?? undefined,
      noOfParkings: amenities.noOfParkings ?? undefined,
      reservedParking: safeReservedParking,
      centralAirConditioning: amenities.centralAirConditioning ?? undefined,
      oxygenDuct: amenities.oxygenDuct ?? undefined,
      ups: amenities.ups ?? undefined,
      totalBeds: details.totalBeds ?? undefined,
      lift: details.lift ?? undefined,
      maxNoOfSeats: details.maxNoOfSeats ?? undefined,
      minNoOfSeats: details.minNoOfSeats ?? undefined,
      noOfPrivateWashroom: details.noOfPrivateWashroom ?? undefined,
      noOfSharedWashroom: details.noOfSharedWashroom ?? undefined,
      washRoomAvailable: details.washRoomAvailable ?? undefined,
      ceilingWidth: details.ceilingWidth ?? undefined,
      ceilingWidthUnit: details.ceilingWidthUnit || undefined,
      entranceWidth: details.entranceWidth ?? undefined,
      entranceWidthUnit: details.entranceWidthUnit || undefined,
      floorNumber: floorEnumFromValue(details.floorNumber),
      passengerLifts: details.passengerLifts ?? undefined,
      serviceLifts: details.serviceLifts ?? undefined,
      shopFacadeSize: details.shopFacadeSize ?? undefined,
      locatedNear: details.locatedNear?.length ? details.locatedNear : undefined,
      suitableForBussinessType: details.suitableForBussinessType?.length ? details.suitableForBussinessType : undefined,
      qualityRating: details.qualityRating || undefined,
    }),
  };

  // API expects amenity objects; convert if present
  // Chip values are amenity slugs; the backend resolves them to DB ids.
  // Non-string values (legacy drafts that stored the old hardcoded ids, which
  // never matched the DB) are dropped rather than saved as the wrong amenity.
  const amenitySlugs = (amenities.amenityIds ?? []).filter((v): v is string => typeof v === "string" && v.length > 0);
  const amenityPayload = amenitySlugs.length
    ? {
        amenities: amenitySlugs.map((slug) => ({ amenitySlug: slug, value: true })),
      }
    : {};

  // Extract uploaded media items from draft state
  const draftUploads = (meta?.draftState as any)?.mediaUploads as Array<any> | undefined;
  const mediaPayload = Array.isArray(draftUploads) && draftUploads.length
    ? {
        media: draftUploads
          .filter((item) => item.uploadedUrl || item.url)
          .map((item, idx) => ({
            id: item.id,
            url: item.uploadedUrl || item.url,
            type: item.type?.startsWith("video") ? "VIDEO" : "IMAGE",
            order: idx,
            meta: {
              name: item.name,
              size: item.size,
              savedPercentage: item.savedPercentage,
            },
          })),
      }
    : {};

  return {
    ...stripEmpty(base),
    ...amenityPayload,
    ...mediaPayload,
    ...coworkingPayload(form, resolvedSubTypeSlug, resolvedSubCategorySlug),
  };
};

const HHMM = /^(\d{1,2}):(\d{2})$/;
/** "9:00" -> "09:00"; anything else unparseable is dropped (the API only accepts HH:MM). */
const toHHMM = (v?: string | null) => {
  const m = (v ?? "").trim().match(HHMM);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  return h < 24 && min < 60 ? `${String(h).padStart(2, "0")}:${m[2]}` : null;
};

/**
 * Co-working centres send their plans and centre details; the API derives the listing's starting
 * price from the plans. A listing that stops being co-working clears any plans it had.
 */
function coworkingPayload(form: PropertyListingFormValues, subTypeSlug?: string, subCategorySlug?: string) {
  const d = form.details;
  const isCoworking =
    subTypeSlug === "office" && (subCategorySlug === COWORKING_SUBCATEGORY_SLUG || d.officeType === "CO_WORKING");
  if (!isCoworking) return d.coworkingPlans?.length ? { coworkingPlans: [] } : {};

  const plans = (d.coworkingPlans ?? [])
    .filter((p) => p && p.type)
    .map((p) => ({
      type: p.type,
      name: p.name?.trim() || null,
      price: typeof p.price === "number" && p.price > 0 ? p.price : null,
      priceUnit: p.priceUnit || null,
      capacity: p.capacity ?? null,
      unitsAvailable: p.unitsAvailable ?? null,
      minSeats: p.minSeats ?? null,
      daysIncluded: p.type === "FLEXI_PASS" ? p.daysIncluded ?? null : null,
      lockInMonths: p.lockInMonths ?? null,
      depositMonths: p.depositMonths ?? null,
      isAvailable: p.isAvailable !== false,
    }));
  const open24x7 = Boolean(d.open24x7);
  return {
    officeType: "CO_WORKING",
    coworkingPlans: plans,
    workspaceOperator: d.workspaceOperator?.trim() || null,
    seatsAvailable: d.seatsAvailable ?? null,
    open24x7,
    openDays: open24x7 ? [] : d.openDays ?? [],
    openingTime: open24x7 ? null : toHHMM(d.openingTime),
    closingTime: open24x7 ? null : toHHMM(d.closingTime),
    workspaceInclusions: d.workspaceInclusions ?? [],
    lockInMonths: d.lockInMonths ?? null,
    noticePeriodDays: d.noticePeriodDays ?? null,
    depositMonths: d.depositMonths ?? null,
  };
}
