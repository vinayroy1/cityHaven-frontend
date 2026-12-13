import { LISTING_FORM_ROUTES } from "@/constants/listingFormRoutes";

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

/** Signed-in editors for a listing (create / edit / manage). Same full-screen form treatment as posting. */
export const LISTING_EDITOR_ROUTES = [
  "/dashboard/interior-profile",
  "/dashboard/pandit-profile",
  "/dashboard/architect-profile",
  "/dashboard/construction-profile",
  "/dashboard/advisor-profile",
];

/**
 * Every listing flow: public posting forms plus the dashboard editors (and /dashboard/stays/<new|id>).
 * The mobile bottom nav and promo bars stay off these pages so the form's own Save / Continue bar
 * always sits at the bottom of the screen, the same way in every flow.
 */
export const isListingFlowPath = (pathname: string | null | undefined) =>
  isListingFormPath(pathname) ||
  (!!pathname &&
    (LISTING_EDITOR_ROUTES.some((r) => pathname === r || pathname.startsWith(`${r}/`)) || /^\/dashboard\/stays\/[^/]+/.test(pathname)));
