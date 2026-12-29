"use client";

import React from "react";
import { useRouter } from "next/navigation";
import type { LucideIcon } from "lucide-react";
import { HeaderNav } from "@/app/homePage/components/HeaderNav";
import { PageBreadcrumbs } from "@/components/common/PageBreadcrumbs";
import { useAuthed } from "@/lib/hooks/useAuthed";
import { countryCodeFromName, type ListingPlacePrefill } from "@/lib/listingPlacePrefill";
import { getCountry } from "@/config/countries";
import type { ListingCity } from "@/constants/listingCities";

type ListingId = number | "new";

/** What a "my listing" query returns for these wizards (construction, architect, pandit). */
export type OwnerData = { profile: { id: number } | null; readiness: { canSubmit: boolean; pct: number; items: unknown[] }; billing: unknown };

/** A brand-new listing before the first save (no account needed to start filling it). */
export const EMPTY_OWNER_DATA = { profile: null, readiness: { canSubmit: false, pct: 0, items: [] }, billing: null } as const;

type WizardProps<D> = { data: D | undefined; onDone?: () => void; onCreated?: (id: number) => void };

/**
 * Public posting page for the multi-step business wizards, outside the dashboard, like property listing.
 * Logged out: the first step can be filled in; its save opens the signup popup and then goes through
 * (lib/api/baseQueryWithReauth). Photos upload when a step is saved (lib/deferredUpload). After the
 * wizard finishes, the owner lands on the dashboard page that manages the listing.
 */
export function PublicListingPost<D extends OwnerData>({
  icon: Icon,
  eyebrow,
  title,
  subtitle,
  useOwnerQuery,
  Wizard,
  manageHref,
  cityContext,
  prefill,
}: {
  icon: LucideIcon;
  eyebrow: string;
  title: string;
  subtitle: string;
  useOwnerQuery: (id: ListingId, opts: { skip: boolean }) => { data?: D };
  Wizard: React.ComponentType<WizardProps<D>>;
  manageHref: (id: number) => string;
  cityContext?: ListingCity;
  /** City / locality page: the place the new listing starts with (owner can change it). */
  prefill?: ListingPlacePrefill;
}) {
  const router = useRouter();
  const authed = useAuthed();
  const [id, setId] = React.useState<ListingId>("new");
  // "new" for a signed-in owner gives the same empty listing plus their account's settings.
  const { data } = useOwnerQuery(id, { skip: !authed });
  // Keep the last answer while moving from "new" to the created id, so the wizard isn't reset.
  const [last, setLast] = React.useState<D | undefined>(undefined);
  if (data && data !== last) setLast(data);
  const rawCurrent = data ?? last ?? (EMPTY_OWNER_DATA as unknown as D);
  const current = React.useMemo(() => {
    const place = prefill ?? (cityContext && { city: cityContext.city, state: cityContext.state, country: cityContext.country });
    if (!place) return rawCurrent;
    const profile = (rawCurrent.profile ?? {}) as Record<string, unknown>;
    if (profile.city) return rawCurrent;
    return {
      ...rawCurrent,
      profile: {
        ...profile,
        city: place.city,
        state: place.state,
        // These forms save the country by its full name; city pages may say "UAE".
        country: getCountry(countryCodeFromName(place.country)).name,
        ...(place.locality ? { locality: place.locality } : {}),
        ...(place.pincode ? { pincode: place.pincode } : {}),
      },
    } as D;
  }, [rawCurrent, cityContext, prefill]);
  // A ref: the wizard creates and finishes in one press, before it sees a new render.
  const createdId = React.useRef<number | null>(null);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <HeaderNav />
      <div className="mx-auto w-full max-w-4xl px-4 pb-32 pt-4 sm:px-6 sm:pb-12 sm:pt-8">
        <PageBreadcrumbs items={[{ label: eyebrow }]} renderJsonLd={false} className="mb-2" />
        <div className="mb-5 flex items-center gap-3 rounded-2xl bg-gradient-to-r from-slate-900 to-rose-950 p-4 text-white">
          <Icon className="h-8 w-8 shrink-0 text-amber-300" />
          <div>
            <h1 className="text-sm font-bold sm:text-base">{title}</h1>
            <p className="text-xs text-slate-300">{subtitle}</p>
          </div>
        </div>
        <Wizard
          data={current}
          onCreated={(newId) => {
            createdId.current = newId;
            setId(newId);
          }}
          onDone={() => router.push(manageHref(createdId.current ?? current.profile?.id ?? 0))}
        />
      </div>
    </div>
  );
}
