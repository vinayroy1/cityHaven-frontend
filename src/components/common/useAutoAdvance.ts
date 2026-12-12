"use client";

import { useEffect, useState } from "react";

export const AUTO_SLIDE_MS = 4000;

/**
 * Steps a photo carousel forward every `intervalMs`. The timer restarts on every slide change, so a
 * manual swipe gets a full interval. Paused while hovered or touched, while the tab is hidden, when
 * `enabled` is false (e.g. a lightbox is open), and off for reduced motion. `maxWidth` limits it to
 * narrow screens (for layouts that show a photo grid on desktop).
 */
export function useAutoAdvance({ count, index, next, enabled = true, intervalMs = AUTO_SLIDE_MS, maxWidth }: {
  count: number; index: number; next: () => void; enabled?: boolean; intervalMs?: number; maxWidth?: number;
}) {
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (!enabled || paused || count < 2) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    if (maxWidth && !window.matchMedia(`(max-width: ${maxWidth}px)`).matches) return;
    const t = window.setTimeout(() => {
      if (!document.hidden) next();
    }, intervalMs);
    return () => window.clearTimeout(t);
  }, [enabled, paused, count, index, next, intervalMs, maxWidth]);

  return {
    onMouseEnter: () => setPaused(true),
    onMouseLeave: () => setPaused(false),
    onTouchStart: () => setPaused(true),
  };
}
