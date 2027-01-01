"use client";

import { createAsyncThunk, createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { PropertyListingFormValues } from "@/types/propertyListing.types";

const mergeDraft = <T>(target: T, source: Partial<T>): T => {
  const output: any = Array.isArray(target) ? [...(target as any[])] : { ...(target as any) };
  Object.entries(source).forEach(([key, value]) => {
    if (value === undefined) return;
    const current = output[key];
    if (
      current &&
      typeof current === "object" &&
      !Array.isArray(current) &&
      typeof value === "object" &&
      !Array.isArray(value)
    ) {
      output[key] = mergeDraft(current as any, value as any);
    } else {
      output[key] = value as any;
    }
  });
  return output as T;
};

export const initialPropertyListingFormValues: PropertyListingFormValues = {
  context: {
    listingType: "RENT",
    resCom: "RESIDENTIAL",
    postedAs: "OWNER",
    saleType: "",
    propertyTypeId: "",
    propertySubTypeId: "",
    propertySubCategoryId: "",
    locatedInsideId: "",
    propertyTypeSlug: "",
    propertySubTypeSlug: "",
    propertySubCategorySlug: "",
    locatedInsideSlug: "",
    organizationId: "",
    ownerId: null,
    createdById: null,
    ownerName: "",
    ownerContact: "",
    ownerPassword: "",
    source: "GOOGLE_SOURCED",
    isAssistedListing: false,
    sendOwnerNotification: true,
    adminNotes: "",
  },
  advertiser: {
    licenceNumber: "",
    permitNumber: "",
    confirmed: "",
  },
  location: {
    countryCode: "IN",
    cityId: "",
    cityName: "",
    localityId: "",
    locality: "",
    subLocality: "",
    projectId: "",
    societyOrProjectName: "",
    mall: "",
    address: "",
    flatNumber: "",
    houseNumber: "",
    towerNumber: "",
    plotNumber: "",
    buildingName: "",
    sectorNumber: "",
    pincode: "",
    latitude: null,
    longitude: null,
    totalTowers: null,
    totalUnits: null,
    constructionStatus: "",
    possessionDate: "",
  },
  details: {
    areaSize: null,
    areaUnit: "SQ_FT",
    carpetArea: null,
    carpetAreaUnit: "SQ_FT",
    builtUpArea: null,
    builtUpAreaUnit: "SQ_FT",
    superBuiltUpArea: null,
    superBuiltUpAreaUnit: "SQ_FT",
    plotArea: null,
    plotAreaUnit: "SQ_FT",
    plotLength: null,
    plotBreadth: null,
    widthOfFacingRoad: null,
    widthUnit: "FEET",
    entranceWidth: null,
    entranceWidthUnit: "FEET",
    ceilingWidth: null,
    ceilingWidthUnit: "FEET",
    ceilingHeight: null,
    ceilingHeightUnit: "FEET",
    bedrooms: null,
    bathrooms: null,
    balconies: null,
    otherRooms: {},
    totalFloors: null,
    floorNumber: "",
    floorsAllowed: null,
    lift: false,
    ageOfProperty: "",
    propertyFacing: "",
    kitchenType: "",
    roomType: "",
    sharingCapacity: null,
    totalBeds: null,
    availableBeds: null,
    foodIncluded: false,
    pgFor: "",
    mealType: "",
    sharingType: "",
    securityDeposit: null,
    acAvailable: false,
    attachedBathroom: false,
    attachedBalcony: false,
    availableFor: "",
    accommodationType: "",
    pricingBasis: "PER_BED",
    maxPersonsInRoom: null,
    totalRoomsAvailable: null,
    foodOption: "NO_FOOD",
    messCharges: null,
    electricityType: "INCLUDED",
    electricityRatePerUnit: null,
    electricityMonthlyCharge: null,
    hasStudyTable: false,
    hasRoWater: false,
    hasPowerBackup: false,
    gateClosingTime: "NO_RESTRICTION",
    maxNoOfSeats: null,
    minNoOfSeats: null,
    noOfPrivateWashroom: null,
    noOfSharedWashroom: null,
    washRoomAvailable: false,
    totalRooms: null,
    meetingRooms: null,
    cabins: null,
    washrooms: null,
    washroomType: "",
    officeType: "",
    cabinCount: null,
    coworkingPlans: [],
    workspaceOperator: "",
    seatsAvailable: null,
    open24x7: false,
    openingTime: "",
    closingTime: "",
    openDays: [],
    workspaceInclusions: [],
    lockInMonths: null,
    noticePeriodDays: null,
    depositMonths: null,
    workstations: null,
    multiFloorSelect: false,
    multiFloorNum: null,
    openSides: null,
    staircases: null,
    zoneType: "",
    suitableForBussinessType: [],
    businessApproval: "",
    shopFacadeSize: null,
    shopFacadeSizeUnit: "FEET",
    locatedNear: [],
    passengerLifts: null,
    serviceLifts: null,
    qualityRating: "",
  },
  pricing: {
    price: null,
    priceType: "MONTHLY",
    rentPeriod: "",
    pricePerSqFt: null,
    priceNegotiable: true,
    priceInWords: "",
    priceRangeText: "",
    minPrice: null,
    maxPrice: null,
    deposit: null,
    maintenance: null,
    maintenancePaymentPeriod: "",
    pricePerUnitArea: null,
    pricePerUnitAreaUnit: "",
    allInclusivePrice: false,
    taxAndGovtExcluded: false,
    inclusive: "",
    bookingAmount: null,
    membershipCharge: null,
    annualDuesPayable: null,
    expectedRental: null,
    expectedAnnualReturns: null,
    brokerage: null,
    brokerageType: "",
    brokerageNegotiable: true,
    taxGovtCharges: null,
  },
  availability: {
    availabilityStatus: "READY_TO_MOVE",
    availableFrom: "",
    possessionStatus: "READY_TO_MOVE",
    possessionType: "",
    possessionBy: "",
    possessionByMonth: null,
    constructionDone: true,
    constructionType: "",
    ageOfProperty: "",
  },
  amenities: {
    furnishing: "SEMI_FURNISHED",
    furnishingDetails: {},
    pantryType: "",
    pantrySize: null,
    pantryUnit: "SQ_FT",
    conferenceRoom: false,
    receptionArea: false,
    fireSafety: {},
    facilities: {},
    societyFeatures: {},
    parkingAvailable: true,
    privateParkingBasement: false,
    privateParkingOutside: false,
    publicParking: false,
    noOfParkings: 1,
    reservedParking: {},
    // Empty on purpose: a pre-picked "Freehold" went live as fact when the seller skipped it.
    ownershipType: "",
    authorityIds: [],
    approvedBy: {},
    boundaryWall: false,
    fireNoc: false,
    amenityIds: [],
    centralAirConditioning: false,
    oxygenDuct: false,
    ups: false,
    multilevelParking: false,
  },
  meta: {
    title: "",
    description: "",
    aiMetadata: null,
    draftState: null,
  },
  media: {
    mediaIds: [],
    documentIds: [],
  },
  publishOptions: {
    status: "ACTIVE",
    qcRequired: false,
  },
};

export interface PropertyListingState {
  draft: PropertyListingFormValues;
  status: "idle" | "saving" | "submitting" | "submitted" | "failed";
  error?: string | null;
  lastSubmittedAt?: string | null;
}

const initialState: PropertyListingState = {
  draft: initialPropertyListingFormValues,
  status: "idle",
  error: null,
  lastSubmittedAt: null,
};

export const submitProperty = createAsyncThunk<PropertyListingFormValues, PropertyListingFormValues>(
  "propertyListing/submitProperty",
  async (payload) => {
    // Replace with real API call; kept optimistic for now.
    await new Promise((resolve) => setTimeout(resolve, 650));
    return payload;
  },
);

const propertyListingSlice = createSlice({
  name: "propertyListing",
  initialState,
  reducers: {
    saveDraft: (state, action: PayloadAction<Partial<PropertyListingFormValues>>) => {
      state.draft = mergeDraft(state.draft, action.payload);
      state.status = "saving";
    },
    hydrateDraft: (state, action: PayloadAction<PropertyListingFormValues>) => {
      state.draft = action.payload;
      state.status = "idle";
    },
    resetDraft: (state) => {
      state.draft = initialPropertyListingFormValues;
      state.status = "idle";
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(submitProperty.pending, (state) => {
        state.status = "submitting";
        state.error = null;
      })
      .addCase(submitProperty.fulfilled, (state, action) => {
        state.status = "submitted";
        state.draft = action.payload;
        state.lastSubmittedAt = new Date().toISOString();
      })
      .addCase(submitProperty.rejected, (state, action) => {
        state.status = "failed";
        state.error = (action.error.message as string) ?? "Submission failed";
      });
  },
});

export const { saveDraft, hydrateDraft, resetDraft } = propertyListingSlice.actions;
export default propertyListingSlice.reducer;
