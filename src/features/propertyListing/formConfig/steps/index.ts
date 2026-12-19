import type { StepConfig } from "../types";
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
 * 3 steps: Basics (type + location) -> Property (essentials, extras optional) -> Price, photos & publish.
 * Old drafts saved a 6-step or 4-step index; see migrateStepIndex.
 */
export const listingSteps: StepConfig[] = [basicDetailsStep, propertyProfileStep, pricePhotosStep];

/** Step index from a draft saved by an older flow. */
const OLD_6_TO_NEW = [0, 0, 1, 1, 2, 2]; // basic, location, profile, features, pricing, media
const OLD_4_TO_NEW = [0, 1, 2, 2]; // basic, profile, pricing, media
export function migrateStepIndex(saved: number, savedStepCount?: number): number {
  // Drafts without a step count come from the 6-step flow.
  const i =
    savedStepCount === listingSteps.length
      ? saved
      : savedStepCount === 4
        ? (OLD_4_TO_NEW[saved] ?? 0)
        : (OLD_6_TO_NEW[saved] ?? 0);
  return Math.max(0, Math.min(listingSteps.length - 1, i));
}

/** Review "Edit" links for the old step ids land on the step that now holds them. */
export const STEP_ALIASES: Record<string, string> = { location: "basic", features: "profile", media: "pricing" };

export {
  basicDetailsStep,
  propertyProfileStep,
  pricingAmenitiesStep,
  mediaReviewStep,
};
