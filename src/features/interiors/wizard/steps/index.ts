import type { StepConfig } from "@/lib/listingEngine/types";
import { identityStep } from "./identity";
import { locationStep } from "./location";
import { servicesStep } from "./services";
import { materialsStep } from "./materials";
import { pricingStep } from "./pricing";
import { portfolioStep } from "./portfolio";
import { teamStep } from "./team";
import { warrantyStep } from "./warranty";
import { contactStep } from "./publish";

export { identityStep, locationStep, servicesStep, materialsStep, pricingStep, portfolioStep, teamStep, warrantyStep, contactStep };

/** Phases shown on the step rail (competitor research: 3 phases, not 9 equal steps). */
export const INTERIOR_PHASES = ["About your studio", "Show your work", "Trust & publish"] as const;

/** Wizard order. Step ids equal InteriorWizardSection keys and PATCH /interiors/me/sections/:section. */
export const interiorSteps: StepConfig[] = [
  identityStep,
  locationStep,
  servicesStep,
  pricingStep,
  portfolioStep,
  materialsStep,
  teamStep,
  warrantyStep,
  contactStep,
];

/**
 * First-time setup asks only what a homeowner needs to find, judge and contact the studio, so a
 * designer can go live in a few minutes (mobile included). Everything else (pitch, links, travel
 * radius, styles, in-house capabilities, packages, room pricing, consultations, materials, team,
 * documents, warranty, working hours, detailed projects, legal name, cover banner, privacy and lead
 * preferences) is added later from the dashboard, where every section of `interiorSteps` stays
 * editable. Those items are RECOMMENDED in readiness, so they never block going live.
 * No separate review: the preview stays one tap away in the wizard header.
 */
const SETUP_SECTIONS: Record<string, string[]> = {
  identity: ["providerType", "individualBasics", "companyBasics", "branding"],
  location: ["primaryLocation", "branches"], // branches: companies only (a Head Office is required)
  services: ["offerings"],
  pricing: ["startingPrice"],
  portfolio: ["gallery"],
  contact: ["contactDetails"],
};

/** Fields inside the kept sections that only the dashboard asks for (owner effort, little value to a homeowner). */
const SETUP_HIDDEN_FIELDS = new Set([
  "identity.fullName", // ID-proof name: needed only for verification, asked in the dashboard
  "identity.legalName",
  "identity.yearEstablished",
  "identity.teamSizeRange",
  "identity.coverBanner",
  "pricing.startingRateMaterialIncluded",
  "pricing.startingRateLaborIncluded",
  "contact.whatsappSameAsPhone", // defaults to on (WhatsApp = phone); changeable in the dashboard
  "contact.whatsapp",
  "contact.showPhonePublicly",
  "contact.isEmailPublic",
  "contact.leadPreference",
]);

/** Section props for setup: ServiceCards drops its capacity questions (sq.ft range, projects at once). */
const SETUP_SECTION_PROPS: Record<string, Record<string, unknown>> = {
  offerings: { compact: true },
};

const setupStepsSeparate: StepConfig[] = interiorSteps
  .filter((s) => s.id in SETUP_SECTIONS)
  .map((s) => {
    const keep = SETUP_SECTIONS[s.id];
    const step: StepConfig = {
      ...s,
      sections: (s.sections ?? [])
        .filter((sec) => keep.includes(sec.id))
        .map((sec) => ({
          ...sec,
          fields: sec.fields
            .filter((f) => !SETUP_HIDDEN_FIELDS.has(f.id))
            // Setup asks who answers enquiries (also pre-fills the sign-up popup's name).
            .map((f) => (f.id === "contact.contactName" ? { ...f, label: "Your name", required: true, placeholder: "Full name" } : f)),
          ...(SETUP_SECTION_PROPS[sec.id] ? { props: { ...sec.props, ...SETUP_SECTION_PROPS[sec.id] } } : {}),
        })),
    };
    if (s.id === "portfolio") {
      return {
        ...step,
        label: "Work photos",
        title: "Photos of your work",
        description: "Optional, but profiles with photos get far more enquiries. Select many photos at once; detailed projects can be added from your dashboard later.",
      };
    }
    return step;
  });

/** Every custom component name referenced by the step config. */
export const INTERIOR_CUSTOM_COMPONENT_NAMES = [
  "ProviderTypeCards",
  "PrimaryLocationEditor",
  "BranchManager",
  "MaterialSpecTable",
  "PackageManager",
  "RoomPricingTable",
  "ConsultationPicker",
  "BranchPricingOverrides",
  "PortfolioManager",
  "TeamManager",
  "DocumentUploader",
  "WarrantyMatrix",
  "ServiceCards",
  "DesignStyleTiles",
  "ProcessTimeline",
  "ReadinessChecklist",
  "PublicPreview",
] as const;
export type InteriorCustomComponentName = (typeof INTERIOR_CUSTOM_COMPONENT_NAMES)[number];

/** Shows `b`'s sections inside `a` (b's own show-condition moves onto each of its sections). */
function mergeSteps(a: StepConfig, b: StepConfig, label: string): StepConfig {
  const gate = b.visibleWhen;
  return {
    ...a,
    label,
    aliases: [...(a.aliases ?? []), b.id, ...(b.aliases ?? [])],
    sections: [
      ...(a.sections ?? []),
      ...(b.sections ?? []).map((sec) => ({
        ...sec,
        visibleWhen: gate ? (sec.visibleWhen ? { and: [gate, sec.visibleWhen] } : gate) : sec.visibleWhen,
      })),
    ],
  };
}

/**
 * First-time setup in 2 steps: About you, location, work photos & contact -> Services & pricing (publish).
 * Photos and contact sit on step 1, so photos are picked once and a poster who stops still leaves a way
 * to reach them. Section ids are unchanged (each edit still saves to its own section; readiness links use aliases).
 */
export const interiorSetupSteps: StepConfig[] = (() => {
  const byId = new Map(setupStepsSeparate.map((st) => [st.id, st]));
  const get = (id: string) => byId.get(id)!;
  const merged = mergeSteps(mergeSteps(mergeSteps(get("identity"), get("location"), ""), get("portfolio"), ""), get("contact"), "About you & photos");
  // One "Photos" card: logo + work photos together (each field still saves to its own section).
  const gallery = merged.sections?.find((sec) => sec.id === "gallery");
  const about: StepConfig = {
    ...merged,
    sections: (merged.sections ?? [])
      .filter((sec) => sec.id !== "gallery")
      .map((sec) =>
        sec.id === "branding" && gallery
          ? {
              ...sec,
              title: "Photos",
              description: "Your logo or photo, and photos of your work. Profiles with photos get far more enquiries.",
              mobileColumns: undefined,
              fields: [...sec.fields, ...gallery.fields],
            }
          : sec,
      ),
  };
  return [
    about,
    {
      ...mergeSteps(get("services"), get("pricing"), "Services & pricing"),
      // Always listed, so the form reads "Step 1 of 2" before the type is picked (step 1 still has to pass first).
      visibleWhen: undefined,
      title: "Services & pricing",
      description: "Pick what you offer and a starting price, then go live.",
    },
  ];
})();
