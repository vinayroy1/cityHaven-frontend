"use client";

import { useMemo } from "react";
import { COUNTRY_LIST, getCountry, getCountryProfile, type CountryConfig } from "@/config/countries";
import { countryCodeFromName } from "@/lib/listingPlacePrefill";
import { SearchableSelect } from "./SearchableSelect";

/** Country config from a stored country name ("India", "UAE") or code ("IN"); India when unknown. */
export function countryFromName(value?: string | null): CountryConfig {
  return getCountry(countryCodeFromName(value));
}

/**
 * Forms that work with the country by name, whose API stores a code: the form's name for a saved profile
 * (or one started from a city page), and the code to save. Undefined for a new listing with no place.
 */
export const savedCountryName = (p: unknown): string | undefined => {
  const x = p as { country?: string | null; countryCode?: string | null } | null | undefined;
  return x?.country || (x?.countryCode ? getCountry(x.countryCode).name : undefined);
};
export const countryCodeToSave = (form: unknown) => countryFromName((form as { country?: string }).country).code;

/**
 * Country + State dropdowns, the same searchable selects as the property listing form.
 * For forms that store the country by name; switching country clears the state (and the parent
 * should clear city / locality / pincode in `onCountryChange`).
 */
export function CountryStateSelects({
  country,
  state,
  onCountryChange,
  onStateChange,
  renderField,
}: {
  /** Stored country name, e.g. "India". */
  country?: string | null;
  state?: string | null;
  onCountryChange: (countryName: string) => void;
  onStateChange: (state: string) => void;
  /** Wraps each select in the form's own field/label component. */
  renderField: (label: string, control: React.ReactNode) => React.ReactNode;
}) {
  const current = countryFromName(country);
  const place = getCountryProfile(current.code).address;
  const countryOptions = useMemo(() => COUNTRY_LIST.map((c) => ({ value: c.code, label: `${c.flag} ${c.name}` })), []);
  const states = place.regions ?? [];
  const regionLabel = place.formRegionLabel;

  return (
    <>
      {renderField(
        "Country",
        <SearchableSelect
          value={current.code}
          onChange={(code) => {
            const next = getCountry(code || "IN");
            if (next.code === current.code) return;
            onCountryChange(next.name);
            onStateChange("");
          }}
          options={countryOptions}
          placeholder="Select Country"
          searchPlaceholder="Search Country..."
          emptyMessage="No matching country found"
          clearable={false}
        />,
      )}
      {renderField(
        regionLabel,
        <SearchableSelect
          value={state ?? ""}
          onChange={(v) => onStateChange(v || "")}
          options={states}
          placeholder={`Select ${place.formRegionShort}`}
          searchPlaceholder={`Search ${regionLabel}...`}
          emptyMessage={`No matching ${regionLabel.toLowerCase()} found`}
        />,
      )}
    </>
  );
}
