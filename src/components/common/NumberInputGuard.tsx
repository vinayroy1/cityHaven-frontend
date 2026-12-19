"use client";

import { useEffect } from "react";

/**
 * Scrolling the page over a focused number input changes its value in most browsers. Mounted once
 * in the root layout: a wheel over the focused number input blurs it, so the page scrolls instead.
 */
export function NumberInputGuard() {
  useEffect(() => {
    const onWheel = (e: WheelEvent) => {
      const el = document.activeElement;
      if (el instanceof HTMLInputElement && el.type === "number" && e.target === el) el.blur();
    };
    document.addEventListener("wheel", onWheel, { passive: true, capture: true });
    return () => document.removeEventListener("wheel", onWheel, { capture: true });
  }, []);
  return null;
}
