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
];

export const isListingFormPath = (pathname: string | null | undefined) =>
  !!pathname && PUBLIC_POST_ROUTES.some((r) => pathname === r || pathname.startsWith(`${r}/`));
