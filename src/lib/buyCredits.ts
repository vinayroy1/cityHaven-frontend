// Opens the shared "Buy credits" popup (components/billing/BuyCreditsModal, mounted once in Providers) from
// anywhere: a listing, boost, contact view or any other paid action that ran out of credits.
//   if (await requestBuyCredits({ needed: 50, credits: 5, what: "post this listing" })) retry();
// Resolves true once credits were bought. Falls back to /pricing if the popup isn't mounted.

export type BuyCreditsRequest = {
  /** Credits the action costs. */
  needed?: number;
  /** Credits the account has now (shown as "you have"). */
  credits?: number;
  /** "post this listing", "view this contact": shown in the title. */
  what?: string;
  /** Server message, shown when nothing better is known. */
  message?: string;
};

type OpenEvent = { request: BuyCreditsRequest; resolve: (bought: boolean) => void };
const OPEN_EVENT = "awasio:buy-credits-open";
let mounted = false;

export function markBuyCreditsMounted(on: boolean) {
  mounted = on;
}

export function onBuyCreditsOpen(handler: (e: OpenEvent) => void) {
  const listener = (ev: Event) => handler((ev as CustomEvent<OpenEvent>).detail);
  window.addEventListener(OPEN_EVENT, listener);
  return () => window.removeEventListener(OPEN_EVENT, listener);
}

export function requestBuyCredits(request: BuyCreditsRequest = {}): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (!mounted) {
    window.location.assign("/pricing");
    return Promise.resolve(false);
  }
  return new Promise((resolve) => {
    window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: { request, resolve } }));
  });
}
