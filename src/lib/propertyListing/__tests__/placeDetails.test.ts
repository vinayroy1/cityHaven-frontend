import { buildingRows, commercialRows, type PlaceDetails } from "../placeDetails";
import { qualityRatingOptions } from "@/features/propertyListing/formConfig/options";

const rows = (list: { label: string; value?: unknown }[]) => Object.fromEntries(list.filter((r) => r.value != null).map((r) => [r.label, r.value]));

test("an office", () => {
  expect(rows(commercialRows({ officeType: "PRIVATE", cabins: 5, meetingRooms: 0, minNoOfSeats: 35, maxNoOfSeats: 50, washRoomAvailable: true, fireNoc: false }))).toEqual({
    "Office type": "Private office", Cabins: 5, Seats: "35 to 50", Washroom: "Yes",
  });
  expect(rows(commercialRows({ minNoOfSeats: 12, maxNoOfSeats: 12 }))).toEqual({ Seats: "12" });
  expect(rows(commercialRows({ minNoOfSeats: 10 }))).toEqual({ Seats: "10" });
});

test("a shop, with answers stored as lists and as ticks", () => {
  expect(
    rows(commercialRows({
      shopFacadeSize: 18, entranceWidth: 3, entranceWidthUnit: "METER", suitableForBussinessType: ["RETAIL", "CAFE", "OTHER"], locatedNear: ["ENTRANCE"],
      fireSafety: { FIRE_HOSE: false, FIRE_EXTINGUISHER: true },
    })),
  ).toEqual({ "Shop frontage": "18 ft", "Entrance width": "3 m", "Suitable for": "Retail, Cafe / Restaurant", "Located near": "Entrance", "Fire safety": "Fire extinguisher" });
});

test("a plot; approvals are marked as the lister's word", () => {
  expect(rows(buildingRows({ propertyFacing: "EAST", openSides: 4, boundaryWall: true, approvedBy: { RERA: true, OTHER: true } }))).toEqual({
    Facing: "East", "Open sides": 4, "Boundary wall": "Yes", "Approved by (as stated by lister)": "RERA",
  });
});

test("workstations, ceiling height, kitchen and project size", () => {
  expect(rows(commercialRows({ workstations: 30, ceilingHeight: 12 }))).toEqual({ Workstations: 30, "Ceiling height": "12 ft" });
  expect(rows(buildingRows({ kitchenType: "SEMI_MODULAR", totalTowers: 6, totalUnits: 480 }))).toEqual({
    Kitchen: "Semi-modular", "Towers in project": 6, "Units in project": 480,
  });
});

test("hotel stars use the backend's words", () => {
  expect(qualityRatingOptions.map((o) => o.value)).toContain("THREE_STAR");
  expect(rows(commercialRows({ qualityRating: "THREE_STAR" }))).toEqual({ "Star rating": "3 star" });
});

test("nothing filled gives no rows", () => {
  const none: PlaceDetails = { cabins: 0, openSides: 0, qualityRating: "NO_RATING", approvedBy: { OTHER: true }, fireNoc: false, suitableForBussinessType: [] };
  expect(rows([...commercialRows(none), ...buildingRows(none)])).toEqual({});
});
