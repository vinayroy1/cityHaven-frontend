"use client";
/** Shown after an owner publishes a new listing: view it, share it on WhatsApp, boost it. */
import Link from "next/link";
import { CheckCircle2, Clock, Eye, LayoutDashboard, PencilLine, Share2 } from "lucide-react";
import { CreditBoostButton } from "@/components/billing/CreditBoostButton";
import { cn } from "@/components/ui/utils";
import { panel } from "./theme";

export type PublishedListing = {
  id: number;
  slug?: string | null;
  status?: string | null;
  title?: string | null;
  price?: string | number | null;
  location?: string | null;
  propertyType?: string | null;
  imageUrl?: string | null;
};

export function PublishSuccess({
  listing,
  onPostAnother,
  completeness,
}: {
  listing: PublishedListing;
  onPostAnother: () => void;
  /** Listing score 0-100: below 80 we nudge to fill the optional details skipped while posting. */
  completeness?: number;
}) {
  const live = listing.status === "ACTIVE";
  const path = `/properties/${listing.slug || listing.id}`;
  const url = typeof window !== "undefined" ? `${window.location.origin}${path}` : `https://awasio.com${path}`;
  const shareText = `🏠 *${listing.title || "Check out this property"}* on Awasio, with verified contact and upfront pricing:\n🔗 ${url}`;

  return (
    <div className={cn(panel, "mx-auto max-w-xl p-6 text-center sm:p-8")} data-testid="publish-success">
      <div
        className={cn(
          "mx-auto flex h-14 w-14 items-center justify-center rounded-full",
          live ? "bg-emerald-100 text-emerald-600" : "bg-amber-100 text-amber-600",
        )}
      >
        {live ? <CheckCircle2 className="h-8 w-8" /> : <Clock className="h-8 w-8" />}
      </div>
      <h2 className="mt-4 text-xl font-bold text-slate-900 dark:text-white">
        {live ? "Your listing is live! 🎉" : "Listing submitted for review"}
      </h2>
      <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
        {live
          ? "Tenants and buyers can now find it. Share it to get your first enquiries faster."
          : "Our team will check it shortly. It goes live as soon as it's approved – we'll notify you."}
      </p>

      {completeness != null && completeness < 80 && (
        <Link
          href={`/post-property-free?id=${listing.id}`}
          className="mt-5 block rounded-xl border border-rose-100 bg-rose-50/60 p-3.5 text-left transition hover:border-rose-200 dark:border-rose-900/50 dark:bg-rose-950/20"
        >
          <span className="flex items-center justify-between gap-3">
            <span className="text-sm font-semibold text-slate-900 dark:text-white">Your listing is {completeness}% complete</span>
            <span className="inline-flex items-center gap-1 text-xs font-bold text-rose-600 dark:text-rose-400">
              <PencilLine className="h-3.5 w-3.5" /> Complete now
            </span>
          </span>
          <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-rose-100 dark:bg-rose-950/50">
            <span className="block h-full rounded-full bg-rose-500" style={{ width: `${completeness}%` }} />
          </span>
          <span className="mt-1.5 block text-xs text-slate-500 dark:text-slate-400">
            Add floor, amenities and more photos. Complete listings get more enquiries.
          </span>
        </Link>
      )}

      <div className="mt-6 grid gap-2.5">
        {live && (
          <a
            href={`https://api.whatsapp.com/send?text=${encodeURIComponent(shareText)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700 active:scale-[0.98]"
          >
            <Share2 className="h-4 w-4" /> Share on WhatsApp
          </a>
        )}
        {live && (
          <Link
            href={path}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-800"
          >
            <Eye className="h-4 w-4" /> View my listing
          </Link>
        )}
        {live && (
          <div className="flex flex-col items-center gap-1 rounded-xl bg-amber-50 p-3 text-xs text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
            <span>Want 5× more views? Boost it to the top of local search.</span>
            <CreditBoostButton targetType="PROPERTY" targetId={listing.id} />
          </div>
        )}
        <Link
          href="/dashboard/properties"
          className="inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
        >
          <LayoutDashboard className="h-4 w-4" /> Go to my listings
        </Link>
        <button type="button" onClick={onPostAnother} className="text-xs font-semibold text-rose-600 hover:underline">
          Post another property
        </button>
      </div>
    </div>
  );
}
