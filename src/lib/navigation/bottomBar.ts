"use client";

import { useEffect, useSyncExternalStore } from "react";

// Forms that pin their own Save / Continue bar to the bottom of the screen take that place from the site's
// bottom bar. The form says so itself, because the same address can show a form or a plain page (?tab=edit).
let owners = 0;
const listeners = new Set<() => void>();
const change = (by: number) => {
  owners += by;
  listeners.forEach((l) => l());
};

/** Call in a component that has its own fixed bottom bar. */
export function useOwnBottomBar(active = true) {
  useEffect(() => {
    if (!active) return;
    change(1);
    return () => change(-1);
  }, [active]);
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
export const useBottomBarTaken = () => useSyncExternalStore(subscribe, () => owners > 0, () => false);
