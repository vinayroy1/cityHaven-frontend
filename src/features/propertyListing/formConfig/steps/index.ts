import type { Condition, FieldConfig, SectionConfig, StepConfig } from "../types";
import { basicDetailsStep } from "./basicDetails";
import { propertyProfileStep } from "./propertyProfile";
import { pricingAmenitiesStep } from "./pricingAmenities";
import { mediaReviewStep } from "./mediaReview";
import { advertiserSection } from "./advertiser";

/**
 * One page. Every question is kept; only where it sits changes:
 *  - type and location, then everything *required* (BHK, area, price, photos, title), marked `afterLocation`;
 *  - everything optional, marked `group: "more"`. ../layout.ts picks from these: a card or two beside the required
 *    questions, a few asked one by one once the listing is complete, and the rest under "Add more details".
 * A field that is required only sometimes (requiredWhen) is up front while it's required and optional otherwise.
 */
const all = (...c: Array<Condition | undefined>): Condition | undefined => {
  const list = c.filter(Boolean) as Condition[];
  return list.length === 0 ? undefined : list.length === 1 ? list[0] : { and: list };
};

export const isPhotoSection = (sec: SectionConfig) => sec.fields.some((f) => f.type === "media");

function splitSection(sec: SectionConfig): { req: SectionConfig | null; opt: SectionConfig | null } {
  // "Fill any one of these" (area) is mandatory as a whole; the price keeps "negotiable" right under it.
  const whole = sec.id === "titleDesc" || isPhotoSection(sec) || Boolean(sec.requireAny) || sec.fields.some((f) => f.type === "price");
  const req: FieldConfig[] = [];
  const opt: FieldConfig[] = [];
  for (const f of sec.fields) {
    if (f.later) opt.push(f);
    else if (whole || f.required || f.upFront) req.push(f);
    else if (f.requiredWhen) {
      req.push({ ...f, visibleWhen: all(f.visibleWhen, f.requiredWhen) });
      const { requiredWhen, ...rest } = f;
      opt.push({ ...rest, visibleWhen: all(f.visibleWhen, { not: requiredWhen }) });
    } else opt.push(f);
  }
  return {
    req: req.length ? { ...sec, afterLocation: true, group: undefined, collapsible: false, fields: req } : null,
    opt: opt.length ? { ...sec, id: `${sec.id}-more`, group: "more", requireAny: undefined, requiredHint: undefined, fields: opt } : null,
  };
}

/** "Located inside" (mall, business park…) is optional: asked later, not between the required type questions. */
const LOCATED_INSIDE = "context.locatedInsideSlug";
const basicSections = basicDetailsStep.sections ?? [];
const locatedInside: SectionConfig = {
  id: "locatedInside-more",
  title: "Located inside",
  group: "more",
  collapsible: true,
  fields: basicSections.flatMap((s) => s.fields.filter((f) => f.id === LOCATED_INSIDE)),
};
const typeSections = basicSections.map((s) => ({ ...s, fields: s.fields.filter((f) => f.id !== LOCATED_INSIDE) }));

const [photos, titleDesc] = [
  (mediaReviewStep.sections ?? []).filter(isPhotoSection),
  (mediaReviewStep.sections ?? []).filter((s) => !isPhotoSection(s)),
];
const laterSections = [
  ...(propertyProfileStep.sections ?? []),
  ...(pricingAmenitiesStep.sections ?? []),
  advertiserSection,
  ...photos,
  ...titleDesc,
].map(splitSection);

const listingPage: StepConfig = {
  ...basicDetailsStep,
  label: "Your listing",
  title: "List your property",
  caption: "Type, location, price & photos",
  sections: [
    ...typeSections,
    ...laterSections.flatMap((x) => (x.req ? [x.req] : [])),
    locatedInside,
    ...laterSections.flatMap((x) => (x.opt ? [x.opt] : [])),
  ],
};

/** A list of one, so scoring and validation keep working on "steps". */
export const listingSteps: StepConfig[] = [listingPage];

export {
  basicDetailsStep,
  propertyProfileStep,
  pricingAmenitiesStep,
  mediaReviewStep,
};
