"use client";

import { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import { reportFieldProblem } from "@/lib/listingFunnel";

/**
 * Records where people get stuck choosing a locality on a listing form (nothing is recorded on search pages, edits or
 * staff forms). Each problem shows under "Top blockers" in the admin listing funnel, with what was typed, how many
 * matches were listed, and the seconds spent in its data; the visit's Clarity recording is tagged "locality_…".
 */
const NO_MATCH_AFTER_MS = 1200;
const SLOW_AFTER_MS = 3000;
const MAX_REPORTS = 8;

/** What was typed, short, and without anything that looks like a phone number or an email. */
const clean = (text: string) => text.trim().replace(/\S+@\S+/g, "…").replace(/\+?\d[\d\s-]{6,}\d/g, "…").slice(0, 60);

/**
 * Whether a listed name could be what was typed. The search always fills the list ("Qwxyz Nagar" gives Viman Nagar,
 * Anand Nagar…), so its length says nothing: the first word must start alike (Hinjawadi / Hinjewadi) and a number
 * must be there ("Sector 45" is not "Sector 12").
 */
export function looksLike(typed: string, name: string): boolean {
  const words = (t: string) => t.toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean);
  const [want, have] = [words(typed), words(name)];
  const first = want.find((w) => !/^\d+$/.test(w));
  if (first && !have.some((w) => w.startsWith(first.slice(0, 3)))) return false;
  return want.filter((w) => /^\d+$/.test(w)).every((n) => have.includes(n));
}

export function useLocalityTracker(now: { isOpen: boolean; search: string; names: string[]; loading: boolean; chosen: boolean; city: string }) {
  const { isOpen, search, names, loading, city } = now;
  const text = search.trim();
  const matches = names.filter((n) => looksLike(text, n)).length;
  const s = useRef({ openedAt: 0, opens: 0, typed: "", matches: 0, picked: false, loadFailed: false, gone: false, sent: new Set<string>() });
  const latest = useRef(now);
  useLayoutEffect(() => {
    latest.current = now;
    if (isOpen && text) {
      s.current.typed = text;
      s.current.matches = matches;
    }
  });

  const report = useCallback((tag: string, message: string, extra: Record<string, unknown> = {}, urgent = false) => {
    const t = s.current;
    if (t.gone || t.sent.has(message) || t.sent.size >= MAX_REPORTS) return;
    t.sent.add(message);
    reportFieldProblem(
      `locality_${tag}`,
      message,
      {
        field: "locality",
        city: latest.current.city,
        ...(t.typed ? { typed: clean(t.typed), matches: t.matches } : {}),
        opens: t.opens,
        ...(t.openedAt ? { seconds: Math.round((Date.now() - t.openedAt) / 1000) } : {}),
        ...extra,
      },
      urgent,
    );
  }, []);

  /** The list closed, or the page did, with no locality chosen. */
  const gaveUp = useCallback(
    (left: boolean) => {
      const t = s.current;
      if (!t.openedAt) return;
      if (!t.picked && !latest.current.chosen) {
        const how = left ? "left the page" : "closed the list";
        if (t.typed) report(left ? "typed_left" : "typed_not_chosen", `Locality: typed a name but ${how} without choosing it`, {}, left);
        else report(left ? "opened_left" : "not_chosen", `Locality: opened the list but ${how} without choosing`, {}, left);
      }
      t.openedAt = 0;
      t.typed = "";
    },
    [report],
  );

  useEffect(() => {
    const t = s.current;
    if (isOpen) {
      t.openedAt = Date.now();
      t.opens += 1;
      t.typed = "";
      t.matches = 0;
      t.picked = false;
      t.gone = false;
    } else gaveUp(false);
  }, [isOpen, gaveUp]);

  // Only once they stop typing: "Ban" on the way to "Baner" is not a missing locality.
  useEffect(() => {
    if (!isOpen || !text || loading || matches > 0) return;
    const timer = setTimeout(() => {
      if (!s.current.loadFailed) report("no_match", `Locality not in our list: "${clean(text)}" (${city})`);
    }, NO_MATCH_AFTER_MS);
    return () => clearTimeout(timer);
  }, [isOpen, text, loading, matches, city, report]);

  useEffect(() => {
    if (loading) s.current.loadFailed = false;
    if (!isOpen || !loading) return;
    const timer = setTimeout(() => report("slow", "Locality: list took more than 3 seconds to load"), SLOW_AFTER_MS);
    return () => clearTimeout(timer);
  }, [isOpen, loading, text, report]);

  useEffect(() => {
    const leave = () => {
      gaveUp(true);
      s.current.gone = true; // requests cut off by leaving are not failures
    };
    window.addEventListener("pagehide", leave);
    return () => window.removeEventListener("pagehide", leave);
  }, [gaveUp]);
  // Layout effect: runs before the form's own cleanup, while the form can still record it.
  useLayoutEffect(() => () => gaveUp(true), [gaveUp]);

  return {
    /** A locality was chosen, from the list or as typed. */
    picked: useCallback(() => {
      s.current.picked = true;
    }, []),
    noCity: useCallback(() => report("no_city", "Locality: tapped before choosing a city"), [report]),
    failed: useCallback(() => {
      s.current.loadFailed = true;
      report("load_failed", "Locality: list couldn't load");
    }, [report]),
  };
}
