"use client";

import React from "react";
import { Flame } from "lucide-react";
import { ConstructionSkeleton } from "@/components/construction/ConstructionSkeleton";
import { PanditDashboard } from "@/components/pandit/PanditDashboard";

export default function PanditProfilePage() {
  return (
    <div className="w-full">
      <div className="mx-auto w-full max-w-5xl px-4 pb-6 pt-3 sm:px-6 sm:py-6">
        <div className="mb-5">
          <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-rose-600 sm:text-xs">
            <Flame className="h-3.5 w-3.5" /> Pandit & Vastu services
          </div>
          <h1 className="mt-0.5 text-xl font-black tracking-tight text-slate-950 sm:text-3xl dark:text-white">Your puja & vastu listing</h1>
        </div>
        <React.Suspense fallback={<ConstructionSkeleton />}>
          <PanditDashboard />
        </React.Suspense>
      </div>
    </div>
  );
}
