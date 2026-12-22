"use client";

import React, { useState } from "react";
import { APP_CONFIG } from "@/constants/app-config";
import { User, Building2, ShieldAlert, CheckCircle2, Crown, ShieldCheck } from "lucide-react";
import { useMyOrganizationsQuery, type Organization, type OrganizationRole } from "@/features/organizations/api";
import { cn } from "@/components/ui/utils";

const roleTone: Record<OrganizationRole | "MEMBER", { bg: string; text: string; border: string }> = {
  OWNER: { bg: "bg-amber-50 dark:bg-amber-950/60", text: "text-amber-700 dark:text-amber-300", border: "border-amber-200 dark:border-amber-800" },
  ADMIN: { bg: "bg-rose-50 dark:bg-rose-950/60", text: "text-rose-700 dark:text-rose-300", border: "border-rose-200 dark:border-rose-800" },
  MANAGER: { bg: "bg-sky-50 dark:bg-sky-950/60", text: "text-sky-700 dark:text-sky-300", border: "border-sky-200 dark:border-sky-800" },
  AGENT: { bg: "bg-emerald-50 dark:bg-emerald-950/60", text: "text-emerald-700 dark:text-emerald-300", border: "border-emerald-200 dark:border-emerald-800" },
  VIEWER: { bg: "bg-slate-100 dark:bg-slate-800", text: "text-slate-600 dark:text-slate-400", border: "border-slate-200 dark:border-slate-700" },
  MEMBER: { bg: "bg-slate-100 dark:bg-slate-800", text: "text-slate-600 dark:text-slate-400", border: "border-slate-200 dark:border-slate-700" },
};

interface WorkspacePickerProps {
  selectedOrgId?: string;
  onSelectPersonal: () => void;
  onSelectOrg: (org: Organization) => void;
}

export function WorkspacePicker({ selectedOrgId, onSelectPersonal, onSelectOrg }: WorkspacePickerProps) {
  // Client-only component (dynamic, ssr: false), so localStorage is available on first render.
  const [hasToken] = useState(() => typeof window !== "undefined" && Boolean(localStorage.getItem(APP_CONFIG.AUTH.TOKEN_KEY)));
  const { data: organizations = [], isLoading } = useMyOrganizationsQuery(undefined, { skip: !hasToken });

  const isPersonal = !selectedOrgId;
  const activeOrg = organizations.find((o) => String(o.id) === String(selectedOrgId));
  const isViewer = activeOrg?.role?.name === "VIEWER";

  // Only "My Account" to choose from (guests, users without an organization): nothing to pick,
  // so don't show the card. The listing is managed personally, which is the default.
  if (!isLoading && organizations.length === 0) return null;

  const chip = (active: boolean) =>
    cn(
      "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition",
      active
        ? "border-rose-500 bg-rose-50 text-rose-700 dark:border-rose-400 dark:bg-rose-950/50 dark:text-rose-300"
        : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-300",
    );

  return (
    <div className="rounded-2xl border border-slate-200 bg-white/90 px-3 py-2.5 shadow-sm dark:border-slate-800 dark:bg-slate-900/90 sm:px-4">
      <div className="flex items-center gap-2">
        <span className="shrink-0 text-xs font-bold text-slate-900 dark:text-white">Post as</span>
        <div role="radiogroup" aria-label="Where should this listing be managed?" className="flex min-w-0 flex-1 gap-1.5 overflow-x-auto [scrollbar-width:none]">
          <button type="button" role="radio" aria-checked={isPersonal} onClick={onSelectPersonal} className={chip(isPersonal)}>
            {isPersonal ? <CheckCircle2 className="h-3.5 w-3.5" /> : <User className="h-3.5 w-3.5" />}
            My Account
          </button>
          {isLoading ? (
            <span className="shrink-0 px-2 py-1.5 text-xs text-slate-400">Loading…</span>
          ) : (
            organizations.map((org) => {
              const isSelected = String(selectedOrgId) === String(org.id);
              const roleName = org.role?.name || "MEMBER";
              const tone = roleTone[roleName] || roleTone.MEMBER;
              return (
                <button
                  key={org.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => onSelectOrg(org)}
                  title={`Publish and manage with ${org.name}`}
                  className={chip(isSelected)}
                >
                  {isSelected ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Building2 className="h-3.5 w-3.5" />}
                  <span className="max-w-[140px] truncate">{org.name}</span>
                  <span className={cn("inline-flex items-center gap-0.5 rounded-full border px-1.5 text-[9px] font-bold uppercase", tone.bg, tone.text, tone.border)}>
                    {roleName === "OWNER" && <Crown className="h-2.5 w-2.5" />}
                    {["ADMIN", "MANAGER", "AGENT"].includes(roleName) && <ShieldCheck className="h-2.5 w-2.5" />}
                    {roleName}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>

      {isViewer && (
        <div className="mt-2 flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-2.5 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-200">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <span>
            You are a <strong>Viewer</strong> in <strong>{activeOrg?.name}</strong> and can&apos;t publish listings. Switch to My Account or ask an Admin/Owner to upgrade your role.
          </span>
        </div>
      )}
    </div>
  );
}
