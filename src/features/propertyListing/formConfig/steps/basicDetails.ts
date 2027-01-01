import {
  PROPERTY_SUBTYPES,
  PROPERTY_SUBCATEGORIES,
  LOCATED_INSIDE_OPTIONS,
} from "@/constants/backend-schema";
import type { Option, StepConfig } from "../types";
import { preset } from "../conditions";

/** Short button labels for the listing form (full names stay in the schema for titles and search). */
const SHORT_SUBTYPE: Record<string, string> = {
  "independent-house-villa": "House / Villa (Kothi)",
  "independent-builder-floor": "Builder Floor",
  "1rk-studio-apartment": "1 RK / Studio",
  "serviced-apartment": "Serviced Flat",
  "plot-land-res": "Residential plot",
  "farmhouse": "Farmhouse",
  "residential-other": "Other home",
  // Plain words for owners ("Retail" / "Hospitality" are portal jargon).
  "retail": "Shop / Showroom",
  "plot-land-com": "Commercial plot",
  "storage": "Warehouse / Godown",
  "industry": "Factory / Industrial",
  "hospitality": "Hotel / Guest house",
  "commercial-other": "Other business property",
};

const subtypesFor = (typeSlug: "residential" | "commercial" | "pg"): Option[] =>
  PROPERTY_SUBTYPES.filter((s) => s.propertyTypeSlug === typeSlug).map((s) => ({
    value: s.slug,
    label: SHORT_SUBTYPE[s.slug] ?? s.name,
  }));

const subCategoryOptions: Option[] = PROPERTY_SUBCATEGORIES.map((c) => ({
  value: c.slug,
  label: c.name,
  visibleWhen: { field: "context.propertySubTypeSlug", equals: c.propertySubTypeSlug },
}));

// LOCATED_INSIDE_OPTIONS duplicates the same 10 entries for office & retail.
const seenLocated = new Set<string>();
const locatedInsideOptions: Option[] = LOCATED_INSIDE_OPTIONS.filter((o) => {
  if (seenLocated.has(o.slug)) return false;
  seenLocated.add(o.slug);
  return true;
}).map((o) => ({ value: o.slug, label: o.name }));

export const basicDetailsStep: StepConfig = {
  id: "basic",
  label: "Basics",
  title: "What are you listing, and where?",
  caption: "Type & location",
  kind: "config",
  component: "location",
  sections: [
    {
      id: "intent",
      fields: [
        {
          id: "context.listingType",
          label: "I want to list my property for",
          type: "chip-radio",
          required: true,
          options: [
            { value: "SELL", label: "Sell" },
            { value: "RENT", label: "Rent / Lease" },
            { value: "PG", label: "PG / Hostel / Lodge" },
          ],
        },
      ],
    },
    {
      id: "classification",
      title: "What kind of property is it?",
      fields: [
        {
          // Not asked any more: owners found "Residential / Commercial" confusing. The property type
          // below sets it (option.sets), so the saved value, search and every condition are unchanged.
          id: "context.resCom",
          label: "Property category",
          type: "chip-radio",
          required: true,
          visibleWhen: { field: "context.listingType", equals: "__never__" },
          options: [
            { value: "RESIDENTIAL", label: "Residential" },
            { value: "COMMERCIAL", label: "Commercial" },
          ],
        },
        {
          id: "context.propertySubTypeSlug",
          label: "What are you listing?",
          type: "chip-radio",
          required: true,
          options: [
            ...subtypesFor("residential").map((o) => ({
              ...o,
              group: "For living · Residential",
              sets: { "context.resCom": "RESIDENTIAL" },
              visibleWhen: { field: "context.listingType", notEquals: "PG" },
            })),
            ...subtypesFor("commercial").map((o) => ({
              ...o,
              group: "For business · Commercial",
              sets: { "context.resCom": "COMMERCIAL" },
              visibleWhen: { field: "context.listingType", notEquals: "PG" },
            })),
            ...subtypesFor("pg").map((o) => ({
              ...o,
              visibleWhen: { field: "context.listingType", equals: "PG" },
            })),
          ],
        },
        {
          id: "context.propertySubCategorySlug",
          label: "Sub-category",
          type: "chip-radio",
          requiredWhen: { field: "context.propertySubTypeSlug", in: ["office", "retail"] },
          visibleWhen: { field: "context.propertySubTypeSlug", in: ["office", "retail"] },
          options: subCategoryOptions,
        },
        {
          id: "context.locatedInsideSlug",
          label: "Located inside",
          type: "chip-radio",
          visibleWhen: { field: "context.propertySubTypeSlug", in: ["office", "retail"] },
          options: locatedInsideOptions,
        },
      ],
    },
    {
      // Asked after the property type so the right options (e.g. Co-working operator) are already shown.
      // It records whose behalf the listing is on: it sets the card badge, the "Posted by" filter and
      // whether brokerage terms are asked, so staff pick the business they work for, not "agent".
      id: "listedBy",
      fields: [
        {
          id: "context.postedAs",
          label: "Who are you listing for?",
          helpText: "Family member, staff or sales team? Pick who you're listing for.",
          type: "chip-radio",
          required: true,
          options: [
            { value: "OWNER", label: "Owner / Family" },
            { value: "AGENT", label: "Broker / Agent" },
            { value: "BUILDER", label: "Builder / Developer", visibleWhen: preset("isNotPG") }, // PGs are run by owners or brokers
            // Co-working centres are usually listed by the operator who runs them, not the building owner.
            { value: "OPERATOR", label: "Co-working Operator", visibleWhen: preset("isCoworking") },
          ],
        },
        {
          // After the property type: plots aren't asked (few plot owners could tell which one theirs is).
          // Buyers see it on the property page and filter on it; it changes taxes, charges and papers to check.
          id: "context.saleType",
          label: "Is this a first sale or a resale?",
          type: "chip-radio",
          visibleWhen: preset("asksSaleType"),
          requiredWhen: preset("asksSaleType"),
          helpText: "If the owner bought it from a builder or another person, it's a resale, even if nobody has lived in it.",
          options: [
            { value: "NEW_BOOKING", label: "First sale (new)" },
            { value: "RESALE", label: "Resale" },
          ],
        },
      ],
    },
  ],
};
