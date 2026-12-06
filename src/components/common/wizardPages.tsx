// Groups a wizard's sections into fewer pages (e.g. About you + Location on one page), so
// providers go live in 4 steps instead of 6. Section ids stay the same: validation, saving and
// readiness items ("step": "location") keep working per section; a page just shows several.

import React from "react";

export type WizardSection<Id extends string> = { id: Id; label: string; title: string; sub: string };
export type WizardPage<Id extends string> = WizardSection<Id> & { parts: Id[] };

/** The standard 4 pages for provider listings. */
export const PROVIDER_PAGE_GROUPS = [
  ["basics", "location"],
  ["services", "pricing"],
  ["photos"],
  ["contact"],
] as const;

export function groupWizardSections<Id extends string>(
  sections: WizardSection<Id>[],
  groups: readonly (readonly string[])[],
  labels: Partial<Record<string, string>> = {},
): WizardPage<Id>[] {
  const byId = new Map(sections.map((s) => [s.id as string, s]));
  const pages: WizardPage<Id>[] = [];
  const used = new Set<string>();
  for (const group of groups) {
    const parts = group.filter((id) => byId.has(id)) as Id[];
    if (!parts.length) continue;
    parts.forEach((p) => used.add(p));
    const first = byId.get(parts[0])!;
    pages.push({ ...first, label: labels[first.id] ?? parts.map((p) => byId.get(p)!.label).join(" & "), parts });
  }
  // Any section not named in a group keeps its own page.
  for (const s of sections) if (!used.has(s.id)) pages.push({ ...s, parts: [s.id] });
  return pages;
}

/** Heading for the 2nd+ section on a combined page (the page heading covers the first). */
export function WizardPartHeading<Id extends string>({ page, part, sections }: { page: WizardPage<Id>; part: Id; sections: WizardSection<Id>[] }) {
  if (page.parts[0] === part || !page.parts.includes(part)) return null;
  const s = sections.find((x) => x.id === part);
  if (!s) return null;
  return (
    <div className="border-t border-slate-100 pt-5 dark:border-slate-800">
      <h3 className="text-lg font-bold tracking-tight text-slate-950 dark:text-white">{s.title}</h3>
      <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">{s.sub}</p>
    </div>
  );
}
