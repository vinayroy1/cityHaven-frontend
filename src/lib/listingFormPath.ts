import { LISTING_FORM_ROUTES } from "@/constants/listingFormRoutes";
import { isDashboardFormPath } from "@/lib/dashboardFormPath";

/** Public posting forms (property category pages and the other listing types). */
export const PUBLIC_POST_ROUTES = [
  ...LISTING_FORM_ROUTES,
  "/flatmates/post",
  "/post-project",
  "/list-your-hotel",
  "/list-construction-company",
  "/list-architect-naksha-business",
  "/list-pandit-services",
  "/list-interior-business",
  "/become-property-advisor",
];

export const isListingFormPath = (pathname: string | null | undefined) =>
  !!pathname && PUBLIC_POST_ROUTES.some((r) => pathname === r || pathname.startsWith(`${r}/`));

/**
 * Full-screen listing forms: public posting forms, plus the interior setup and the stay editor in the dashboard.
 * The bottom bar and promo bars stay off these pages so the form's own Save / Continue bar sits at the bottom.
 * Other dashboard pages keep the bottom bar; a form shown inside one hides it with useOwnBottomBar().
 */
export const isListingFlowPath = (pathname: string | null | undefined) => isListingFormPath(pathname) || isDashboardFormPath(pathname);
