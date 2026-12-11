/**
 * Bridge to the Awasio mobile app (a WebView around this site).
 * The app answers {type:"awasio:push-enable"} / {type:"awasio:push-status"} by setting
 * window.__AWASIO_PUSH__ and firing an "awasio:push-token" event with { token, platform }.
 */
export type AppPushToken = { token: string | null; platform: "ANDROID" | "IOS" };

type AppWindow = Window & {
  ReactNativeWebView?: { postMessage: (msg: string) => void };
  __AWASIO_PUSH__?: AppPushToken;
};

export function isInMobileApp(): boolean {
  return typeof window !== "undefined" && !!(window as AppWindow).ReactNativeWebView;
}

export function postToApp(type: "awasio:push-enable" | "awasio:push-status"): void {
  try {
    (window as AppWindow).ReactNativeWebView?.postMessage(JSON.stringify({ type }));
  } catch {}
}

/** This phone's push token, if the app has shared one (sent on logout so the phone stops getting pushes). */
export function appPushToken(): string | undefined {
  if (typeof window === "undefined") return undefined;
  return (window as AppWindow).__AWASIO_PUSH__?.token ?? undefined;
}
