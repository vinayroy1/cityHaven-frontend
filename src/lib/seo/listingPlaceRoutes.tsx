// City (/list-pandit-services/pune) and locality (/list-pandit-services/pune/kharadi) pages for the listing
// forms that are not property categories: the same form as the main page, with that place's search copy.
import type { Metadata } from "next";
import type React from "react";
import { notFound } from "next/navigation";
import { listingMetadata } from "@/components/seo/ListingSeoContent";
import { ListingPlaceSeo } from "@/components/seo/ListingPlaceSeo";
import { ListingInfoFold } from "@/components/seo/ListingInfoFold";
import { FooterLinks } from "@/app/homePage/components/FooterLinks";
import { getListingCity, type ListingCity } from "@/constants/listingCities";
import type { ListingSeoKey } from "@/constants/listingSeo";
import { resolveListingLocality, type ListingLocality } from "@/lib/seo/listingLocalities";
import { getListingLocalityInsights } from "@/components/seo/ListingCityInsights";
import type { ListingPlacePrefill } from "@/lib/listingPlacePrefill";

type Place = { cityContext?: ListingCity; locality?: ListingLocality; prefill?: ListingPlacePrefill };
type Params = { params: Promise<{ city?: string; locality?: string }> };
export type ListingForm = (place: Place) => React.ReactNode;

async function resolvePlace(params: Params["params"]): Promise<Place | null> {
  const { city, locality } = await params;
  if (!city) return {};
  if (locality) {
    const hit = await resolveListingLocality(city, locality);
    return hit ? { cityContext: hit.city, locality: hit.locality } : null;
  }
  const cityContext = getListingCity(city);
  return cityContext ? { cityContext } : null;
}

/** generateMetadata + page for a listing form route; the same pair serves the main, city and locality URL. */
export function listingPlaceRoute(seoKey: ListingSeoKey, Form: ListingForm) {
  return {
    async generateMetadata({ params }: Params): Promise<Metadata> {
      const place = await resolvePlace(params);
      return listingMetadata(seoKey, place?.cityContext, place?.locality);
    },
    async Page({ params }: Params) {
      const place = await resolvePlace(params);
      if (!place) notFound();
      if (place.cityContext) {
        const c = place.cityContext;
        // Locality pages also fill the pincode and map point (same locality data as the page copy).
        const near = place.locality ? await getListingLocalityInsights(seoKey, c, place.locality) : null;
        place.prefill = {
          city: c.city,
          state: c.state,
          country: c.country,
          locality: place.locality?.name,
          pincode: near?.pincode,
          lat: near?.coordinates?.lat,
          lng: near?.coordinates?.lng,
        };
      }
      return (
        <>
          {Form(place)}
          {/* Folds into one "Need help?" bar once the visitor starts the form (stays in the HTML for search). */}
          <ListingInfoFold>
            <ListingPlaceSeo seoKey={seoKey} cityContext={place.cityContext} locality={place.locality} divider={false} />
          </ListingInfoFold>
          <FooterLinks />
        </>
      );
    },
  };
}
