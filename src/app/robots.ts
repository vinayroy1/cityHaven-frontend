import { COUNTRY_PREFIXES } from "@/app/nearby/_views/prefix";
import { PROPERTY_CATEGORY_ORDER, PROPERTY_CATEGORY_PAGES } from "@/constants/propertyListingPages";
import type { MetadataRoute } from "next";
import { SITE_URL } from "@/constants/seo";
import { LISTING_SITEMAP_FILE, LOCALITY_SITEMAP_FILES } from "@/lib/seo/listingSitemap";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: [
          "/",
          "/propertySearch",
          "/search/",
          "/buy",
          "/rent",
          "/pg",
          "/flatmate",
          "/commercial",
          "/plot",
          "/properties/",
          "/agents",
          "/agents/",
          "/new-projects",
          "/price-trends",
          "/home-loans",
          "/emi-calculator",
          "/stamp-duty-calculator",
          "/rental-agreement",
          "/rent-receipt",
          "/construction-companies",
          "/architects",
          "/pandit-vastu",
          "/area-converter",
          "/nearby",
          "/about",
          "/contact",
          "/pricing",
          "/policies",
          "/privacy",
          "/terms",
          "/community",
          "/post-property-free",
          ...PROPERTY_CATEGORY_ORDER.map((k) => PROPERTY_CATEGORY_PAGES[k].path),
          "/list-interior-business",
          "/list-your-hotel",
          "/list-construction-company",
          "/list-architect-naksha-business",
          "/list-pandit-services",
          "/become-property-advisor",
          "/post-project",
          "/flatmates/post",
        ],
        disallow: [
          "/api/",
          "/login",
          "/signup",
          "/dashboard/",
          "/admin/",
          "/claim/",
          "/reset-password",
          "/verify-email",
        ],
      },
    ],
    sitemap: [
      `${SITE_URL}/sitemap.xml`,
      // List / post landing pages and their city versions.
      `${SITE_URL}/sitemaps/${LISTING_SITEMAP_FILE}`,
      // Their locality versions (/rent-out-flat/pune/kharadi), one file per page type.
      ...LOCALITY_SITEMAP_FILES.map((f) => `${SITE_URL}/sitemaps/${f}`),
      `${SITE_URL}/nearby/sitemap.xml`,
      // Other countries: one file each, kept apart from the Indian guide sitemap.
      ...COUNTRY_PREFIXES.map((p) => `${SITE_URL}/nearby/sitemaps/${p}.xml`),
    ],
  };
}
