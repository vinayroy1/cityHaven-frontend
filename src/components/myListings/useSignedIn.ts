"use client";

import { useSyncExternalStore } from "react";
import { APP_CONFIG } from "@/constants/app-config";

const subscribe = (onChange: () => void) => {
  window.addEventListener("storage", onChange);
  window.addEventListener("auth-change", onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener("auth-change", onChange);
  };
};

/** False on the server and the first render, so pages hydrate the same for everyone. */
export const useSignedIn = () =>
  useSyncExternalStore(subscribe, () => Boolean(localStorage.getItem(APP_CONFIG.AUTH.TOKEN_KEY)), () => false);
