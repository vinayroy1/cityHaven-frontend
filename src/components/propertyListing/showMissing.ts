"use client";

import { createContext, useContext } from "react";

/**
 * True once Continue / Publish was pressed with gaps on the current step: every missing required
 * field then shows a red outline and a "Required" note until it is filled. Reset on step change.
 */
export const ShowMissingContext = createContext<{ show: boolean; ids: ReadonlySet<string> }>({ show: false, ids: new Set() });

/** Whether missing fields are being shown at all (step-level checks: photos, "any one of"). */
export const useShowMissing = () => useContext(ShowMissingContext).show;

/** Required fields of the step that are still empty, while missing fields are shown. */
export const useMissingIds = () => {
  const c = useContext(ShowMissingContext);
  return c.show ? c.ids : EMPTY;
};
const EMPTY: ReadonlySet<string> = new Set();

/** Red "needs attention" box around a missing field (selected options are green, so red means only "fix this"). */
export const missingRing =
  "outline-2 outline-solid outline-offset-4 outline-rose-500 bg-rose-50/60 dark:bg-rose-950/20";
