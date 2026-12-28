// Shown in a listing form when the picked country doesn't offer that listing (country registry `features`).
// The form hides its Post button at the same time (closedIn); the server refuses such a listing too.

import { Info } from "lucide-react";
import { getCountry, type CountryFeature } from "@/config/countries";
import { FEATURE_NAMES, featureOn } from "@/config/featurePages";

/** This kind of listing is closed in the country. */
export const closedIn = (feature: CountryFeature, countryCode?: string | null) => !featureOn(feature, countryCode);

export function CountryClosedNotice({ feature, countryCode, className = "" }: { feature: CountryFeature; countryCode?: string | null; className?: string }) {
  if (!closedIn(feature, countryCode)) return null;
  return (
    <div role="status" className={`flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-sm text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200 ${className}`}>
      <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <p>
        <b className="block font-semibold">
          {FEATURE_NAMES[feature]}: not available in {getCountry(countryCode).name} yet
        </b>
        You can&apos;t post here for this country. If you picked it by mistake, change the country.
      </p>
    </div>
  );
}
