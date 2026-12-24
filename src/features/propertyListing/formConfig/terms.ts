import { getCountryProfile } from "@/config/countries";
import type { FieldConfig, Option } from "./types";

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

/**
 * The field as this country shows it: label, placeholder and help text reworded, option labels reworded,
 * and options the country doesn't offer left out — unless it is the saved value (editing never loses a choice).
 */
export function localizeField(field: FieldConfig, countryCode: string | null | undefined, savedValue?: unknown): FieldConfig {
  const w = wording(countryCode);
  if (w.preset === "local" && !Object.keys(w.text).length && !w.hidden.length) return field;
  const hidden = new Set(w.hidden);
  const saved = savedValue == null ? "" : String(savedValue);
  return {
    ...field,
    label: localText(field.label, countryCode),
    placeholder: localText(field.placeholder, countryCode),
    helpText: localText(field.helpText, countryCode),
    options: field.options
      ?.filter((o) => !hidden.has(optionKey(field.id, o.value)) || String(o.value) === saved)
      .map((o) => {
        const label = w.text[optionKey(field.id, o.value)];
        return label ? { ...o, label } : o;
      }),
  };
}
