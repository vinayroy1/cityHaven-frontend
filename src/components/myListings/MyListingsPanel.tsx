"use client";

import { useState } from "react";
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

const PANEL_LIMIT = 5;

/** "Your business listings" with an Edit button on each. Nothing is shown to people who have none. */
export function MyListingsPanel({ className, showAll = false }: { className?: string; /** Start with the whole list open. */ showAll?: boolean }) {
  const signedIn = useSignedIn();
  const { listings } = useMyBusinessListings({ enabled: signedIn });
  const [all, setAll] = useState(showAll);
  if (!listings.length) return null;
  const shown = all ? listings : listings.slice(0, PANEL_LIMIT);
  return (
    <section id="my-business-listings" aria-labelledby="my-business-listings-title" className={cn("scroll-mt-20", className)}>
      <h2 id="my-business-listings-title" className="mb-2 text-base font-bold text-slate-900 dark:text-white">Your business listings</h2>
      <div className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {shown.map((l) => (
            <li key={l.key} className="flex items-center gap-2 px-3 py-2.5 sm:px-4">
              <Link href={l.manageHref} prefetch={false} className="flex min-w-0 flex-1 items-center gap-3">
                <ListingThumb listing={l} className="h-11 w-11" />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-slate-900 dark:text-white">{l.name}</span>
                  <span className="block text-xs text-slate-600 dark:text-slate-400">
                    {l.kindLabel} · <span className={l.isLive ? "font-semibold text-emerald-700 dark:text-emerald-400" : "font-semibold text-amber-700 dark:text-amber-400"}>{businessStatusLabel(l.status)}</span>
                  </span>
                </span>
              </Link>
              {l.viewHref && (
                <Link href={l.viewHref} prefetch={false} aria-label={`${l.isLive ? "View" : "Preview"} ${l.name}`} className="inline-flex h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100 sm:px-3 dark:text-slate-300 dark:hover:bg-slate-800">
                  <ExternalLink className="h-4 w-4" aria-hidden /> <span className="hidden sm:inline">{l.isLive ? "View" : "Preview"}</span>
                </Link>
              )}
              <Link href={l.editHref} prefetch={false} aria-label={`${l.isDraft ? "Finish" : "Edit"} ${l.name}`} className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-rose-50 px-3.5 text-sm font-bold text-rose-700 hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-300">
                <Pencil className="h-4 w-4" aria-hidden /> {l.isDraft ? "Finish" : "Edit"}
              </Link>
            </li>
          ))}
        </ul>
        {listings.length > PANEL_LIMIT && (
          <button type="button" onClick={() => setAll((v) => !v)} className="min-h-11 w-full border-t border-slate-100 text-sm font-bold text-rose-700 hover:bg-slate-50 dark:border-slate-800 dark:text-rose-300 dark:hover:bg-slate-800">
            {all ? "Show fewer" : `Show all ${listings.length}`}
          </button>
        )}
      </div>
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
