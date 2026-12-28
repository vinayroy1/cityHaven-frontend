"use client";

import { useMemo } from "react";
import { useGetMyInteriorListingsQuery } from "@/features/interiors/api";
import { useMyConstructionListQuery } from "@/features/construction/api";
import { useMyArchitectListQuery } from "@/features/architect/api";
import { useMyPanditListQuery } from "@/features/pandit/api";
import { interiorProfilePath } from "@/lib/interiors/profileUrl";
import { cityDetailPath } from "@/lib/seo/countryPath";

// This runs in the site menu, on every page: addresses are written out here rather than imported from the listing
// forms, which would bring their whole configuration along.

export type BusinessKind = "interior" | "construction" | "architect" | "pandit";

export type MyBusinessListing = {
  key: string;
  kind: BusinessKind;
  kindLabel: string;
  slug: string | null;
  name: string;
  status: string;
  image: string | null;
  /** Not finished yet: the button continues the setup instead of editing. */
  isDraft: boolean;
  isLive: boolean;
  editHref: string;
  manageHref: string;
  viewHref: string | null;
};

const STATUS_LABEL: Record<string, string> = {
  DRAFT: "Draft",
  SUBMITTED: "In review",
  IN_REVIEW: "In review",
  CHANGES_REQUESTED: "Changes needed",
  PUBLISHED: "Live",
  PAUSED: "Paused",
  TEMP_UNAVAILABLE: "Unavailable",
  REJECTED: "Not approved",
  ARCHIVED: "Archived",
};
export const businessStatusLabel = (status: string) => STATUS_LABEL[status] ?? status;

type Row = { id: number; slug: string; status: string; city: string; countryCode?: string | null };

/** Construction, architect and pandit dashboards share one address pattern. */
function row(kind: BusinessKind, kindLabel: string, p: Row, name: string, image: string | null, viewHref: string | null): MyBusinessListing {
  const base = `/dashboard/${kind}-profile?id=${p.id}`;
  const isDraft = p.status === "DRAFT";
  return {
    key: `${kind}-${p.id}`,
    kind,
    kindLabel,
    slug: p.slug,
    name: name || "Untitled listing",
    status: p.status,
    image,
    isDraft,
    isLive: p.status === "PUBLISHED",
    editHref: `${base}&tab=edit`,
    manageHref: base,
    viewHref: isDraft ? null : viewHref,
  };
}

/**
 * The signed-in person's business listings of every type, with where to edit each one.
 * `enabled` false makes no requests; `only` limits it to one type (public profile pages).
 */
export function useMyBusinessListings({ enabled, only }: { enabled: boolean; only?: BusinessKind }) {
  const skip = (kind: BusinessKind) => ({ skip: !enabled || (only !== undefined && only !== kind) });
  const interior = useGetMyInteriorListingsQuery(undefined, skip("interior"));
  const construction = useMyConstructionListQuery(undefined, skip("construction"));
  const architect = useMyArchitectListQuery(undefined, skip("architect"));
  const pandit = useMyPanditListQuery(undefined, skip("pandit"));

  const listings = useMemo<MyBusinessListing[]>(() => {
    if (!enabled) return [];
    const all = [
      ...(interior.currentData ?? []).map((p): MyBusinessListing => {
        const status = p.status || (p.isPublished ? "PUBLISHED" : "DRAFT");
        const isDraft = status === "DRAFT";
        return {
          key: `interior-${p.id}`,
          kind: "interior",
          kindLabel: "Interiors",
          slug: p.slug || null,
          name: p.businessName || p.displayName || "Untitled listing",
          status,
          image: p.logo || null,
          isDraft,
          isLive: status === "PUBLISHED",
          editHref: isDraft ? `/dashboard/interior-profile/setup?profileId=${p.id}` : `/dashboard/interior-profile/manage/identity?profileId=${p.id}`,
          manageHref: isDraft ? `/dashboard/interior-profile/setup?profileId=${p.id}` : `/dashboard/interior-profile/manage?profileId=${p.id}`,
          viewHref: isDraft || !p.slug ? null : interiorProfilePath(p),
        };
      }),
      ...(construction.currentData ?? []).map((p) => row("construction", "Construction", p, p.businessName, p.logo, p.city ? cityDetailPath("/construction-companies", p.city, p.slug, p.countryCode) : null)),
      ...(architect.currentData ?? []).map((p) => row("architect", "Architect", p, p.businessName, p.logo, p.city ? cityDetailPath("/architects", p.city, p.slug, p.countryCode) : null)),
      ...(pandit.currentData ?? []).map((p) => row("pandit", "Pandit & Vastu", p, p.displayName, p.photo, p.city ? cityDetailPath("/pandit-vastu", p.city, p.slug, p.countryCode) : null)),
    ].filter((l) => l.status !== "ARCHIVED");
    return all.sort((a, b) => Number(b.isLive) - Number(a.isLive));
  }, [enabled, interior.currentData, construction.currentData, architect.currentData, pandit.currentData]);

  return { listings };
}
