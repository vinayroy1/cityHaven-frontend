// Search copy under the directory / project / flatmate listing forms, with the city or locality sections
// the property pages have (best localities, nearby landmarks, links to every locality page of the city).
import { LISTING_SEO, type ListingSeoKey } from "@/constants/listingSeo";
import type { ListingCity } from "@/constants/listingCities";
import { siblingLocalities, getListingLocalities, type ListingLocality } from "@/lib/seo/listingLocalities";
import { ListingPostSeo } from "./ListingSeoContent";
import {
  getListingCityInsights,
  getListingLocalityInsights,
  ListingCityInsights,
  ListingLocalityInsights,
  ListingLocalityLinks,
  listingAction,
} from "./ListingCityInsights";

export async function ListingPlaceSeo({
  seoKey,
  cityContext,
  locality,
  divider = true,
}: {
  seoKey: ListingSeoKey;
  cityContext?: ListingCity;
  locality?: ListingLocality;
  /** "Form ends above" divider (off inside ListingInfoFold, which shows its own). */
  divider?: boolean;
}) {
  if (!cityContext) return <ListingPostSeo seoKey={seoKey} divider={divider} />;
  const s = LISTING_SEO[seoKey];
  const [insights, localityInsights, localities] = await Promise.all([
    locality ? null : getListingCityInsights(seoKey, cityContext),
    locality ? getListingLocalityInsights(seoKey, cityContext, locality) : null,
    getListingLocalities(cityContext),
  ]);
  const action = listingAction(seoKey);
  const placeContext = locality ? { ...cityContext, city: `${locality.name}, ${cityContext.city}` } : cityContext;
  return (
    <ListingPostSeo
      seoKey={seoKey}
      divider={divider}
      cityContext={placeContext}
      extraFaqs={localityInsights?.faqs ?? insights?.faqs}
      parentCity={locality ? { name: cityContext.city, href: `${s.path}/${cityContext.slug}` } : undefined}
    >
      {insights && <ListingCityInsights data={insights} />}
      {localityInsights && <ListingLocalityInsights data={localityInsights} />}
      <ListingLocalityLinks
        basePath={s.path}
        city={cityContext}
        noun={action.charAt(0).toUpperCase() + action.slice(1)}
        localities={locality ? siblingLocalities(localities, locality.key) : localities}
        current={locality?.key}
      />
    </ListingPostSeo>
  );
}
