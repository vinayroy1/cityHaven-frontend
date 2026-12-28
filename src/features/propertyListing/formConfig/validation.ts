// Derives the list of field paths to validate for a given step, based on which
// sections/fields are currently visible and required. Replaces the old static
// `stepValidations` map (which drifted out of sync with the rendered fields).

import { evaluateCondition, getValue } from "./conditions";
import { isFieldShown, isSectionShown } from "./terms";
import type { FieldConfig, FormValues, StepConfig } from "./types";
import { currencyLabel, listingCountry } from "./labels";

export function requiredPathsForStep(step: StepConfig, values: FormValues): string[] {
  if (step.kind === "custom") {
    // Location step — enforced by the bespoke component, but gate on the essentials.
    return ["location.cityName", "location.locality"];
  }
  // Location block inside a config step (Basics): same essentials.
  const paths: string[] = step.component === "location" ? ["location.cityName", "location.locality"] : [];
  for (const section of step.sections ?? []) {
    if (!isSectionShown(section, values)) continue;
    for (const field of section.fields) {
      if (!isFieldShown(field, values)) continue;
      const required =
        field.required || (field.requiredWhen ? evaluateCondition(values, field.requiredWhen) : false);
      if (required) paths.push(field.id);
    }
  }
  return paths;
}

/** A filled-in answer that isn't in the form it must have (a licence number without any digits). */
export const isWrongFormat = (field: FieldConfig, values: FormValues): boolean =>
  Boolean(field.pattern) && isFieldFilled(values, field.id) && !field.pattern!.value.test(String(getValue(values, field.id)));

/** Shown questions, optional ones too, with an answer in the wrong form. */
export function wrongFormatFields(step: StepConfig, values: FormValues): (RequiredFieldMeta & { message: string })[] {
  return (step.sections ?? [])
    .filter((s) => isSectionShown(s, values))
    .flatMap((s) => s.fields.filter((f) => isFieldShown(f, values) && isWrongFormat(f, values)))
    .map((f) => ({ id: f.id, label: f.label, message: f.pattern!.message }));
}

/** Visible `requireAny` sections with none of their visible fields filled; returns their first field (to focus). */
export function unmetAnySections(step: StepConfig, values: FormValues): RequiredFieldMeta[] {
  if (step.kind === "custom") return [];
  const result: RequiredFieldMeta[] = [];
  for (const section of step.sections ?? []) {
    if (!section.requireAny || !isSectionShown(section, values)) continue;
    if (section.requireAny !== true && !evaluateCondition(values, section.requireAny)) continue;
    const visible = section.fields.filter((f) => isFieldShown(f, values));
    if (visible.length && !visible.some((f) => isFieldFilled(values, f.id))) {
      result.push({ id: visible[0].id, label: section.requiredHint ?? `Fill one of: ${section.title ?? section.id}`, sectionTitle: section.title });
    }
  }
  return result;
}

export function allRequiredPaths(steps: StepConfig[], values: FormValues): string[] {
  return steps.flatMap((s) => requiredPathsForStep(s, values));
}

export type RequiredFieldMeta = {
  id: string;
  label: string;
  sectionTitle?: string;
};

export function getRequiredFieldsForStep(step: StepConfig, values: FormValues): RequiredFieldMeta[] {
  if (step.kind === "custom") {
    return [
      { id: "location.cityName", label: "City" },
      { id: "location.locality", label: "Locality" },
    ];
  }
  const result: RequiredFieldMeta[] = [];
  for (const section of step.sections ?? []) {
    if (!isSectionShown(section, values)) continue;
    for (const field of section.fields) {
      if (!isFieldShown(field, values)) continue;
      const required =
        field.required || (field.requiredWhen ? evaluateCondition(values, field.requiredWhen) : false);
      if (required) {
        result.push({
          id: field.id,
          label: currencyLabel(field.label, listingCountry(values)),
          sectionTitle: section.title,
        });
      }
    }
  }
  // Location block after the sections (Basics step).
  if (step.component === "location") {
    result.push({ id: "location.cityName", label: "City", sectionTitle: "Location" }, { id: "location.locality", label: "Locality", sectionTitle: "Location" });
  }
  return result;
}

export function isFieldFilled(values: FormValues, path: string): boolean {
  const parts = path.split(".");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let cur: any = values;
  for (const part of parts) {
    if (cur === null || cur === undefined || typeof cur !== "object") return false;
    cur = cur[part];
  }
  if (cur === undefined || cur === null || cur === "") return false;
  if (typeof cur === "string") return cur.trim().length > 0;
  if (Array.isArray(cur)) return cur.length > 0;
  return true;
}

/**
 * Rough time left to publish, for the progress header ("About 2 min left"):
 * ~6s per empty required field, ~15s per step still to see, ~20s for photos.
 */
export function estimateMinutesLeft(steps: StepConfig[], current: number, values: FormValues): number {
  let seconds = 0;
  steps.forEach((step, i) => {
    if (i < current) return;
    const missing = requiredPathsForStep(step, values).filter((p) => !isFieldFilled(values, p)).length;
    seconds += missing * 6 + (i > current ? 15 : 0);
    if (step.sections?.some((s) => s.fields.some((f) => f.type === "media"))) seconds += 20;
  });
  return Math.max(1, Math.round(seconds / 60));
}
