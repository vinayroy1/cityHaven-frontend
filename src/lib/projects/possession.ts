import { DISPLAY_LOCALE } from "@/lib/locale";
/**
 * Possession is free text ("December 2026", "Ready to Move"), but imported projects store an ISO timestamp
 * ("2025-06-30T00:00:00.000Z"). Show dates as "Jun 2025"; leave text as typed.
 */
export function formatPossession(raw?: string | null): string {
  const v = (raw ?? "").trim();
  if (!v) return "";
  if (/^\d{4}-\d{2}(-\d{2})?([T ][\d:.]+Z?([+-]\d{2}:?\d{2})?)?$/.test(v)) {
    const [y, m] = v.split(/[-T ]/).map(Number);
    if (y > 1900 && m >= 1 && m <= 12) {
      return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString(DISPLAY_LOCALE, { month: "short", year: "numeric", timeZone: "UTC" });
    }
  }
  return v;
}
