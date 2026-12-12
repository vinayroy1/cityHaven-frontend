"use client";

import { useGetCreditPlatformConfigQuery } from "@/features/contactVerify/api";

/** Live credits and period for a credit action (admin billing), with a fallback while loading. */
export function useActionPrice(key: string, fallback = { credits: 50, days: 30 }) {
  const { data } = useGetCreditPlatformConfigQuery();
  const action = data?.data.actions?.find((a) => a.key === key);
  return action ? { credits: action.creditAmount, days: action.durationDays ?? null } : fallback;
}
