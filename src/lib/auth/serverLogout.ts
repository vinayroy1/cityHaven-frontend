import { API_ENDPOINTS } from "@/constants/api-endpoints";
import { appPushToken } from "@/lib/appPush";

/**
 * Asks the backend to clear the HttpOnly login cookies (awasio_token / awasio_refresh_token).
 * Clearing localStorage alone leaves those cookies valid, so the API would still treat the visitor
 * as logged in. Fire-and-forget: logout must never be blocked by a network error.
 */
export function serverLogout(): Promise<void> {
  const pushToken = appPushToken();
  return fetch(API_ENDPOINTS.auth.logout, {
    method: "POST",
    credentials: "include",
    ...(pushToken ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pushToken }) } : {}),
  })
    .then(() => undefined)
    .catch(() => undefined);
}
