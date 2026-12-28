"use client";

import Link from "next/link";
import { ExternalLink, Pencil, Store } from "lucide-react";
import { cn } from "@/components/ui/utils";
import { useSignedIn } from "./useSignedIn";
import { businessStatusLabel, useMyBusinessListings, type MyBusinessListing } from "./useMyBusinessListings";

export function ListingThumb({ listing, className }: { listing: MyBusinessListing; className?: string }) {
  return (
    <span className={cn("flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-100 text-slate-500 dark:border-slate-700 dark:bg-slate-800", className)}>
      {listing.image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={listing.image} alt="" className="h-full w-full object-cover" loading="lazy" />
      ) : (
        <Store className="h-1/2 w-1/2" aria-hidden />
      )}
    </span>
  );
}

/** "Your business listings" with an Edit button on each. Nothing is shown to people who have none. */
export function MyListingsPanel({ className }: { className?: string }) {
  const signedIn = useSignedIn();
  const { listings } = useMyBusinessListings({ enabled: signedIn });
  if (!listings.length) return null;
  return (
    <section aria-labelledby="my-business-listings" className={cn("rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5 dark:border-slate-800 dark:bg-slate-900", className)}>
      <h2 id="my-business-listings" className="text-base font-bold text-slate-900 dark:text-white">Your business listings</h2>
      <ul className="mt-2 divide-y divide-slate-100 dark:divide-slate-800">
        {listings.map((l) => (
          <li key={l.key} className="flex flex-col gap-3 py-3 last:pb-0 sm:flex-row sm:items-center">
            <Link href={l.manageHref} prefetch={false} className="flex min-w-0 flex-1 items-center gap-3">
              <ListingThumb listing={l} />
              <span className="min-w-0">
                <span className="block break-words text-sm font-semibold text-slate-900 dark:text-white">{l.name}</span>
                <span className="block text-xs text-slate-500 dark:text-slate-400">
                  {l.kindLabel} · <span className={l.isLive ? "font-semibold text-emerald-700 dark:text-emerald-400" : "font-semibold text-amber-700 dark:text-amber-400"}>{businessStatusLabel(l.status)}</span>
                </span>
              </span>
            </Link>
            <span className="flex shrink-0 gap-2">
              {l.viewHref && (
                <Link href={l.viewHref} prefetch={false} className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 sm:flex-none dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800">
                  <ExternalLink className="h-4 w-4" aria-hidden /> {l.isLive ? "View" : "Preview"}
                </Link>
              )}
              <Link href={l.editHref} prefetch={false} aria-label={`${l.isDraft ? "Finish" : "Edit"} ${l.name}`} className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-5 text-sm font-bold text-white hover:bg-rose-700 sm:flex-none">
                <Pencil className="h-4 w-4" aria-hidden /> {l.isDraft ? "Finish listing" : "Edit"}
              </Link>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

const MENU_LIMIT = 4;

/** Compact rows for the site menus: name opens the manage page, Edit opens the form. */
export function MyListingsMenuRows({ listings, onNavigate }: { listings: MyBusinessListing[]; onNavigate?: () => void }) {
  return (
    <>
      {listings.slice(0, MENU_LIMIT).map((l) => (
        <div key={l.key} className="flex items-center gap-1 rounded-xl pr-1.5 hover:bg-slate-100 dark:hover:bg-slate-900">
          <Link href={l.manageHref} prefetch={false} rel="nofollow" onNavigate={onNavigate} className="flex min-w-0 flex-1 items-center gap-2 py-1.5 pl-2.5">
            <ListingThumb listing={l} className="h-7 w-7 rounded-lg" />
            <span className="min-w-0">
              <span className="block truncate text-xs font-semibold text-slate-800 dark:text-slate-100">{l.name}</span>
              <span className="block truncate text-[11px] text-slate-500 dark:text-slate-400">{l.kindLabel} · {businessStatusLabel(l.status)}</span>
            </span>
          </Link>
          <Link
            href={l.editHref}
            prefetch={false}
            rel="nofollow"
            onNavigate={onNavigate}
            aria-label={`${l.isDraft ? "Finish" : "Edit"} ${l.name}`}
            className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg bg-rose-50 px-2.5 text-xs font-bold text-rose-700 hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-300"
          >
            <Pencil className="h-3 w-3" aria-hidden /> {l.isDraft ? "Finish" : "Edit"}
          </Link>
        </div>
      ))}
      {listings.length > MENU_LIMIT && (
        <Link href="/dashboard" prefetch={false} onNavigate={onNavigate} className="block rounded-xl px-2.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-950/40">
          See all {listings.length} listings
        </Link>
      )}
    </>
  );
}
