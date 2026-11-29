"use client";

import { useSyncExternalStore } from "react";
import { getAuthToken } from "@/lib/auth/assistedSession";

const subscribe = (cb: () => void) => {
  window.addEventListener("auth-change", cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener("auth-change", cb);
    window.removeEventListener("storage", cb);
  };
};

/** Signed in? Updates on login / signup / logout (the "auth-change" event) and in other tabs. */
export function useAuthed(): boolean {
  return useSyncExternalStore(subscribe, () => !!getAuthToken(), () => false);
}
