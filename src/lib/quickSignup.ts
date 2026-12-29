// Opens the quick signup / verify popup (components/auth/QuickSignupModal, mounted once in Providers)
// from anywhere, without leaving the page. Callers await the result:
//   if (await requestQuickSignup({ what: "the owner's number" })) reveal();
// Falls back to the full signup page if the popup isn't mounted.

import { reportLoginWall } from "@/lib/listingFunnel";
import { requestBuyCredits } from "@/lib/buyCredits";
import { APP_CONFIG } from "@/constants/app-config";
import { isAssistedActive } from "@/lib/auth/assistedSession";
import { getCountry, type CountryCode, isDefaultCountry } from "@/config/countries";

export type QuickSignupRequest = {
  /** Shown in the popup title: "Sign up free to view {what}". */
  what?: string;
  /** Full-page fallback if the popup isn't mounted (e.g. /login?mode=signup&redirect=...). */
  fallbackHref?: string;
  /** "listing": posting flows (email required, "continue" wording; verify can wait until publish). */
  purpose?: "contact" | "listing";
  /** The form is complete and only the account is missing: "Your listing is ready" / "Post my listing" wording. */
  ready?: boolean;
  /** Already typed on the form (e.g. listing step 1): filled into the popup so only a password remains. */
  prefill?: { name?: string; mobile?: string; email?: string; country?: CountryCode };
};

/** Posting needs an account with a verified email (not when staff list on an owner's behalf). */
export const needsAccountToPost = () => !isAssistedActive() && (!isLoggedIn() || isPendingVerification());

/**
 * Signed out: open the signup popup for a posting flow. Resolves true once signed in. `ready` = the form is
 * complete: also asks for the email code, and resolves true only when the listing can be posted.
 */
export function requestListingSignup(what: string, fallbackHref: string, prefill?: QuickSignupRequest["prefill"], ready = false): Promise<boolean> {
  if (!isLoggedIn()) reportLoginWall();
  else if (ready && isPendingVerification()) return requestVerifyAccount({ reason: "LISTING" });
  return requestQuickSignup({ what, fallbackHref, purpose: "listing", prefill, ready });
}
export type VerifyRequest = { /** "LISTING": a finished listing is posted as soon as the code is in. */
  reason?: "DAILY_LIMIT" | "CREDITS" | "ACTION" | "PROMPT" | "LISTING"; message?: string };

type Pending = { resolve: (ok: boolean) => void };
type OpenEvent =
  | { kind: "signup"; request: QuickSignupRequest; pending: Pending }
  | { kind: "verify"; request: VerifyRequest; pending: Pending };

const OPEN_EVENT = "awasio:quick-signup-open";
const MOUNTED_EVENT = "awasio:quick-signup-mounted";
let mounted = false;

/** Called by the popup when it mounts / unmounts. */
export function markQuickSignupMounted(on: boolean) {
  mounted = on;
  if (on) window.dispatchEvent(new Event(MOUNTED_EVENT));
}

/** Right after a page load the popup's code may still be on its way: give it a few seconds. */
function whenMounted(): Promise<boolean> {
  if (mounted) return Promise.resolve(true);
  return new Promise((resolve) => {
    const finish = () => {
      clearTimeout(t);
      window.removeEventListener(MOUNTED_EVENT, finish);
      resolve(mounted);
    };
    const t = setTimeout(finish, 10_000);
    window.addEventListener(MOUNTED_EVENT, finish);
  });
}

export function onQuickSignupOpen(handler: (e: OpenEvent) => void) {
  const listener = (ev: Event) => handler((ev as CustomEvent<OpenEvent>).detail);
  window.addEventListener(OPEN_EVENT, listener);
  return () => window.removeEventListener(OPEN_EVENT, listener);
}

function open(detail: Omit<OpenEvent, "pending">): Promise<boolean> {
  return new Promise((resolve) => {
    window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: { ...detail, pending: { resolve } } }));
  });
}

export const isLoggedIn = () =>
  typeof window !== "undefined" && Boolean(window.localStorage.getItem(APP_CONFIG.AUTH.TOKEN_KEY));

/** Resolves true once the visitor is signed in (new quick account, or logged in with a password). */
export function requestQuickSignup(request: QuickSignupRequest = {}): Promise<boolean> {
  if (isLoggedIn()) return Promise.resolve(true);
  if (!mounted) {
    if (request.fallbackHref) window.location.assign(request.fallbackHref);
    return Promise.resolve(false);
  }
  return open({ kind: "signup", request });
}

