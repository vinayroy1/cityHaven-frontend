import { flatDetailPath, listingPath } from "@/lib/seo/countryPath";
import type { FlatmateListingMode } from "@/types/flatmate.types";

/** /flatmates[/cc]/<slug>: non-India listings carry their country code (see lib/seo/countryPath). */
export const flatmatePath = (l: { slug: string; countryCode?: string | null }) => flatDetailPath("/flatmates", l.slug, l.countryCode);

/** URL segment of a single-type search: /flatmate/rooms/pune, /flatmate/room-seekers/pune. */
export const FLATMATE_MODE_SEGMENT: Record<FlatmateListingMode, string> = {
  HAVE_ROOM: "rooms",
  NEED_ROOM: "room-seekers",
};

export const flatmateModeFromSegment = (segment?: string): FlatmateListingMode | null =>
  (Object.entries(FLATMATE_MODE_SEGMENT).find(([, s]) => s === segment?.toLowerCase())?.[0] as FlatmateListingMode) ?? null;

/** Search pages: /flatmate[/rooms|/room-seekers][/cc]/city[/locality]. */
export const flatmateSearchPath = (
  city?: string | null,
  locality?: string | null,
  countryCode?: string | null,
  mode?: FlatmateListingMode | null,
) => listingPath(mode ? `/flatmate/${FLATMATE_MODE_SEGMENT[mode]}` : "/flatmate", city, locality, countryCode);
