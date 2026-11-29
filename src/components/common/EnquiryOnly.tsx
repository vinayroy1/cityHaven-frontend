"use client";

// Shows its children only while Get quote / enquiry / visit actions are on (ENQUIRY_ACTIONS_ENABLED),
// otherwise `fallback`. Lets server-rendered cards and profile pages hide those buttons.

import type { ReactNode } from "react";
import { useEnquiryActionsEnabled } from "@/lib/featureFlags";

export function EnquiryOnly({ children, fallback = null }: { children: ReactNode; fallback?: ReactNode }) {
  return <>{useEnquiryActionsEnabled() ? children : fallback}</>;
}
