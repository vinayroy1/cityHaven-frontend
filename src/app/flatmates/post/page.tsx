import { listingPlaceRoute } from "@/lib/seo/listingPlaceRoutes";
import { flatmateForm } from "@/components/listing/listingForms";

// The listing form itself (no account needed to start), with the search copy below it.
const route = listingPlaceRoute("flatmate", flatmateForm);

export const generateMetadata = route.generateMetadata;
export default route.Page;
