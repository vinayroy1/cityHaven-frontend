import type { StepConfig } from "../types";
import { basicDetailsStep } from "./basicDetails";
import { propertyProfileStep } from "./propertyProfile";
import { pricingAmenitiesStep } from "./pricingAmenities";
import { mediaReviewStep } from "./mediaReview";

/**
 * 4 steps: Basics (type + location) -> Property (essentials, extras optional) -> Price -> Photos & publish.
 * Old drafts saved a 6-step index; see migrateStepIndex.
 */
export const listingSteps: StepConfig[] = [
  basicDetailsStep,
  propertyProfileStep,
  pricingAmenitiesStep,
  mediaReviewStep,
];

/** Step index from a draft saved by the old 6-step flow (basic, location, profile, features, pricing, media). */
const OLD_TO_NEW = [0, 0, 1, 1, 2, 3];
export function migrateStepIndex(saved: number, savedStepCount?: number): number {
  // Drafts without a step count come from the 6-step flow.
  const i = savedStepCount === listingSteps.length ? saved : (OLD_TO_NEW[saved] ?? 0);
  return Math.max(0, Math.min(listingSteps.length - 1, i));
}

/** Review "Edit" links for the old step ids land on the step that now holds them. */
export const STEP_ALIASES: Record<string, string> = { location: "basic", features: "profile" };

export {
  basicDetailsStep,
  propertyProfileStep,
  pricingAmenitiesStep,
  mediaReviewStep,
};
