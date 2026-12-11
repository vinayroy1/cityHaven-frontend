"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import type { PublicSection } from "@/lib/revalidatePublic";

/**
 * Directory routes share one URL shape: /<section>/<city>/<slug> is a profile, otherwise an area page.
 * When a profile is not public yet (submitted, paused for payment) that URL renders the empty area page,
 * and ISR keeps serving that copy for a while after the profile goes live: the owner and the first
 * visitors from Google would see "No designers found in <Business Name>".
 *
 * Rendered only on an EMPTY area page. It asks the API directly (uncached) whether the slug is a live
 * profile. If it is, the section's cached pages are expired and the page reloads into the profile.
 * The page stays covered while checking, so the wrong empty state never flashes. Tries once per tab.
 */
export function StaleProfileCheck({ section, detailUrl }: { section: PublicSection; detailUrl: string }) {
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    const key = `stale-profile:${window.location.pathname}`;
    let alive = true;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 4000);
    (async () => {
      try {
        // Already reloaded once in this tab: show the page as it is (never loop).
        if (sessionStorage.getItem(key)) return setChecking(false);
        const res = await fetch(detailUrl, { cache: "no-store", signal: ctrl.signal, headers: { Accept: "application/json" } });
        const body = res.ok ? ((await res.json()) as { data?: unknown }) : null;
        if (!alive) return;
        if (!body?.data) return setChecking(false);
        try {
          sessionStorage.setItem(key, "1");
        } catch {
          return setChecking(false); // cannot guard against a reload loop: show the page as it is
        }
        await fetch("/api/revalidate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sections: [section] }),
        }).catch(() => {});
        window.location.reload();
      } catch {
        if (alive) setChecking(false);
      } finally {
        clearTimeout(timer);
      }
    })();
    return () => {
      alive = false;
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [section, detailUrl]);

  if (!checking) return null;
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-background" aria-busy="true" aria-live="polite">
      <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" aria-label="Loading" />
    </div>
  );
}
