"use client";

import React from "react";

/**
 * Microsoft Clarity session recordings + heatmaps (free): clarity.microsoft.com.
 * Paste the project ID below to switch it on; empty = nothing loads.
 * Loads once the browser is idle (not on first interaction, so short visits that only read and leave are
 * still recorded). Skipped on admin pages and localhost. Clarity masks typed text in inputs by default.
 */
export const CLARITY_PROJECT_ID = "zxos1u3k4f";

export function MicrosoftClarity() {
  React.useEffect(() => {
    if (!CLARITY_PROJECT_ID) return;
    const { hostname, pathname } = window.location;
    if (hostname === "localhost" || hostname === "127.0.0.1" || pathname.startsWith("/admin")) return;

    const load = () => {
      if (document.getElementById("ms-clarity")) return;
      const w = window as unknown as { clarity?: { (...args: unknown[]): void; q?: unknown[] } };
      w.clarity =
        w.clarity ||
        Object.assign((...args: unknown[]) => {
          (w.clarity!.q = w.clarity!.q || []).push(args);
        }, {});
      const script = document.createElement("script");
      script.id = "ms-clarity";
      script.async = true;
      script.src = `https://www.clarity.ms/tag/${CLARITY_PROJECT_ID}`;
      document.head.appendChild(script);
    };

    const ric = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
    if (ric) {
      ric(load, { timeout: 3000 });
    } else {
      const timer = setTimeout(load, 1500);
      return () => clearTimeout(timer);
    }
  }, []);

  return null;
}
