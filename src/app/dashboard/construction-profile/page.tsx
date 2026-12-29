"use client";

import React from "react";
import { HardHat } from "lucide-react";
import { ConstructionDashboard } from "@/components/construction/ConstructionDashboard";
import { ConstructionSkeleton } from "@/components/construction/ConstructionSkeleton";

export default function ConstructionProfilePage() {
  return (
    <div className="w-full">
      <div className="mx-auto w-full max-w-5xl px-4 pb-6 pt-3 sm:px-6 sm:py-6">
        <div className="mb-5">
          <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-rose-600 sm:text-xs">
            <HardHat className="h-3.5 w-3.5" /> Construction business
          </div>
          <h1 className="mt-0.5 text-xl font-black tracking-tight text-slate-950 sm:text-3xl dark:text-white">Your construction listing</h1>
        </div>
        <React.Suspense fallback={<ConstructionSkeleton />}>
          <ConstructionDashboard />
        </React.Suspense>
      </div>
    </div>
  );
}
