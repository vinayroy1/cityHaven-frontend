"use client";

import React from "react";
import { useParams } from "next/navigation";
import { HeaderNav } from "@/app/homePage/components/HeaderNav";

const Block = ({ className = "" }: { className?: string }) => (
  <div className={`animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800 ${className}`} />
);

const CARD = "rounded-3xl border border-slate-200/90 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900";

type Variant = "room" | "seeker" | "buddy";

/** Listing slugs start with their mode ("have-room-", "need-room-", "buddy-up-"), so the
 *  skeleton can match the layout the page is about to render before the data arrives. */
function variantFromSlug(slug: string): Variant {
  if (slug.startsWith("need-room")) return "seeker";
  if (slug.startsWith("buddy-up")) return "buddy";
  return "room";
}

/** Room offered: photo gallery, then the title / specs / description card. */
function RoomMain() {
  return (
    <div className="space-y-6">
      <Block className="h-72 w-full rounded-3xl sm:h-96" />
      <div className={`${CARD} space-y-4 p-6`}>
        <div className="space-y-2">
          <div className="flex gap-2">
            <Block className="h-5 w-24 rounded-full" />
            <Block className="h-5 w-20 rounded-full" />
            <Block className="h-5 w-24 rounded-full" />
          </div>
          <Block className="h-7 w-3/4 rounded-xl" />
          <Block className="h-4 w-1/2 rounded-lg" />
        </div>
        <div className="grid grid-cols-2 gap-3 border-y border-slate-100 py-4 dark:border-slate-800 sm:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="space-y-1.5">
              <Block className="h-3 w-16 rounded-md" />
              <Block className="h-4 w-20 rounded-md" />
            </div>
          ))}
        </div>
        <div className="space-y-2 pt-1">
          <Block className="h-3 w-48 rounded-md" />
          <Block className="h-4 w-full rounded-lg" />
          <Block className="h-4 w-11/12 rounded-lg" />
          <Block className="h-4 w-2/3 rounded-lg" />
        </div>
      </div>
      <div className={`${CARD} space-y-3 p-6`}>
        <Block className="h-5 w-40 rounded-lg" />
        <div className="flex flex-wrap gap-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Block key={i} className="h-7 w-28 rounded-full" />
          ))}
        </div>
      </div>
    </div>
  );
}

/** Seeker / buddy-up: avatar hero in the mode's colour, then four stat cards. */
function PersonMain({ buddy }: { buddy: boolean }) {
  const border = buddy ? "border-amber-200/80 dark:border-amber-900/40" : "border-rose-200/80 dark:border-rose-900/40";
  return (
    <div className="space-y-6">
      <div className={`rounded-3xl border bg-white p-5 shadow-sm dark:bg-slate-900 sm:p-7 ${border}`}>
        <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-start">
          <Block className="h-28 w-28 shrink-0 rounded-3xl sm:h-36 sm:w-36" />
          <div className="flex w-full flex-1 flex-col items-center gap-3 sm:items-start">
            <Block className="h-6 w-56 rounded-full" />
            <Block className="h-8 w-40 rounded-xl" />
            <Block className="h-4 w-52 rounded-lg" />
            <Block className="h-4 w-60 rounded-lg" />
          </div>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="space-y-2 rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <Block className="h-3 w-16 rounded-md" />
            <Block className="h-5 w-24 rounded-md" />
          </div>
        ))}
      </div>
      <div className={`${CARD} space-y-3 p-5 sm:p-6`}>
        <Block className="h-5 w-36 rounded-lg" />
        <Block className="h-4 w-full rounded-lg" />
        <Block className="h-4 w-5/6 rounded-lg" />
      </div>
      <div className={`${CARD} space-y-4 p-5 sm:p-6`}>
        <Block className="h-5 w-48 rounded-lg" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Block key={i} className="h-16 rounded-2xl" />
          ))}
        </div>
      </div>
    </div>
  );
}

export function FlatmateDetailSkeleton() {
  const params = useParams<{ segments?: string[] }>();
  const slug = String(params?.segments?.[params.segments.length - 1] ?? "");
  const variant = variantFromSlug(slug);

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <HeaderNav />

      <main className="flex-1 px-4 pb-28 pt-5 sm:px-6 lg:px-8 lg:pb-8">
        <div className="mx-auto max-w-6xl space-y-6" aria-busy="true" aria-label="Loading flatmate details">
          {/* Back + breadcrumbs | WhatsApp share + Share */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Block className="h-8 w-40 rounded-full" />
              <Block className="hidden h-4 w-56 rounded-md sm:block" />
            </div>
            <div className="flex items-center gap-2">
              <Block className="h-8 w-40 rounded-xl" />
              <Block className="h-8 w-20 rounded-xl" />
            </div>
          </div>

          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
            <div className="space-y-6 lg:col-span-2">
              {variant === "room" ? <RoomMain /> : <PersonMain buddy={variant === "buddy"} />}
            </div>

            {/* Rent card: price, View Contact, trust points, posted by */}
            <div className="space-y-6">
              <div className="space-y-5 rounded-3xl border border-slate-200/90 bg-white p-6 shadow-md dark:border-slate-800 dark:bg-slate-900 lg:sticky lg:top-24">
                <div className="space-y-2">
                  <Block className="h-3 w-24 rounded-md" />
                  <Block className="h-9 w-40 rounded-xl" />
                </div>
                <Block className="h-12 w-full rounded-xl" />
                <div className="space-y-2.5 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <Block className="h-3.5 w-11/12 rounded-md" />
                  <Block className="h-3.5 w-5/6 rounded-md" />
                  <Block className="h-3.5 w-3/4 rounded-md" />
                </div>
                {variant === "room" && (
                  <div className="space-y-3 border-t border-slate-100 pt-4 dark:border-slate-800">
                    <Block className="h-3 w-20 rounded-md" />
                    <div className="flex items-center gap-3">
                      <Block className="h-11 w-11 shrink-0 rounded-2xl" />
                      <div className="flex-1 space-y-1.5">
                        <Block className="h-4 w-28 rounded-md" />
                        <Block className="h-3 w-20 rounded-md" />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Mobile floating bar: price + View Contact */}
      <div className="fixed inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px)+var(--signup-bar,0px))] z-30 flex items-center gap-3 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-2xl dark:border-slate-800 dark:bg-slate-900/95 lg:hidden">
        <div className="flex-1 space-y-1.5">
          <Block className="h-4 w-24 rounded-md" />
          <Block className="h-3 w-16 rounded-md" />
        </div>
        <Block className="h-11 w-32 rounded-xl" />
      </div>
    </div>
  );
}
