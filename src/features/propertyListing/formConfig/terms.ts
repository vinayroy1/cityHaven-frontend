import { getCountryProfile } from "@/config/countries";
import { evaluateCondition, getValue } from "./conditions";
import type { FieldConfig, FormValues, Option, SectionConfig } from "./types";

/**
 * Country wording for the listing form, from the country registry's `listing` settings.
 * The form config is written in Indian English; India has no overrides, so it reads exactly as written.
 * Keys are explained on ListingWording in the registry.
 */
const wording = (countryCode?: string | null) => getCountryProfile(countryCode || undefined).listing;

/** Exact form text (label, placeholder, help line) as this country words it. */
export function localText(text: string, countryCode?: string | null): string;
export function localText(text: string | undefined, countryCode?: string | null): string | undefined;
export function localText(text: string | undefined, countryCode?: string | null) {
  if (!text) return text;
  return wording(countryCode).text[text] ?? text;
}

/** A word used when building text, e.g. term("bedroomUnit", cc, "BHK") -> "Bed" outside India. */
export const term = (word: string, countryCode: string | null | undefined, fallback: string) =>
  wording(countryCode).text[`term.${word}`] ?? fallback;

/** Property-type name for titles ("Warehouse" for "storage" outside India). */
export const localTypeName = (slug: string | undefined, countryCode: string | null | undefined, fallback: string) =>
  (slug && wording(countryCode).text[`name=${slug}`]) || fallback;

const optionKey = (fieldId: string, value: Option["value"]) => `${fieldId}=${String(value)}`;

/** Every value a saved answer holds: a single value, a list (chips), or the "on" keys of a yes/no map. */
function savedValues(value: unknown): Set<string> {
  // false = an untouched yes/no question (the form starts toggles at false), not an answer.
  if (value === undefined || value === null || value === "" || value === false) return new Set();
  if (Array.isArray(value)) return new Set(value.map(String));
  if (typeof value === "object") return new Set(Object.entries(value as Record<string, unknown>).filter(([, v]) => v).map(([k]) => k));
  return new Set([String(value)]);
}

const listingCountry = (values: FormValues) => getValue(values, "location.countryCode") as string | undefined;

/** True when the field already holds an answer this field shows (so editing never hides a saved answer). */
function hasSavedAnswer(field: FieldConfig, values: FormValues): boolean {
  const saved = savedValues(getValue(values, field.id));
  if (!saved.size) return false;
  // Several amenity groups share one list: only the group's own options count.
  if (field.options?.length && Array.isArray(getValue(values, field.id))) return field.options.some((o) => saved.has(String(o.value)));
  return true;
}

/** The listing country leaves this question out ("field=<key or id>"), unless it already has an answer. */
export function countryHidesField(field: FieldConfig, values: FormValues): boolean {
  const hidden = wording(listingCountry(values)).hidden;
  if (!hidden.length || !hidden.includes(`field=${field.key ?? field.id}`)) return false;
  return !hasSavedAnswer(field, values);
}

/** The listing country leaves this section out ("section=<id>"), unless one of its questions has an answer. */
export function countryHidesSection(section: SectionConfig, values: FormValues): boolean {
  const hidden = wording(listingCountry(values)).hidden;
  if (!hidden.length || !hidden.includes(`section=${section.id}`)) return false;
  return !section.fields.some((f) => hasSavedAnswer(f, values));
}

/**
 * Whether a section / field is on screen: its own condition and the listing country's settings.
 * The renderer, required-field checks and the progress score all use this, so they always agree.
 */
export const isSectionShown = (section: SectionConfig, values: FormValues) =>
  evaluateCondition(values, section.visibleWhen) && !countryHidesSection(section, values);
export const isFieldShown = (field: FieldConfig, values: FormValues) =>
  evaluateCondition(values, field.visibleWhen) && !countryHidesField(field, values);

/**
 * The field as this country shows it: label, placeholder and help text reworded, option labels reworded,
 * and options the country doesn't offer left out — unless it is the saved value (editing never loses a choice).
 */
export function localizeField(field: FieldConfig, countryCode: string | null | undefined, savedValue?: unknown): FieldConfig {
  const w = wording(countryCode);
  if (w.preset === "local" && !Object.keys(w.text).length && !w.hidden.length) return field;
  const hidden = new Set(w.hidden);
  const saved = savedValues(savedValue);
  return {
    ...field,
    label: localText(field.label, countryCode),
    placeholder: localText(field.placeholder, countryCode),
    helpText: localText(field.helpText, countryCode),
    options: field.options
      ?.filter((o) => !hidden.has(optionKey(field.id, o.value)) || saved.has(String(o.value)))
      .map((o) => {
        const label = w.text[optionKey(field.id, o.value)];
        return label ? { ...o, label } : o;
      }),
  };
}
