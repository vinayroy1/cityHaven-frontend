"use client";

// Platform feature flags (admin → Billing → feature flags; public GET /billing/platform-config).
// A flag that isn't set yet uses its default here, which matches the backend's default.

import { useGetCreditPlatformConfigQuery } from "@/features/contactVerify/api";

export const FLAGS = {
  /**
   * Get quote / Send enquiry / Schedule visit. Off while owners and businesses aren't active on the
   * portal (most listings are added by us and not yet claimed), so these would reach nobody.
   * The backend refuses those requests too while it is off.
   */
  ENQUIRY_ACTIONS: { key: "ENQUIRY_ACTIONS_ENABLED", fallback: false },
  /** View Contact / WhatsApp cost CONTACT_UNLOCK credits (price set in admin billing), once per listing. */
  CONTACT_CHARGES: { key: "CONTACT_CHARGES_ENABLED", fallback: true },
} as const;

type Flag = (typeof FLAGS)[keyof typeof FLAGS];

export function useFeatureFlag(flag: Flag): boolean {
  const { data } = useGetCreditPlatformConfigQuery();
  const row = data?.data?.flags?.find((f) => f.key === flag.key);
  return row ? row.isEnabled : flag.fallback;
}

/** Shorthand: are Get quote / enquiry / visit actions shown? */
export const useEnquiryActionsEnabled = () => useFeatureFlag(FLAGS.ENQUIRY_ACTIONS);
