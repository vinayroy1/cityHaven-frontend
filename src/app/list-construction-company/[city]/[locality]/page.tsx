import { listingPlaceRoute } from "@/lib/seo/listingPlaceRoutes";
import { constructionForm } from "@/components/listing/listingForms";

// Locality page: same form, with the locality's landmarks in the copy. Rendered on first visit, then cached.
const route = listingPlaceRoute("construction", constructionForm);

export function generateStaticParams() {
  return [];
}

export const generateMetadata = route.generateMetadata;
export default route.Page;
