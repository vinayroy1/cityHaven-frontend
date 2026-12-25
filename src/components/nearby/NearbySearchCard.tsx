import { Search } from "lucide-react";
import { NearbyFinder } from "@/components/nearby/NearbyFinder";
import { CATEGORY_META } from "@/components/nearby/nearbyCategories";

/**
 * The locality-guide search card (gradient border, "Pick a city…" header, category dots), shared by
 * /nearby, the city pages and the locality pages so every guide page searches with the same UI.
 * `stacked` = one field per row, for narrow places such as the locality page sidebar.
 */
export function NearbySearchCard({
  countryCode,
  defaultCity,
  title = "Pick a city, then your locality",
  stacked = false,
  className = "",
}: {
  countryCode?: string;
  defaultCity?: string;
  title?: string;
  stacked?: boolean;
  className?: string;
}) {
  return (
    <div className={`relative text-left ${className}`}>
      <div
        aria-hidden
        className="pointer-events-none absolute -inset-4 rounded-[28px] bg-gradient-to-r from-rose-300/40 via-rose-200/30 to-amber-200/40 blur-2xl dark:from-rose-900/30 dark:to-amber-900/20"
      />
      <div className="relative rounded-2xl bg-gradient-to-r from-rose-500 via-rose-400 to-amber-400 p-[1.5px] shadow-xl shadow-rose-900/10">
        <div className="rounded-[15px] bg-white p-2 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 pb-1 pt-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
              <Search className="h-3.5 w-3.5 text-rose-600" /> {title}
            </span>
            {!stacked && (
              <span className="flex items-center gap-1">
                {(["metro", "hospital", "school", "mall", "airport"] as const).map((k) => {
                  const meta = CATEGORY_META[k];
                  const Icon = meta.icon;
                  return (
                    <span key={k} title={meta.label} className={`inline-flex h-6 w-6 items-center justify-center rounded-full ${meta.dot}`}>
                      <Icon className="h-3 w-3" />
                    </span>
                  );
                })}
              </span>
            )}
          </div>
          {stacked ? (
            <div className="p-2">
              <NearbyFinder defaultCity={defaultCity} countryCode={countryCode} stacked />
            </div>
          ) : (
            <NearbyFinder bare defaultCity={defaultCity} countryCode={countryCode} />
          )}
        </div>
      </div>
    </div>
  );
}
