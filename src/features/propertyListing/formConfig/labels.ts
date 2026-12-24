import { currencySymbol } from "@/lib/money";
import type { FormValues } from "./types";

/**
 * Field labels in the form config write the currency as "{currency}" ("Monthly rent ({currency})").
 * This fills in the listing country's symbol (rupee sign in India, AED in the UAE …) wherever a label is shown.
 */
export const CURRENCY_TOKEN = "{currency}";

export function listingCountry(values: FormValues | undefined): string | undefined {
  return (values as { location?: { countryCode?: string } } | undefined)?.location?.countryCode;
}

export function currencyLabel(label: string, countryCode?: string | null): string {
  return label.includes(CURRENCY_TOKEN) ? label.split(CURRENCY_TOKEN).join(currencySymbol(countryCode || undefined)) : label;
}
