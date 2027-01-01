// The last step before a listing is saved:
//  - withoutHiddenAnswers: someone who fills in a flat and then switches to a shop must not post a shop with bedrooms.
//    The form keeps the flat's answers (switching back brings them back); they are only left out of what is sent.
//  - updatePayload: an edit sends "empty" for every answer that was removed. The backend leaves fields it isn't sent
//    as they are, so without this a removed deposit or cabin count stayed on the listing.

import type { PropertyListingFormValues } from "@/types/propertyListing.types";
import { getValue } from "./formConfig/conditions";
import { listingSteps } from "./formConfig/steps";
import { isFieldShown, isSectionShown } from "./formConfig/terms";
import type { FieldConfig } from "./formConfig/types";
import { mapFormToApiPayload } from "./mapper";
import { initialPropertyListingFormValues } from "./slice";

type Tree = Record<string, unknown>;

const setPath = (tree: Tree, path: string[], value: unknown): Tree => {
  const [head, ...rest] = path;
  return { ...tree, [head]: rest.length ? setPath((tree?.[head] as Tree) ?? {}, rest, value) : value };
};

/** Every form path one question writes to. */
function pathsOf(f: FieldConfig): string[] {
  const own =
    f.type === "chip-flags"
      ? (f.options ?? []).map((o) => String(o.value))
      : f.type === "brokerage"
        ? ["pricing.brokerage", "pricing.brokerageType", "pricing.brokerageNegotiable"]
        : [f.id];
  return [...own, f.unitField, f.perUnitField, f.anyFlagPath]
    // What kind of property it is (context.*) is chosen in the type picker, not in these questions: never touched.
    // Resale / new booking is a normal question: not kept from a draft when it isn't asked.
    .filter((p): p is string => Boolean(p) && (p === "context.saleType" || !p!.startsWith("context.")));
}

/** The values with every answer whose question isn't on the page put back to how a new form starts. */
export function withoutHiddenAnswers(values: PropertyListingFormValues): PropertyListingFormValues {
  let out = values;
  // Twice: an answer that is dropped can hide a question that depended on it.
  for (let pass = 0; pass < 2; pass++) {
    const all = listingSteps.flatMap((step) =>
      (step.sections ?? []).flatMap((s) => s.fields.map((f) => ({ f, shown: isSectionShown(s, out) && isFieldShown(f, out) }))),
    );
    const visible = new Set(all.filter((x) => x.shown).flatMap((x) => pathsOf(x.f)));
    const hidden = new Set(all.filter((x) => !x.shown).flatMap((x) => pathsOf(x.f)).filter((p) => !visible.has(p)));
    for (const path of hidden) {
      const start = getValue(initialPropertyListingFormValues, path);
      if (getValue(out, path) !== start) out = setPath(out as unknown as Tree, path.split("."), start) as unknown as PropertyListingFormValues;
    }
    // Several questions can share one list (the amenity groups): drop only what belongs to the hidden ones.
    for (const path of visible) {
      const list = getValue(out, path);
      if (!Array.isArray(list)) continue;
      const options = (shown: boolean) => new Set(all.filter((x) => x.shown === shown && x.f.id === path).flatMap((x) => (x.f.options ?? []).map((o) => o.value)));
      const on = options(true);
      const off = options(false);
      const kept = list.filter((v) => on.has(v) || !off.has(v));
      if (kept.length !== list.length) out = setPath(out as unknown as Tree, path.split("."), kept) as unknown as PropertyListingFormValues;
    }
  }
  return out;
}

/** Not answers of the person editing, or never empty: left alone when missing. */
const KEEP = new Set([
  "title", "listingType", "propertyTypeSlug", "propertySubTypeSlug", "countryCode", "price", "status", "qcStatus", "ownerId", "createdById",
  "organizationId", "projectId", "ownerName", "ownerContact", "ownerPassword", "adminNotes", "draftState", "structure", "media", "aiMetadata",
  "coworkingPlans", "cityId", "cityName", "localityId", "locality",
]);
/** Sent as a name, stored as an id. */
const STORED_AS: Record<string, string> = { propertySubCategorySlug: "propertySubCategoryId", locatedInsideSlug: "locatedInsideId" };

const sameKind = (a: PropertyListingFormValues, b: PropertyListingFormValues) =>
  (["listingType", "resCom", "propertySubTypeSlug", "propertySubCategorySlug"] as const).every((k) => (a.context?.[k] || "") === (b.context?.[k] || ""));

/** What an edit sends: the new answers, plus "empty" for each answer the listing had that is now gone. */
export function updatePayload(values: PropertyListingFormValues, original?: PropertyListingFormValues): Record<string, unknown> {
  if (!original) return mapFormToApiPayload(values);
  // Same kind of property: a saved answer the page doesn't ask (an old listing's) stays as it is.
  const next = mapFormToApiPayload(sameKind(values, original) ? values : withoutHiddenAnswers(values)) as Record<string, unknown>;
  const before = mapFormToApiPayload(original) as Record<string, unknown>;
  const removed: Record<string, unknown> = {};
  for (const [key, was] of Object.entries(before)) {
    if (key in next || KEEP.has(key)) continue;
    // Lists and tick-lists are emptied; anything else becomes "no answer".
    removed[STORED_AS[key] ?? key] = Array.isArray(was) ? [] : was && typeof was === "object" ? {} : null;
  }
  return { ...removed, ...next };
}
