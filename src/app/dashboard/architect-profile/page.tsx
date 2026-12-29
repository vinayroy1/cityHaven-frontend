"use client";

import React from "react";
import { PencilRuler } from "lucide-react";
import { ArchitectDashboard } from "@/components/architect/ArchitectDashboard";
import { ArchitectSkeleton } from "@/components/architect/ArchitectSkeleton";

export default function ArchitectProfilePage() {
  return (
    <div className="w-full">
      <div className="mx-auto w-full max-w-5xl px-4 pb-6 pt-3 sm:px-6 sm:py-6">
        <div className="mb-5">
          <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-rose-600 sm:text-xs">
            <PencilRuler className="h-3.5 w-3.5" /> Architect & naksha
          </div>
          <h1 className="mt-0.5 text-xl font-black tracking-tight text-slate-950 sm:text-3xl dark:text-white">Your design listing</h1>
        </div>
        <React.Suspense fallback={<ArchitectSkeleton />}>
          <ArchitectDashboard />
        </React.Suspense>
      </div>
    </div>
  );
}
