"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, CalendarDays, Loader2, MapPin, MessageCircle, RefreshCw } from "lucide-react";
import { cn } from "@/components/ui/utils";
import { useEnquiriesInfinite, useVisitsInfinite } from "@/features/propertyListing/useQueries";
import { DISPLAY_LOCALE } from "@/lib/locale";
import { PageHeader } from "../components/PageHeader";

type Row = { id: number; propertyId?: number; status?: string; updatedAt?: string; scheduledAt?: string; property?: { title?: string; cityName?: string } };

const day = (s: string) => new Date(s).toLocaleDateString(DISPLAY_LOCALE, { day: "numeric", month: "short", year: "numeric" });
const dayTime = (s: string) => new Date(s).toLocaleString(DISPLAY_LOCALE, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const plain = (s: string) => s.charAt(0) + s.slice(1).toLowerCase().replace(/_/g, " ");

/** The homes this person contacted and the visits they booked. Saved homes have their own page. */
export default function EnquiriesPage() {
  const [tab, setTab] = useState<"enquiries" | "visits">("enquiries");
  const enquiries = useEnquiriesInfinite();
  const visits = useVisitsInfinite();
  const query = tab === "enquiries" ? enquiries : visits;
  const items = (query.items ?? []) as Row[];
  const Icon = tab === "enquiries" ? MessageCircle : CalendarDays;

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-4 px-4 py-4 sm:px-6 sm:py-6">
      <PageHeader
        title="My enquiries"
        subtitle="Homes you contacted and visits you booked."
        actions={
          <button
            type="button"
            onClick={() => void query.refetch()}
            aria-label="Refresh"
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <RefreshCw className={cn("h-4 w-4", query.isFetching && "animate-spin")} />
          </button>
        }
      />
      <div className="flex gap-2" role="group" aria-label="Show">
        {([["enquiries", "Enquiries"], ["visits", "Visits"]] as const).map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={tab === id}
            onClick={() => setTab(id)}
            className={cn(
              "min-h-11 rounded-full px-5 text-sm font-semibold transition",
              tab === id ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900" : "border border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300",
            )}
          >
            {label}
          </button>
        ))}
      </div>
      <section className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {query.isFetching && !items.length ? (
          <p className="flex items-center justify-center gap-2 p-10 text-sm text-slate-600 dark:text-slate-400"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</p>
        ) : !items.length ? (
          <div className="p-10 text-center">
            <p className="text-sm text-slate-600 dark:text-slate-400">{tab === "enquiries" ? "You haven't contacted any owner yet." : "You haven't booked a visit yet."}</p>
            <Link href="/buy" className="mt-4 inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-rose-600 px-5 text-sm font-bold text-white hover:bg-rose-700">Browse homes</Link>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {items.map((item) => (
              <li key={item.id}>
                <Link href={`/properties/${item.propertyId ?? item.id}`} className="flex min-h-16 items-center gap-3 p-4 hover:bg-slate-50 dark:hover:bg-slate-800/60">
                  <Icon aria-hidden className="h-5 w-5 shrink-0 text-rose-600" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-slate-900 dark:text-white">{item.property?.title || (tab === "enquiries" ? "Property enquiry" : "Property visit")}</span>
                    <span className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-slate-600 dark:text-slate-400">
                      {item.property?.cityName && <span className="inline-flex items-center gap-1"><MapPin aria-hidden className="h-3.5 w-3.5" />{item.property.cityName}</span>}
                      {item.status && <span>{plain(item.status)}</span>}
                      {tab === "visits" && item.scheduledAt ? <span>Visit on {dayTime(item.scheduledAt)}</span> : item.updatedAt ? <span>{day(item.updatedAt)}</span> : null}
                    </span>
                  </span>
                  <ArrowRight aria-hidden className="h-4 w-4 shrink-0 text-slate-400" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
