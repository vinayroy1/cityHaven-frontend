import React from "react";
import { HeaderNav } from "@/app/homePage/components/HeaderNav";
import { SkeletonContent, type SkeletonVariant } from "./SkeletonContent";

/** Instant route-level placeholder shown by loading.tsx while the page streams in. */
export function PageLoadingSkeleton({ variant = "grid" }: { variant?: SkeletonVariant }) {
  return (
    <main
      aria-busy="true"
      className="min-h-screen bg-white text-zinc-900 transition-colors duration-150 dark:bg-slate-950 dark:text-slate-100"
    >
      <HeaderNav />
      <SkeletonContent variant={variant} />
      <span className="sr-only">Loading…</span>
    </main>
  );
}
