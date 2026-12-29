"use client";

import Link from "next/link";
import { InteriorListingStatus } from "@/types/interior.types";
import { isAssistedActive } from "@/lib/auth/assistedSession";

/** Shown after posting. Listings go live straight away; the exceptions are missing credits and requested changes. */
export function SubmissionStatus({ status, reviewNotes }: { status?: InteriorListingStatus | null; reviewNotes?: string | null }) {
  // Everything is fine but the first month couldn't be charged.
  if (status === InteriorListingStatus.PAUSED) {
    return (
      <div className="mx-auto max-w-xl space-y-4 rounded-3xl border border-emerald-200 bg-emerald-50/60 p-6 text-center sm:p-8 dark:border-emerald-900 dark:bg-emerald-950/30">
        <h2 className="text-2xl font-semibold tracking-tight">One step to go live</h2>
        <p className="text-sm text-slate-600 dark:text-slate-300">Add credits for the monthly listing fee, then press Publish in your dashboard.</p>
        <div className="flex flex-wrap justify-center gap-2">
          <Link href="/pricing" className="inline-flex h-11 items-center rounded-xl bg-slate-900 px-5 text-sm font-semibold text-white dark:bg-white dark:text-slate-900">View plans</Link>
          <Link href="/dashboard/interior-profile/manage" className="inline-flex h-11 items-center rounded-xl border border-slate-300 px-5 text-sm font-semibold dark:border-slate-700">Go to my dashboard</Link>
        </div>
      </div>
    );
  }
  const live = status === InteriorListingStatus.PUBLISHED;
  const changes = status === InteriorListingStatus.CHANGES_REQUESTED || status === InteriorListingStatus.REJECTED;
  return (
    <div className="mx-auto max-w-xl space-y-6 rounded-3xl border border-slate-200 bg-white p-6 text-center shadow-sm sm:p-8 dark:border-slate-800 dark:bg-slate-900">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight">{live ? "You're live!" : changes ? "A few changes needed" : "Your listing is submitted"}</h2>
        <p className="mt-1 text-sm text-slate-500">
          {live ? "Homeowners can find and contact you." : changes ? reviewNotes || "Open your dashboard to see what to change." : "Open your dashboard to see it or change it."}
        </p>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <Link href="/dashboard/interior-profile/manage" className="inline-flex h-11 items-center rounded-xl bg-slate-900 px-5 text-sm font-semibold text-white dark:bg-white dark:text-slate-900">
          Go to my dashboard
        </Link>
        {/* Projects are added by the owner from their own dashboard, never by staff in an assisted session. */}
        {!isAssistedActive() && (
        <Link href="/dashboard/interior-profile/manage/portfolio" className="inline-flex h-11 items-center rounded-xl border border-slate-300 px-5 text-sm font-semibold dark:border-slate-700">
          Add recent projects
        </Link>
        )}
      </div>
    </div>
  );
}
