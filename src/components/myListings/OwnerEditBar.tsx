"use client";

import Link from "next/link";
import { Pencil } from "lucide-react";
import { useSignedIn } from "./useSignedIn";
import { useMyBusinessListings, type BusinessKind } from "./useMyBusinessListings";

/** On a public business page: the owner, and nobody else, gets an Edit button. */
export function OwnerEditBar({ kind, slug }: { kind: BusinessKind; slug: string }) {
  const signedIn = useSignedIn();
  const { listings } = useMyBusinessListings({ enabled: signedIn, only: kind });
  const mine = listings.find((l) => l.slug === slug);
  if (!mine) return null;
  return (
    <div className="border-b border-emerald-200 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/40">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2 sm:px-6">
        <p className="min-w-0 text-sm font-medium text-emerald-900 dark:text-emerald-100">This is your listing</p>
        <Link href={mine.editHref} prefetch={false} className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-emerald-700 px-4 text-sm font-bold text-white hover:bg-emerald-800">
          <Pencil className="h-4 w-4" aria-hidden /> Edit listing
        </Link>
      </div>
    </div>
  );
}
