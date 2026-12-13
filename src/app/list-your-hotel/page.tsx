import { listingPlaceRoute } from "@/lib/seo/listingPlaceRoutes";
import { stayForm } from "@/components/listing/listingForms";

// The listing form itself (no account needed to start), with the search copy below it.
const route = listingPlaceRoute("stay", stayForm);

export const generateMetadata = route.generateMetadata;
export default route.Page;