/** Resolves true once the account is verified (email code + password). */
export async function requestVerifyAccount(request: VerifyRequest = {}): Promise<boolean> {
  if (!(await whenMounted())) return false;
  return open({ kind: "verify", request });
}

// ---- "Verify required" responses from the API (code VERIFY_REQUIRED) ----
type ApiErrorBody = { code?: string; message?: string; errors?: { reason?: VerifyRequest["reason"] } };

export function parseVerifyRequired(body: unknown): VerifyRequest | null {
  let b: ApiErrorBody | null = null;
  if (typeof body === "string") {
    try {
      b = JSON.parse(body) as ApiErrorBody;
    } catch {
      return null;
    }
  } else if (body && typeof body === "object") b = body as ApiErrorBody;
  if (b?.code !== "VERIFY_REQUIRED") return null;
  return { reason: b.errors?.reason, message: b.message };
}

// ---- "Not enough credits" from a contact reveal (code INSUFFICIENT_CREDITS) ----
export function parseInsufficientCredits(body: unknown): { message: string; needed?: number; credits?: number } | null {
  let b: ApiErrorBody | null = null;
  if (typeof body === "string") {
    try {
      b = JSON.parse(body) as ApiErrorBody;
    } catch {
      return null;
    }
  } else if (body && typeof body === "object") b = body as ApiErrorBody;
  if (b?.code !== "INSUFFICIENT_CREDITS") return null;
  const e = (b as { errors?: { needed?: number; credits?: number } }).errors;
  return { message: b.message || "Not enough credits.", needed: e?.needed, credits: e?.credits };
}

/** A credit gate the shared fetch helpers already answered (verify popup / buy-credits popup): callers show nothing more. */
export const isCreditGateError = (body: unknown) => Boolean(parseVerifyRequired(body) || parseInsufficientCredits(body));

/**
 * Answers a credit gate response once, for every caller: VERIFY_REQUIRED opens the verify popup,
 * INSUFFICIENT_CREDITS opens the shared buy-credits popup (lib/buyCredits). Returns true if it was one.
 */
export function handleVerifyRequired(body: unknown): boolean {
  const req = parseVerifyRequired(body);
  if (req) {
    void requestVerifyAccount(req);
    return true;
  }
  const low = parseInsufficientCredits(body);
  if (low) {
    void requestBuyCredits({ needed: low.needed, credits: low.credits, message: low.message });
    return true;
  }
  return false;
}

/** Stored user (localStorage) says the account still needs verifying. */
export function isPendingVerification(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const u = JSON.parse(window.localStorage.getItem(APP_CONFIG.AUTH.USER_KEY) || "null") as { pendingVerification?: boolean } | null;
    return Boolean(u?.pendingVerification);
  } catch {
    return false;
  }
}

/**
 * The account mobile the backend stores: India as 10 bare digits, other countries "+<code><number>".
 * Accepts the number with or without its country code / leading 0; null if it isn't valid for `country`.
 */
export function normaliseMobile(raw: string, country: CountryCode): string | null {
  const c = getCountry(country);
  const codeDigits = c.phoneCode.replace("+", "");
  let digits = raw.replace(/\D/g, "");
  if (raw.trim().startsWith("+") || (digits.startsWith(codeDigits) && digits.length > c.phoneDigits)) {
    if (!digits.startsWith(codeDigits)) return null; // typed another country's code
    digits = digits.slice(codeDigits.length);
  }
  if (digits.length === c.phoneDigits + 1 && digits.startsWith("0")) digits = digits.slice(1);
  if (!c.phonePattern.test(digits)) return null;
  return isDefaultCountry(country) ? digits : `${c.phoneCode}${digits}`;
}

// ---- Verify code already sent (at quick signup with an email): lets the popup / reminder open at the code box ----
const CODE_SENT_KEY = "awasio_verify_code_sent";
const CODE_VALID_MS = 10 * 60_000;

export function rememberVerifyCodeSent(email: string) {
  window.localStorage.setItem(CODE_SENT_KEY, JSON.stringify({ email, at: Date.now() }));
  window.dispatchEvent(new Event("auth-change"));
}

/** The email a still-valid code was sent to, if any. */
export function verifyCodeSentTo(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const v = JSON.parse(window.localStorage.getItem(CODE_SENT_KEY) || "null") as { email?: string; at?: number } | null;
    return v?.email && v.at && Date.now() - v.at < CODE_VALID_MS ? v.email : null;
  } catch {
    return null;
  }
}

export function forgetVerifyCodeSent() {
  window.localStorage.removeItem(CODE_SENT_KEY);
}
