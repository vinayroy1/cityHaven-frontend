"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";
import { APP_CONFIG } from "@/constants/app-config";
import { isAssistedActive } from "@/lib/auth/assistedSession";
import { isInMobileApp, postToApp, type AppPushToken } from "@/lib/appPush";

const REGISTERED_KEY = "awasio_push_registered"; // "<userId>:<token>" last sent to the backend

function loggedInUser(): { id: string; accessToken: string } | null {
  try {
    const accessToken = localStorage.getItem(APP_CONFIG.AUTH.TOKEN_KEY);
    // An admin acting for an owner must not route that owner's pushes to the admin's phone.
    if (!accessToken || isAssistedActive()) return null;
    const user = JSON.parse(localStorage.getItem(APP_CONFIG.AUTH.USER_KEY) || "null") as { id?: number | string } | null;
    return user?.id ? { id: String(user.id), accessToken } : null;
  } catch {
    return null;
  }
}

/**
 * Inside the Awasio mobile app only: once someone is logged in, ask the app for notification
 * permission (the OS shows its prompt at most once) and register the phone's push token for that user.
 * Renders nothing; does nothing in a normal browser.
 */
export function AppPushBridge() {
  const pathname = usePathname();
  const router = useRouter();

  // Android, app open: the OS does not show the notification, so show it here.
  useEffect(() => {
    if (!isInMobileApp()) return;
    const onMessage = (e: Event) => {
      const m = (e as CustomEvent<{ title?: string; body?: string; link?: string | null }>).detail;
      if (!m?.title && !m?.body) return;
      const link = m.link && m.link.startsWith("/") ? m.link : null;
      toast(m.title || m.body, {
        description: m.title ? m.body : undefined,
        duration: 8000,
        action: link ? { label: "Open", onClick: () => router.push(link) } : undefined,
      });
    };
    window.addEventListener("awasio:push-message", onMessage);
    return () => window.removeEventListener("awasio:push-message", onMessage);
  }, [router]);

  // Register whatever token the app hands us, once per user+token.
  useEffect(() => {
    if (!isInMobileApp()) return;
    const onToken = (e: Event) => {
      const t = (e as CustomEvent<AppPushToken>).detail;
      const user = loggedInUser();
      if (!t?.token || !user) return;
      const key = `${user.id}:${t.token}`;
      if (localStorage.getItem(REGISTERED_KEY) === key) return;
      fetch(`${APP_CONFIG.API.BASE_URL}/v1/notifications/push/devices`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${user.accessToken}` },
        body: JSON.stringify({ token: t.token, platform: t.platform }),
      })
        .then((res) => {
          if (res.ok) localStorage.setItem(REGISTERED_KEY, key);
        })
        .catch(() => {});
    };
    window.addEventListener("awasio:push-token", onToken);
    return () => window.removeEventListener("awasio:push-token", onToken);
  }, []);

  // Ask after login (login happens client-side, so re-check on navigation and auth changes).
  useEffect(() => {
    if (!isInMobileApp()) return;
    const check = () => {
      const user = loggedInUser();
      if (!user) {
        localStorage.removeItem(REGISTERED_KEY);
        return;
      }
      if (localStorage.getItem(REGISTERED_KEY)?.startsWith(`${user.id}:`)) return;
      // At most once per app session per user, so a "Don't allow" is not asked again on every page.
      const asked = `awasio_push_asked:${user.id}`;
      if (sessionStorage.getItem(asked)) return;
      sessionStorage.setItem(asked, "1");
      postToApp("awasio:push-enable");
    };
    check();
    window.addEventListener("auth-change", check);
    return () => window.removeEventListener("auth-change", check);
  }, [pathname]);

  return null;
}
