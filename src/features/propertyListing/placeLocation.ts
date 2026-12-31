import type { ListingCity } from "@/constants/listingCities";
import { countryCodeFromName } from "@/lib/listingPlacePrefill";
import type { PropertyLocationBlock } from "@/types/propertyListing.types";
import { initialPropertyListingFormValues } from "./slice";

const same = (a?: string | null, b?: string | null) => (a ?? "").trim().toLowerCase() === (b ?? "").trim().toLowerCase();

/**
 * Location pre-filled from a city / locality landing page. A locality page sets the locality, pincode and map
 * point too; a city page only the city. A saved draft of another place keeps none of its location: its address,
 * society or sector would end up on a listing in this city (the form writes the address again).
 */
export function placeLocation(
  location: PropertyLocationBlock,
  city: ListingCity,
  locality?: { name: string; pincode?: string; lat?: number; lng?: number },
): PropertyLocationBlock & { state?: string; country?: string } {
  const countryCode = countryCodeFromName(city.country);
  const sameCity = same(location?.cityName, city.city) && same(location?.countryCode, countryCode);
  const otherPlace =
    Boolean(location?.cityName && !sameCity) || Boolean(locality && location?.locality && !same(location.locality, locality.name));
  return {
    ...(otherPlace ? initialPropertyListingFormValues.location : location),
    cityName: city.city,
    state: city.state,
    country: city.country,
    countryCode,
    ...(locality
      ? {
          locality: locality.name,
          localityId: undefined,
          ...(locality.pincode ? { pincode: locality.pincode } : {}),
          ...(locality.lat != null && locality.lng != null ? { latitude: locality.lat, longitude: locality.lng } : {}),
        }
      : sameCity
        ? {}
        : { locality: "", localityId: undefined, pincode: "", latitude: null, longitude: null }),
  };
}
