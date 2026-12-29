"use client";

import React from "react";
import { usePathname, useRouter } from "next/navigation";
import { getUserPreferredCity } from "@/lib/geo/geoService";
import { getSelectedCountry } from "@/lib/country/countryStore";
import { projectSearchPath } from "@/app/new-projects/lib/projectUrls";
import { SkeletonContent, skeletonVariantForPath, type SkeletonVariant } from "./SkeletonContent";

/**
 * Instant navigation feedback without prefetching.
 * A capture-phase click listener notices internal link clicks before the
 * router starts its server round trip, shows a destination-shaped skeleton, and exposes
 * the target path so navs can highlight the tapped tab immediately.
 */

let pendingPath: string | null = null;
const listeners = new Set<() => void>();

/**
 * Skeleton chosen by whoever started the navigation, for URLs whose shape is
 * ambiguous (e.g. /new-projects/noida is a city list, /new-projects/godrej-woods-noida
 * a project). Kept after the route changes so loading.tsx can read it too.
 */
let skeletonHint: { path: string; variant: SkeletonVariant } | null = null;

function setPendingPath(next: string | null) {
  if (pendingPath === next) return;
  pendingPath = next;
  listeners.forEach((l) => l());
}

/** Start a navigation's instant skeleton for a programmatic router.push/replace. */
export function hintNavigation(path: string, variant?: SkeletonVariant) {
  skeletonHint = variant ? { path, variant } : null;
  if (path !== window.location.pathname) setPendingPath(path);
}

/** The skeleton variant hinted for this path, if any. */
export function skeletonHintFor(path: string): SkeletonVariant | null {
  return skeletonHint?.path === path ? skeletonHint.variant : null;
}

/** /new-projects redirects to the saved city on load; go there directly instead. */
function rewriteTarget(path: string): string | null {
  if (path !== "/new-projects") return null;
  const city = getUserPreferredCity();
  if (!city) return null;
  const direct = projectSearchPath(city, [], getSelectedCountry());
  return direct !== path ? direct : null;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Path the user just clicked, until the new route renders; otherwise null. */
export function usePendingPath() {
  return React.useSyncExternalStore(
    subscribe,
    () => pendingPath,
    () => null
  );
}

function targetPathFromClick(event: MouseEvent): string | null {
  if (event.button !== 0) return null;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return null;
  const anchor = (event.target as Element | null)?.closest?.("a");
  if (!anchor || !anchor.href) return null;
  // A control inside a link card (photo arrows, save, call) handles its own click and cancels the navigation.
  const control = (event.target as Element).closest("button, [role='button'], input, select, textarea, label");
  if (control && anchor.contains(control)) return null;
  if (anchor.target && anchor.target !== "_self") return null;
  if (anchor.hasAttribute("download")) return null;
  // Links that open a popup instead (aria-haspopup, e.g. the header's List Free): their own onClick
  // cancels the navigation, which this capture listener can't see, so the skeleton would stay up.
  if (anchor.hasAttribute("aria-haspopup") || anchor.hasAttribute("data-no-nav-progress")) return null;
  const url = new URL(anchor.href, window.location.href);
  if (url.origin !== window.location.origin) return null;
  if (url.pathname === window.location.pathname) return null;
  return url.pathname;
}

export function NavigationProgress() {
  const pathname = usePathname();
  const pending = usePendingPath();
  const router = useRouter();

  React.useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const target = targetPathFromClick(event);
      if (!target) return;
      const direct = rewriteTarget(target);
      if (direct) {
        // Skip the load-then-redirect hop: stop next/link and go to the final page.
        event.preventDefault();
        event.stopPropagation();
        hintNavigation(direct, "search");
        router.push(direct);
        return;
      }
      skeletonHint = null;
      setPendingPath(target);
    };
    // Capture phase: next/link calls preventDefault on its own clicks.
    document.addEventListener("click", onClick, true);
    const onPop = () => setPendingPath(null);
    window.addEventListener("popstate", onPop);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("popstate", onPop);
    };
  }, [router]);

  // Route rendered: clear the pending state.
  React.useEffect(() => {
    setPendingPath(null);
  }, [pathname]);

  // Safety net: never leave the bar stuck if navigation is cancelled.
  React.useEffect(() => {
    if (!pending) return;
    const id = window.setTimeout(() => setPendingPath(null), 12000);
    return () => window.clearTimeout(id);
  }, [pending]);

  if (!pending) return null;
  // Inside the dashboard the frame keeps its menu and shows the placeholder in the content area itself.
  if (pathname?.startsWith("/dashboard") && pending.startsWith("/dashboard")) return null;
  // Cover the old page content (not the header or bottom tabs) with a skeleton
  // shaped like the destination, so the tap feels like an instant screen change.
  const header = typeof document !== "undefined" ? document.querySelector("header") : null;
  const top = header ? Math.max(0, header.getBoundingClientRect().bottom) : 0;
  return (
    <div
      aria-busy="true"
      aria-label="Loading page"
      style={{ top }}
      className="fixed inset-x-0 bottom-0 z-30 overflow-hidden bg-white dark:bg-slate-950"
    >
      <SkeletonContent variant={skeletonHintFor(pending) ?? skeletonVariantForPath(pending)} />
    </div>
  );
}
