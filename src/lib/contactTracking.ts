import { APP_CONFIG } from "@/constants/app-config";

/**
 * Call / WhatsApp tap tracking for the admin Owner leads report.
 * Fire-and-forget: `keepalive` lets the request finish while the page hands off to tel: / wa.me, and any
 * failure is swallowed so it can never get in the way of the buyer reaching the lister.
 */
export type ContactListingKind =
  | "PROPERTY"
  | "PROJECT"
  | "STAY"
  | "FLATMATE"
  | "ADVISOR"
  | "ARCHITECT"
  | "CONSTRUCTION"
  | "PANDIT"
  | "INTERIOR";

export function trackContactTap(kind: ContactListingKind, id: number | string | null | undefined, type: "CALL_CLICK" | "WHATSAPP_CLICK") {
  if (typeof window === "undefined" || id === null || id === undefined || id === "") return;
  try {
    const token = window.localStorage.getItem(APP_CONFIG.AUTH.TOKEN_KEY);
    void fetch(`${APP_CONFIG.API.BASE_URL}/v1/contact-events`, {
      method: "POST",
      keepalive: true,
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ kind, id: String(id), type, platform: "web" }),
    }).catch(() => undefined);
  } catch {
    // never block the call
  }
}

/** Tracks a call or WhatsApp tap from the href itself (tel: → call, wa.me / whatsapp → WhatsApp). */
export function trackContactHref(kind: ContactListingKind, id: number | string | null | undefined, href: string) {
  if (href.startsWith("tel:")) trackContactTap(kind, id, "CALL_CLICK");
  else if (/wa\.me|whatsapp/i.test(href)) trackContactTap(kind, id, "WHATSAPP_CLICK");
}
