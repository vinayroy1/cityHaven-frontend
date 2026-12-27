import { mapFormToApiPayload } from "../mapper";
import { mapApiToForm } from "../apiToForm";

describe("mapApiToForm hydration & prefill tests", () => {
  test("correctly infers resCom=COMMERCIAL and populates subtype & subcategory when resCom is null in DB", () => {
    // Exact shape returned by backend for property id=1
    const backendProperty1 = {
      id: 1,
      title: "Bright coworking space in IT park",
      description: "Plug-and-play desks with meeting rooms and pantry.",
      slug: "office-for-rent-440588",
      countryCode: "IN",
      currencyCode: "INR",
      postedAs: null,
      resCom: null, // Null in DB!
      listingType: "RENT",
      propertyTypeId: 2,
      propertySubTypeId: 9,
      propertySubCategoryId: 3,
      locatedInsideId: null,
      propertyType: {
        id: 2,
        name: "Commercial",
        slug: "commercial",
      },
      propertySubType: {
        id: 9,
        name: "Office",
        slug: "office",
        propertyTypeId: 2,
      },
      propertySubCategory: {
        id: 3,
        name: "Co-working office space",
        slug: "co-working-office-space",
        propertySubTypeId: 9,
      },
      areaSize: 2500,
    };

    const formValues = mapApiToForm(backendProperty1);

    expect(formValues.context.listingType).toBe("RENT");
    expect(formValues.context.resCom).toBe("COMMERCIAL");
    expect(formValues.context.propertyTypeSlug).toBe("commercial");
    expect(formValues.context.propertySubTypeSlug).toBe("office");
    expect(formValues.context.propertySubCategorySlug).toBe("co-working-office-space");
    expect(formValues.context.propertySubTypeId).toBe("9");
    expect(formValues.context.propertySubCategoryId).toBe("3");
  });

  test("correctly handles residential property with null resCom", () => {
    const residentialProperty = {
      id: 10,
      resCom: null,
      listingType: "SELL",
      propertyTypeId: 1,
      propertySubType: {
        id: 1,
        slug: "apartment",
        name: "Apartment",
      },
    };

    const formValues = mapApiToForm(residentialProperty);
    expect(formValues.context.resCom).toBe("RESIDENTIAL");
    expect(formValues.context.propertySubTypeSlug).toBe("apartment");
  });

  test("correctly hydrates from draftState nested form context", () => {
    const draftProperty = {
      id: 5,
      resCom: null,
      listingType: null,
      draftState: {
        form: {
          context: {
            listingType: "RENT",
            resCom: "COMMERCIAL",
            propertySubTypeSlug: "retail",
            propertySubCategorySlug: "commercial-shops",
          },
        },
      },
    };

    const formValues = mapApiToForm(draftProperty);
    expect(formValues.context.listingType).toBe("RENT");
    expect(formValues.context.resCom).toBe("COMMERCIAL");
    expect(formValues.context.propertySubTypeSlug).toBe("retail");
    expect(formValues.context.propertySubCategorySlug).toBe("commercial-shops");
  });

  test("correctly normalizes locatedInside slug from backend object with subtype suffix", () => {
    const commercialProperty = {
      id: 2,
      listingType: "RENT",
      resCom: "COMMERCIAL",
      propertySubTypeSlug: "office",
      locatedInside: {
        id: 15,
        name: "IT Park",
        slug: "it-park-office",
      },
    };

    const formValues = mapApiToForm(commercialProperty);
    expect(formValues.context.locatedInsideSlug).toBe("it-park");
    expect(formValues.context.locatedInsideId).toBe("15");
  });

  test("correctly normalizes locatedInside slug from draftState", () => {
    const draftProperty = {
      id: 3,
      draftState: {
        form: {
          context: {
            listingType: "RENT",
            resCom: "COMMERCIAL",
            propertySubTypeSlug: "retail",
            locatedInsideSlug: "retail-complex-building-retail",
          },
        },
      },
    };

    const formValues = mapApiToForm(draftProperty);
    expect(formValues.context.locatedInsideSlug).toBe("retail-complex");
  });

  test("correctly derives propertySubTypeSlug and propertySubCategorySlug from IDs when slugs missing", () => {
    const rawIdProperty = {
      id: 42,
      listingType: "RENT",
      resCom: "COMMERCIAL",
      propertyTypeId: 2,
      propertySubTypeId: 9, // office
      propertySubCategoryId: 3, // co-working-office-space
    };

    const formValues = mapApiToForm(rawIdProperty);
    expect(formValues.context.propertySubTypeSlug).toBe("office");
    expect(formValues.context.propertySubCategorySlug).toBe("co-working-office-space");
  });

  test("correctly maps unified PG / Lodge fields into form values", () => {
    const pgProperty = {
      id: 55,
      listingType: "PG",
      resCom: "RESIDENTIAL",
      propertyTypeId: 3,
      propertySubTypeId: 17, // pg-shared-room
      accommodationType: "LODGE",
      pricingBasis: "PER_ROOM",
      maxPersonsInRoom: 2,
      totalRoomsAvailable: 5,
      foodOption: "OPTIONAL_MESS",
      messCharges: 2500,
      electricityType: "SUB_METER",
      electricityRatePerUnit: 10,
      hasStudyTable: true,
      hasRoWater: true,
      hasPowerBackup: true,
      gateClosingTime: "10:00_PM",
      attachedBathroom: true,
      price: 4500,
    };

    const formValues = mapApiToForm(pgProperty);
    expect(formValues.context.listingType).toBe("PG");
    expect(formValues.details.accommodationType).toBe("LODGE");
    expect(formValues.details.pricingBasis).toBe("PER_ROOM");
    expect(formValues.details.maxPersonsInRoom).toBe(2);
    expect(formValues.details.totalRoomsAvailable).toBe(5);
    expect(formValues.details.foodOption).toBe("OPTIONAL_MESS");
    expect(formValues.details.messCharges).toBe(2500);
    expect(formValues.details.electricityType).toBe("SUB_METER");
    expect(formValues.details.electricityRatePerUnit).toBe(10);
    expect(formValues.details.hasStudyTable).toBe(true);
    expect(formValues.details.hasRoWater).toBe(true);
    expect(formValues.details.hasPowerBackup).toBe(true);
    expect(formValues.details.gateClosingTime).toBe("10:00_PM");
    expect(formValues.details.attachedBathroom).toBe(true);
    expect(formValues.pricing.price).toBe(4500);
  });

  it("hydrates amenity slugs from amenitiesByCategory and constructionType from its record", () => {
    const formValues = mapApiToForm({
      id: 99,
      listingType: "SELL",
      resCom: "RESIDENTIAL",
      constructionType: { RCC: true },
      amenitiesByCategory: [
        { categoryId: 3, amenities: [{ id: 19, slug: "fitness-centre-gym", value: true }, { id: 20, slug: "swimming-pool", value: true }] },
      ],
    });
    expect(formValues.amenities.amenityIds).toEqual(["fitness-centre-gym", "swimming-pool"]);
    expect(formValues.availability.constructionType).toBe("RCC");
  });

  it("keeps every commercial, plot and parking answer when a listing is edited and saved", () => {
    const details = {
      minNoOfSeats: 10, maxNoOfSeats: 40, meetingRooms: 2, cabins: 3, washRoomAvailable: true, washrooms: 2,
      shopFacadeSize: 5, shopFacadeSizeUnit: "METER", entranceWidth: 3, entranceWidthUnit: "METER",
      widthOfFacingRoad: 30, widthUnit: "METER", openSides: 2, staircases: 1, multiFloorSelect: true, multiFloorNum: 2,
      passengerLifts: 2, serviceLifts: 1, plotLength: 50, plotBreadth: 30,
      workstations: 30, ceilingHeight: 4.5, ceilingHeightUnit: "METER", kitchenType: "MODULAR",
    };
    const project = { totalTowers: 6, totalUnits: 480 };
    const amenities = {
      conferenceRoom: true, receptionArea: true, pantryType: "PRIVATE", fireNoc: true, boundaryWall: true,
      privateParkingBasement: true, privateParkingOutside: true, publicParking: true, ownershipType: "POWER_OF_ATTORNEY",
    };
    expect(mapApiToForm({ listingType: "RENT", availableFrom: "2027-05-05T00:00:00.000Z" }).availability.availableFrom).toBe("2027-05-05");
    const saved = { listingType: "SELL", resCom: "COMMERCIAL", ...details, ...amenities, ...project };
    const form = mapApiToForm(saved);
    expect(form.details).toMatchObject(details);
    expect(form.amenities).toMatchObject(amenities);
    expect(form.location).toMatchObject(project);
    expect(mapFormToApiPayload(form)).toMatchObject({ ...details, ...amenities, ...project });
  });
});
