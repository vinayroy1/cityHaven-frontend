"use client";

// Prices are set and charged in INR. Outside India, show an estimate in the visitor's currency next to them:
// "₹499 ≈ £4.60". India (and the first server render) gets nothing, so Indian pages stay as they were.
import { useEffect, useState } from "react";
import { useCountry } from "@/lib/country/useCountry";

type Fx = { rates: Record<string, number> };
let fxPromise: Promise<Fx | null> | null = null;
const loadFx = () =>
  (fxPromise ??= fetch("/api/fx")
    .then((r) => (r.ok ? (r.json() as Promise<Fx>) : null))
    .catch(() => {
      fxPromise = null; // retry on the next mount
      return null;
    }));

export function useLocalPrice() {
  const country = useCountry();
  const [rate, setRate] = useState<number | null>(null);
  const foreign = country.currency !== "INR";

  useEffect(() => {
    if (!foreign) return setRate(null);
    let live = true;
    void loadFx().then((fx) => live && setRate(fx?.rates[country.currency] ?? null));
    return () => {
      live = false;
    };
  }, [foreign, country.currency]);

  /** "≈ £4.60" for an INR amount, or null in India / before rates load. */
  const approx = (inr: number | null | undefined): string | null => {
    if (!foreign || !rate || inr == null || !Number.isFinite(inr) || inr <= 0) return null;
    const v = inr * rate;
    // Our own symbols (A$, not a bare $); pence for small amounts (£4.60), whole units once big (£230).
    const digits = v < 100 ? 2 : 0;
    const num = v.toLocaleString(country.locale, { minimumFractionDigits: digits, maximumFractionDigits: digits });
    const sym = country.currencySymbol;
    return `≈ ${/[a-z.]$/i.test(sym) ? `${sym} ` : sym}${num}`;
  };

  return { foreign, currency: country.currency, countryName: country.name, approx };
}
