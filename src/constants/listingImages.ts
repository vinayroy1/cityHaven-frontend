// One illustrative photo per "list with Awasio" page type (R2: assets/listing). City pages reuse the
// same file and only change the alt text, so each city page still gets a relevant, city-specific image.
import type { ListingSeoKey } from "./listingSeo";

export type ListingImage = { src: string; width: number; height: number; subject: string };

/** Public R2 bucket (awasio-media, assets/listing/); allowed in next.config images.remotePatterns. */
const R2_LISTING_BASE = "https://pub-47ad872a9b3848e190cdf10b7ad7a298.r2.dev/assets/listing";

const img = (file: string, width: number, height: number, subject: string): ListingImage => ({
  src: `${R2_LISTING_BASE}/${file}.webp`,
  width,
  height,
  subject,
});

const FLAT = img("flat", 499, 247, "Furnished flat living room");
const HOUSE = img("house", 499, 247, "Modern independent house");
const PG = img("pg-hostel", 498, 247, "PG room with beds and study desks");
const SHOP = img("shop", 499, 232, "Retail shop front");
const OFFICE = img("office", 498, 232, "Furnished office space");
const WAREHOUSE = img("warehouse", 498, 232, "Warehouse with loading docks");
const PLOT = img("plot", 499, 228, "Open plot with boundary markers");
const COMMERCIAL = img("commercial-building", 499, 228, "Commercial office building");
const INTERIOR = img("interior", 498, 228, "Designed living room interior");
const CONSTRUCTION = img("construction", 368, 254, "Building under construction");
const HOTEL = img("hotel-room", 373, 254, "Hotel room");
const TEMPLE = img("temple", 373, 254, "Temple");

export const LISTING_IMAGES: Record<ListingSeoKey, ListingImage> = {
  property: HOUSE,
  project: CONSTRUCTION,
  flatmate: FLAT,
  interior: INTERIOR,
  stay: HOTEL,
  construction: CONSTRUCTION,
  architect: HOUSE,
  pandit: TEMPLE,
  advisor: COMMERCIAL,
  rentFlat: FLAT,
  sellProperty: HOUSE,
  plot: PLOT,
  commercial: COMMERCIAL,
  coworking: OFFICE,
  pgHostel: PG,
  rentHouse: HOUSE,
  office: OFFICE,
  shop: SHOP,
  warehouse: WAREHOUSE,
  builderFloor: HOUSE,
  farmhouse: PLOT,
  studio1rk: FLAT,
  industrial: WAREHOUSE,
};
