/**
 * Static catalogs for the property-search UI.
 *
 * `propertySubTypes` / `commercialPropertyCategories` feed the search filter
 * config (`src/components/search/searchConfig.ts`). `similarProperties` is demo
 * content for the property-details page.
 */

export const commercialPropertyCategories = [
  { name: "Office space", slug: "office" },
  { name: "Retail", slug: "retail" },
  { name: "Commercial / Inst. land", slug: "plot-land-com" },
  { name: "Storage / Logistics", slug: "storage" },
  { name: "Industry", slug: "industry" },
  { name: "Hospitality", slug: "hospitality" },
];

export const propertySubTypes = [
  // Residential
  { name: "Apartment", slug: "apartment", propertyTypeSlug: "residential", apiKey: "propertySubType" },
  { name: "Builder Floor", slug: "independent-builder-floor", propertyTypeSlug: "residential", apiKey: "propertySubType" },
  { name: "Plot / Land", slug: "plot-land-res", propertyTypeSlug: "residential", apiKey: "propertySubType" },
  { name: "Villa", slug: "villa", propertyTypeSlug: "residential", apiKey: "propertySubType" },
  { name: "Independent House", slug: "independent-house-villa", propertyTypeSlug: "residential", apiKey: "propertySubType" },
  { name: "Penthouse", slug: "penthouse", propertyTypeSlug: "residential", apiKey: "propertySubType" },
  { name: "1 RK / Studio", slug: "1rk-studio-apartment", propertyTypeSlug: "residential", apiKey: "propertySubType" },
  { name: "Serviced Apartment", slug: "serviced-apartment", propertyTypeSlug: "residential", apiKey: "propertySubType" },
  { name: "Agricultural / Farm Land", slug: "agri-farm-land", propertyTypeSlug: "residential", apiKey: "propertySubType" },
  { name: "Farmhouse", slug: "farmhouse", propertyTypeSlug: "residential", apiKey: "propertySubType" },
  { name: "Other", slug: "residential-other", propertyTypeSlug: "residential", apiKey: "propertySubType" },

  // Commercial
  { name: "Ready to move office space", slug: "ready-to-move-office-space", propertyTypeSlug: "office", apiKey: "propertySubType" },
  { name: "Bare shell office space", slug: "bare-shell-office-space", propertyTypeSlug: "office", apiKey: "propertySubType" },
  { name: "Co-working office space", slug: "co-working-office-space", propertyTypeSlug: "office", apiKey: "propertySubType" },

  { name: "Commercial Shops", slug: "commercial-shops", propertyTypeSlug: "retail", apiKey: "propertySubType" },
  { name: "Commercial Showrooms", slug: "commercial-showrooms", propertyTypeSlug: "retail", apiKey: "propertySubType" },

  { name: "Commercial Land / Inst. Land", slug: "commercial-land-inst-land", propertyTypeSlug: "plot-land-com", apiKey: "propertySubType" },
  { name: "Agricultural / Farm Land", slug: "agricultural-farm-land", propertyTypeSlug: "plot-land-com", apiKey: "propertySubType" },
  { name: "Industrial Lands / Plots", slug: "industrial-lands-plots", propertyTypeSlug: "plot-land-com", apiKey: "propertySubType" },

  { name: "Warehouse", slug: "warehouse", propertyTypeSlug: "storage", apiKey: "propertySubType" },
  { name: "Cold Storage", slug: "cold-storage", propertyTypeSlug: "storage", apiKey: "propertySubType" },
  { name: "Godown", slug: "godown", propertyTypeSlug: "storage", apiKey: "propertySubType" },

  { name: "Factory", slug: "factory", propertyTypeSlug: "industry", apiKey: "propertySubType" },
  { name: "Manufacturing", slug: "manufacturing", propertyTypeSlug: "industry", apiKey: "propertySubType" },

  { name: "Hotel / Resorts", slug: "hotel-resorts", propertyTypeSlug: "hospitality", apiKey: "propertySubType" },
  { name: "Guest-House / Banquet-Halls", slug: "guest-house-banquet-halls", propertyTypeSlug: "hospitality", apiKey: "propertySubType" },

  // PG
  { name: "Private Room", slug: "pg-private-room", propertyTypeSlug: "pg", apiKey: "propertySubType" },
  { name: "Shared Room", slug: "pg-shared-room", propertyTypeSlug: "pg", apiKey: "propertySubType" },
  { name: "Bed / Dormitory", slug: "pg-bed", propertyTypeSlug: "pg", apiKey: "propertySubType" },
];
