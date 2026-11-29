"use client";

import { useEffect } from "react";

/** Fired after a credit-spending call made outside RTK Query; StoreProvider refreshes the balance. */
export const CREDITS_CHANGED_EVENT = "awasio:credits-changed";

export function notifyCreditsChanged() {
  if (typeof window !== "undefined")
    window.dispatchEvent(new Event(CREDITS_CHANGED_EVENT));
}

/** Refetch the credit balance on spend / sign-in events, so the badge never needs a page reload. */
export function useCreditsRefetchOnEvents(refetch: () => unknown, enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    const run = () => {
      try {
        void refetch();
      } catch {
        /* query not started yet: it fetches fresh when it starts */
      }
    };
    window.addEventListener(CREDITS_CHANGED_EVENT, run);
    window.addEventListener("auth-change", run);
    window.addEventListener("focus", run);
    return () => {
      window.removeEventListener(CREDITS_CHANGED_EVENT, run);
      window.removeEventListener("auth-change", run);
      window.removeEventListener("focus", run);
    };
  }, [refetch, enabled]);
}
