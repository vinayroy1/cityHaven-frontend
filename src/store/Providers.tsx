"use client";

import { useEffect, useMemo } from "react";
import { Provider } from "react-redux";
import { useQueryClient } from "@tanstack/react-query";
import type { PropsWithChildren } from "react";
import { ALL_APIS, makeStore } from "./store";
import { contactVerifyApi } from "@/features/contactVerify/api";
import { APP_CONFIG } from "@/constants/app-config";
import { CREDITS_CHANGED_EVENT } from "@/lib/creditsEvents";

export function StoreProvider({ children }: PropsWithChildren) {
  const store = useMemo(() => makeStore(), []);
  const queryClient = useQueryClient();

  useEffect(() => {
    // The signed-in user changed (login, signup, logout, another tab): drop every cached per-user
    // answer (credits, me, unlocked contacts, leads...) so nothing from the previous session shows.
    // Keyed on who is signed in, not the token, so a routine token refresh keeps the cache.
    const who = () => {
      if (!window.localStorage.getItem(APP_CONFIG.AUTH.TOKEN_KEY)) return "";
      try {
        return String(JSON.parse(window.localStorage.getItem(APP_CONFIG.AUTH.USER_KEY) || "null")?.id ?? "?");
      } catch {
        return "?";
      }
    };
    let user = who();
    const onAuthChange = () => {
      const next = who();
      if (next === user) return;
      user = next;
      for (const api of ALL_APIS) store.dispatch(api.util.resetApiState());
      queryClient.removeQueries({ type: "inactive" });
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === null || e.key === APP_CONFIG.AUTH.TOKEN_KEY || e.key === APP_CONFIG.AUTH.USER_KEY) onAuthChange();
    };
    // Credits spent outside RTK Query (plain fetch reveals, e.g. stays): refresh the balance.
    const onCredits = () =>
      store.dispatch(
        contactVerifyApi.util.invalidateTags(["Credits", "BillingSummary"]),
      );
    window.addEventListener("auth-change", onAuthChange);
    window.addEventListener("storage", onStorage);
    window.addEventListener(CREDITS_CHANGED_EVENT, onCredits);
    return () => {
      window.removeEventListener("auth-change", onAuthChange);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(CREDITS_CHANGED_EVENT, onCredits);
    };
  }, [store, queryClient]);

  return <Provider store={store}>{children}</Provider>;
}
