// A plan price in its own currency: "$5.99", "AED 39", "A$ 8.99". Our own symbols where the currency is a
// country's (A$, not a bare $); pence for small amounts, whole units once big.
import { COUNTRIES } from "@/config/countries";

const BY_CURRENCY = new Map<string, { symbol: string; locale: string }>();
for (const c of Object.values(COUNTRIES)) if (!BY_CURRENCY.has(c.currency)) BY_CURRENCY.set(c.currency, { symbol: c.currencySymbol, locale: c.locale });

export function formatPlanPrice(amount: number, currency = "INR"): string {
  const cur = currency.toUpperCase();
  const known = BY_CURRENCY.get(cur);
  const whole = Number.isInteger(amount) || amount >= 100;
  const opts = { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: whole ? 0 : 2 };
  if (!known) return new Intl.NumberFormat("en", { style: "currency", currency: cur, ...opts }).format(amount);
  const num = amount.toLocaleString(known.locale, opts);
  return /[a-z.]$/i.test(known.symbol) ? `${known.symbol} ${num}` : `${known.symbol}${num}`;
}
