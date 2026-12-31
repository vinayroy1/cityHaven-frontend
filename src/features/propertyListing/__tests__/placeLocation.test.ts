import { getListingCity } from "@/constants/listingCities";
import { initialPropertyListingFormValues } from "../slice";
import { placeLocation } from "../placeLocation";

const empty = initialPropertyListingFormValues.location;
const [dubai, dublin, pune] = ["dubai", "dublin", "pune"].map((s) => getListingCity(s)!);

test("a draft of another city leaves nothing behind", () => {
  const draft = { ...placeLocation(empty, dubai), address: "Dubai, Dubai", societyOrProjectName: "Marina Gate", flatNumber: "12" };
  expect(placeLocation(draft, dublin)).toMatchObject({
    cityName: "Dublin", state: "County Dublin", countryCode: "IE", address: "", societyOrProjectName: "", flatNumber: "",
  });
});

test("a draft of the same city keeps what was typed", () => {
  const draft = { ...placeLocation(empty, pune), locality: "Baner", address: "12 Baner Road", pincode: "411045" };
  expect(placeLocation(draft, pune)).toMatchObject({ locality: "Baner", address: "12 Baner Road", pincode: "411045" });
  expect(placeLocation(draft, pune, { name: "Baner" })).toMatchObject({ address: "12 Baner Road" });
});

test("another locality of the same city drops the old address", () => {
  const draft = { ...placeLocation(empty, pune), locality: "Baner", address: "12 Baner Road", pincode: "411045" };
  expect(placeLocation(draft, pune, { name: "Aundh" })).toMatchObject({ locality: "Aundh", address: "", pincode: "" });
});
