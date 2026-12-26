import type { Condition, FieldConfig, SectionConfig, StepConfig } from "../types";
import { basicDetailsStep } from "./basicDetails";
import { propertyProfileStep } from "./propertyProfile";
import { pricingAmenitiesStep } from "./pricingAmenities";
import { mediaReviewStep } from "./mediaReview";

/** Last step: price, then photos, title and description, then publish. */
const pricePhotosStep: StepConfig = {
  ...pricingAmenitiesStep,
  label: "Price & Photos",
  title: "Set your price and add photos",
  caption: "Price, photos & publish",
  // Photos and title/description sit above amenities: they matter more to the listing.
  sections: (() => {
    const price = pricingAmenitiesStep.sections ?? [];
    const media = mediaReviewStep.sections ?? [];
    const at = price.findIndex((sec) => sec.id === "amenities");
    return at === -1 ? [...price, ...media] : [...price.slice(0, at), ...media, ...price.slice(at)];
  })(),
};

/**
 * 2 steps. Every question is kept; only where it sits changes:
 *  1. "Details": Basics (type + location) plus every *required* question from the old Property and
 *     Price & Photos steps (BHK, area, furnishing, title, price…), shown after the location.
 *  2. "Photos & more": photos first (at least 1 needed to publish), then everything optional (layout, parking, legal…).
 * A field that is required only sometimes (requiredWhen) sits in step 1 while it's required and in step 2 otherwise.
 * Old drafts saved a 6-, 4- or 3-step index; see migrateStepIndex.
 */
const all = (...c: Array<Condition | undefined>): Condition | undefined => {
  const list = c.filter(Boolean) as Condition[];
  return list.length === 0 ? undefined : list.length === 1 ? list[0] : { and: list };
};

function splitSection(sec: SectionConfig): { req: SectionConfig | null; opt: SectionConfig | null } {
  // Photos stay on step 2 (still required before publishing: PropertyListingFlow checks for a photo there).
  if (sec.fields.some((f) => f.type === "media")) return { req: null, opt: { ...sec, group: undefined } };
  // "Fill any one of these" (e.g. area) is mandatory as a whole; the price block keeps its small
  // options (negotiable, all-inclusive, tax excluded) right under the price.
  if (sec.firstStep || sec.requireAny || sec.fields.some((f) => f.type === "price")) return { req: { ...sec, afterLocation: true }, opt: null };
  const req: FieldConfig[] = [];
  const opt: FieldConfig[] = [];
  for (const f of sec.fields) {
    if (f.required) req.push(f);
    else if (f.requiredWhen) {
      req.push({ ...f, visibleWhen: all(f.visibleWhen, f.requiredWhen) });
      const { requiredWhen, ...rest } = f;
      opt.push({ ...rest, visibleWhen: all(f.visibleWhen, { not: requiredWhen }) });
    } else opt.push(f);
  }
  return {
    req: req.length ? { ...sec, afterLocation: true, group: undefined, collapsible: false, fields: req } : null,
    opt: opt.length ? { ...sec, id: `${sec.id}-more`, requireAny: undefined, requiredHint: undefined, fields: opt } : null,
  };
}

const laterSections = [...(propertyProfileStep.sections ?? []), ...(pricePhotosStep.sections ?? [])].map(splitSection);

const detailsStep: StepConfig = {
  ...basicDetailsStep,
  label: "Details",
  title: "Your property and price",
  caption: "Type, location & price",
  sections: [...(basicDetailsStep.sections ?? []), ...laterSections.flatMap((x) => (x.req ? [x.req] : []))],
};

const moreStep: StepConfig = {
  id: "more",
  label: "Photos & more",
  title: "Add photos and more details",
  caption: "Photos, extras & publish",
  kind: "config",
  // Photos first, then the optional extras.
  sections: (() => {
    const opt = laterSections.flatMap((x) => (x.opt ? [x.opt] : []));
    const isPhotos = (sec: SectionConfig) => sec.fields.some((f) => f.type === "media");
    return [...opt.filter(isPhotos), ...opt.filter((sec) => !isPhotos(sec))];
  })(),
};

export const listingSteps: StepConfig[] = [detailsStep, moreStep];

/** Step index from a draft saved by an older flow. */
const OLD_6_TO_NEW = [0, 0, 0, 1, 0, 0]; // basic, location, profile, features, pricing, media
const OLD_4_TO_NEW = [0, 0, 0, 0]; // basic, profile, pricing, media
const OLD_3_TO_NEW = [0, 0, 0]; // basics, property, price & photos: their required questions are all in step 1 now
export function migrateStepIndex(saved: number, savedStepCount?: number): number {
  // Drafts without a step count come from the 6-step flow.
  const i =
    savedStepCount === listingSteps.length
      ? saved
      : savedStepCount === 3
        ? (OLD_3_TO_NEW[saved] ?? 0)
        : savedStepCount === 4
          ? (OLD_4_TO_NEW[saved] ?? 0)
          : (OLD_6_TO_NEW[saved] ?? 0);
  return Math.max(0, Math.min(listingSteps.length - 1, i));
}

/** Review "Edit" links for the old step ids land on the step that now holds them. */
export const STEP_ALIASES: Record<string, string> = { location: "basic", profile: "basic", pricing: "basic", media: "basic", features: "more" };

export {
  basicDetailsStep,
  propertyProfileStep,
  pricingAmenitiesStep,
  mediaReviewStep,
};
