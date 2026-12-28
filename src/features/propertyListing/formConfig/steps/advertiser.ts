import type { SectionConfig } from "../types";
import { preset } from "../conditions";

/** Same rule as the backend (helpers/advertiserProof.ts): at least one digit, so "NA" or "applied" is not accepted. */
export const LICENCE_PATTERN = /^\s*(?=.*\d)[A-Za-z0-9][A-Za-z0-9 /.-]{2,39}\s*$/;

/**
 * Who is advertising: only in countries whose registry entry has legal.advertiserProof (the UAE, all emirates).
 * Agents give their licence number; everyone else confirms they may advertise; the ad permit is optional.
 */
export const advertiserSection: SectionConfig = {
  id: "advertiser",
  title: "Permission to advertise",
  visibleWhen: preset("asksAdvertiserProof"),
  fields: [
    {
      id: "advertiser.licenceNumber",
      label: "Real estate licence number",
      type: "text",
      required: true,
      visibleWhen: preset("postedAsAgent"),
      placeholder: "e.g. 12345",
      helpText: "Your broker or agency licence. Shown on your ad.",
      pattern: { value: LICENCE_PATTERN, message: "Enter the full licence number" },
    },
    {
      id: "advertiser.confirmed",
      label: "I own this property or have the legal right to advertise it",
      type: "checkbox",
      required: true,
      fullRow: true,
      visibleWhen: { not: preset("postedAsAgent") },
    },
    {
      id: "advertiser.permitNumber",
      label: "Ad permit number",
      type: "text",
      upFront: true,
      placeholder: "If you have one",
      helpText: "Dubai: Trakheesi. Abu Dhabi: Madhmoun. Other emirates: land department permit. Shown on your ad.",
      pattern: { value: LICENCE_PATTERN, message: "Enter the full permit number, or leave this empty" },
    },
  ],
};
