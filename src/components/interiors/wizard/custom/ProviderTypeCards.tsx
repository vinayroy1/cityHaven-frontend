"use client";

import React, { useState } from "react";
import { Building2, Check, User } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import type { CustomStepProps } from "@/lib/listingEngine/types";
import type { InteriorProviderType, InteriorWizardValues } from "@/types/interior.types";
import { PROVIDER_TYPE_OPTIONS } from "@/features/interiors/wizard/options";
import { setPath, usePathValue } from "./ui";

const ICONS = { INDIVIDUAL: User, COMPANY: Building2 } as const;
/** Has the provider entered anything that the other type would hide? */
function hasTypeSpecificData(v: InteriorWizardValues) {
  return Boolean(
    v.identity.fullName ||
      v.identity.businessName ||
      v.location.branches.length ||
      v.team.members.length ||
      v.team.gstin,
  );
}

export function ProviderTypeCards({ form, values, mode }: CustomStepProps<InteriorWizardValues>) {
  const current = usePathValue<InteriorProviderType | "">(form, "identity.providerType");
  const [pending, setPending] = useState<InteriorProviderType | null>(null);

  const choose = (next: InteriorProviderType) => {
    if (next === current) return;
    if (current && hasTypeSpecificData(values)) return setPending(next);
    setPath(form, "identity.providerType", next);
  };

  return (
    <>
      <div role="radiogroup" aria-label="Who is listing?" className="grid grid-cols-2 gap-2 sm:gap-3">
        {PROVIDER_TYPE_OPTIONS.map((o) => {
          const value = o.value as InteriorProviderType;
          const Icon = ICONS[value];
          const active = current === value;
          return (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => choose(value)}
              className={cn(
                "relative flex min-w-0 items-center gap-2.5 rounded-2xl border-2 bg-white p-2.5 text-left sm:gap-3 sm:p-3 sm:pr-10 transition dark:bg-slate-900",
                active
                  ? "border-slate-900 shadow-lg ring-4 ring-slate-900/5 dark:border-white"
                  : "border-slate-200 hover:border-slate-400 hover:shadow-md dark:border-slate-800",
              )}
            >
              <span
                className={cn(
                  "flex size-9 shrink-0 items-center justify-center rounded-xl sm:size-10",
                  active ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900" : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200",
                )}
              >
                <Icon className="size-5" />
              </span>
              <span className="min-w-0 text-sm font-semibold leading-tight sm:text-base text-slate-900 dark:text-white">{o.label}</span>
              {active && (
                <span className="absolute right-3 top-1/2 hidden size-6 -translate-y-1/2 sm:flex items-center justify-center rounded-full bg-slate-900 text-white dark:bg-white dark:text-slate-900">
                  <Check className="size-4" />
                </span>
              )}
            </button>
          );
        })}
      </div>
      {mode === "manage" && current && (
        <p className="mt-2 text-xs text-slate-500">Switching type changes which sections appear and may need re-review.</p>
      )}

      <AlertDialog open={pending !== null} onOpenChange={(o) => !o && setPending(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Switch to {pending === "COMPANY" ? "Company / Firm" : "Individual designer"}?</AlertDialogTitle>
            <AlertDialogDescription>
              {pending === "INDIVIDUAL"
                ? "Branches, team members and company details will be hidden from your listing. Your data is kept if you switch back."
                : "Your individual details stay saved, but the listing will show your business name, branches and team instead."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep current</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (pending) setPath(form, "identity.providerType", pending);
                setPending(null);
              }}
            >
              Switch
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

export default ProviderTypeCards;
