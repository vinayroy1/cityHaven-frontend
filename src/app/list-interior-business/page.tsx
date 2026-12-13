import { listingPlaceRoute } from "@/lib/seo/listingPlaceRoutes";
import { interiorForm } from "@/components/listing/listingForms";

// The listing form itself (no account needed to start), with the search copy below it.
const route = listingPlaceRoute("interior", interiorForm);

export const generateMetadata = route.generateMetadata;
export default route.Page;
