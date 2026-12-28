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
      {!current && <p className="-mt-2 mb-3 text-sm text-slate-600 dark:text-slate-300">Tap one to open the rest of the form.</p>}
      <div role="radiogroup" aria-label="Who is listing?" className="grid gap-2.5 sm:grid-cols-2 sm:gap-3">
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
                "flex min-h-16 min-w-0 cursor-pointer items-center gap-3 rounded-2xl border-2 bg-white p-3 text-left transition active:scale-[0.98] dark:bg-slate-900",
                active
                  ? "border-emerald-600 bg-emerald-50/50 shadow-lg ring-4 ring-emerald-600/10 dark:bg-emerald-950/20"
                  : "border-slate-300 shadow-sm hover:border-emerald-600 hover:shadow-md dark:border-slate-700",
              )}
            >
              <span
                className={cn(
                  "flex size-9 shrink-0 items-center justify-center rounded-xl sm:size-10",
                  active ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200",
                )}
              >
                <Icon className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-base font-semibold leading-tight text-slate-900 dark:text-white">{o.label}</span>
                <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">{o.description}</span>
              </span>
              <span
                aria-hidden
                className={cn(
                  "flex size-6 shrink-0 items-center justify-center rounded-full border-2",
                  active ? "border-emerald-600 bg-emerald-600 text-white" : "border-slate-400 dark:border-slate-500",
                )}
              >
                {active && <Check className="size-4" />}
              </span>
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
