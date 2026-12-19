"use client";

import { useMemo } from "react";
import { COUNTRY_LIST, getCountry, type CountryConfig } from "@/config/countries";
import { INDIAN_STATES_AND_UTS } from "./LocationStep";
import { SearchableSelect } from "./SearchableSelect";

/** Country config from a stored country name ("India") or code ("IN"); India when unknown. */
export function countryFromName(value?: string | null): CountryConfig {
  const v = (value || "").trim().toLowerCase();
  return COUNTRY_LIST.find((c) => c.name.toLowerCase() === v || c.code.toLowerCase() === v) ?? getCountry("IN");
}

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
  const isIndia = current.code === "IN";
  const countryOptions = useMemo(() => COUNTRY_LIST.map((c) => ({ value: c.code, label: `${c.flag} ${c.name}` })), []);
  const states = isIndia ? INDIAN_STATES_AND_UTS : current.regions ?? [];
  const regionLabel = isIndia ? "State / Union Territory" : current.regionLabel;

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
          placeholder={`Select ${isIndia ? "State / UT" : regionLabel}`}
          searchPlaceholder={`Search ${regionLabel}...`}
          emptyMessage={`No matching ${regionLabel.toLowerCase()} found`}
        />,
      )}
    </>
  );
}
