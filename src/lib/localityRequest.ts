/**
 * A locality typed by hand on a listing form is sent to staff (/admin/locality-requests), who add it to our list.
 * Fire and forget: nothing waits for it and a failure is never shown, so it can't hold up a listing.
 *
 * Sent a few seconds after the choice, so a name that is corrected straight away is sent once, as corrected.
 */
import { API_ENDPOINTS } from "@/constants/api-endpoints";
import { APP_CONFIG } from "@/constants/app-config";

export type TypedLocality = { name: string; cityName: string; stateName?: string; countryCode?: string };

const WAIT_MS = 4000;
const sent = new Set<string>();
let waiting: { request: TypedLocality; timer: ReturnType<typeof setTimeout> } | null = null;

const keyOf = (r: TypedLocality) => [r.countryCode, r.cityName, r.name].join("|").toLowerCase();

function flush() {
  if (!waiting) return;
  const { request, timer } = waiting;
  clearTimeout(timer);
  waiting = null;
  if (sent.has(keyOf(request))) return;
  sent.add(keyOf(request));
  try {
    const token = localStorage.getItem(APP_CONFIG.AUTH.TOKEN_KEY);
    void fetch(API_ENDPOINTS.locations.localityRequests, {
      method: "POST",
      keepalive: true,
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ ...request, path: window.location.pathname }),
    }).catch(() => undefined);
  } catch {
    // ignore
  }
}

if (typeof window !== "undefined") window.addEventListener("pagehide", flush);

/** Ask staff to add this locality. Correcting the name within a few seconds replaces it. */
export function requestLocality(request: TypedLocality, replacing?: string) {
  const old = replacing?.trim();
  if (old) forgetLocality(old);
  else flush();
  if (!request.name.trim() || !request.cityName.trim()) return;
  flush();
  waiting = { request: { ...request, name: request.name.trim() }, timer: setTimeout(flush, WAIT_MS) };
}

/** The typed name was cleared or swapped for one from the list before it was sent. */
export function forgetLocality(name: string) {
  if (!waiting || waiting.request.name !== name.trim()) return;
  clearTimeout(waiting.timer);
  waiting = null;
}
