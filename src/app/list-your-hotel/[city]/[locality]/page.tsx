import { listingPlaceRoute } from "@/lib/seo/listingPlaceRoutes";
import { stayForm } from "@/components/listing/listingForms";

// Locality page: same form, with the locality's landmarks in the copy. Rendered on first visit, then cached.
const route = listingPlaceRoute("stay", stayForm);

export function generateStaticParams() {
  return [];
}

export const generateMetadata = route.generateMetadata;
export default route.Page;
