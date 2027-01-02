"use client";

// One popup for every "View contact" on the site (see lib/quickSignup.ts), so visitors sign up
// without leaving the listing:
//   signup  - full name + mobile + password (+ optional email) -> account created, logged in, caller reveals
//   login   - the number already has an account -> its password (never a session from the number alone)
//   verify  - email code -> remaining free credits, limits lifted
// Built on KeyboardSafeSheet so it stays above the phone keyboard.

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";
import { AlertCircle, BadgeCheck, Gift, Loader2, LockKeyhole, MessageCircle, Phone } from "lucide-react";
import { KeyboardSafeSheet } from "@/components/ui/keyboard-safe-sheet";
import { Button } from "@/components/ui/button";
import { inputBase, fieldLabel, errorText, helpText } from "@/components/propertyListing/theme";
import { APP_CONFIG } from "@/constants/app-config";
import { API_ENDPOINTS } from "@/constants/api-endpoints";
import { cn } from "@/lib/utils";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { COUNTRY_LIST, getCountry, type CountryCode, isDefaultCountry } from "@/config/countries";
import { forgetVerifyCodeSent, normaliseMobile, rememberVerifyCodeSent, verifyCodeSentTo } from "@/lib/quickSignup";
import { useCountryCode } from "@/lib/country/useCountry";
import { attributionHeader } from "@/lib/attribution";
import {
  markQuickSignupMounted,
  onQuickSignupOpen,
  type QuickSignupRequest,
  type VerifyRequest,
} from "@/lib/quickSignup";
import { signupPopup, type PopupField } from "@/lib/signupPopupTracker";
import { claimForAccount, ownWaitingListing } from "@/lib/waitingListing/store";
import { useActionPrice } from "@/features/billing/useActionPrice";
import { useQuickSignupCredits } from "@/features/billing/useQuickSignupCredits";

type Mode = "signup" | "login" | "verify";
type ApiResult<T> = { ok: boolean; data?: T; code?: string; message?: string };
type SessionUser = { id: number; name: string; email?: string | null; mobileNumber?: string | null; credits?: number; pendingVerification?: boolean };
type Session = { accessToken: string; refreshToken: string; user: SessionUser };

// 16px text on phones: smaller inputs make iOS zoom the page when focused.
const input = cn(inputBase, "text-base sm:text-sm");
const inputMissing = "border-rose-500 bg-rose-50/60 ring-2 ring-rose-500/20 dark:border-rose-500 dark:bg-rose-950/20";

/** Messages by box; shown under that box. */
type BoxErrors = Partial<Record<PopupField, string>>;
/** The signup boxes from top to bottom. */
const SIGNUP_BOXES: PopupField[] = ["name", "mobile", "email", "password"];
/** A second tap on the form's Post button must not land on the popup that just opened under the finger. */
const IGNORE_TAPS_MS = 400;

async function post<T>(url: string, body: unknown): Promise<ApiResult<T>> {
  const token = window.localStorage.getItem(APP_CONFIG.AUTH.TOKEN_KEY);
  // Logged out: carry first-touch attribution (UTM, referrer, landing page) so the new account is tagged.
  const attr = token ? null : attributionHeader();
  try {
    const res = await fetch(url, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(attr ? { "x-awasio-attr": attr } : {}),
      },
      body: JSON.stringify(body),
    });
    const json = await res.json().catch(() => ({}));
    const firstFieldError = Array.isArray(json?.errors) ? json.errors[0]?.message : undefined;
    return { ok: res.ok, data: json?.data, code: json?.code, message: firstFieldError || json?.message };
  } catch {
    return { ok: false, message: "No connection. Please try again." };
  }
}

function saveSession(s: Session) {
  window.localStorage.setItem(APP_CONFIG.AUTH.TOKEN_KEY, s.accessToken);
  window.localStorage.setItem(APP_CONFIG.AUTH.REFRESH_TOKEN_KEY, s.refreshToken);
  window.localStorage.setItem(APP_CONFIG.AUTH.USER_KEY, JSON.stringify(s.user));
  claimForAccount(); // a listing waiting for this account
  window.dispatchEvent(new Event("auth-change"));
}

function storedUser(): SessionUser | null {
  try {
    return JSON.parse(window.localStorage.getItem(APP_CONFIG.AUTH.USER_KEY) || "null");
  } catch {
    return null;
  }
}

// India first, then the rest A-Z: the picker's order.
// The default country first, then A-Z.
const PHONE_COUNTRIES = [...COUNTRY_LIST].sort((a, b) =>
  isDefaultCountry(a.code) ? -1 : isDefaultCountry(b.code) ? 1 : a.name.localeCompare(b.name),
);


const verifyCopy = (totalText: string): Record<NonNullable<VerifyRequest["reason"]>, string> => ({
  DAILY_LIMIT: "You've viewed today's free contacts. Verify your account to keep going.",
  CREDITS: "Your starter credits are used up. Verify to add the rest of your free credits.",
  ACTION: "Verify your account to continue. It takes a minute.",
  PROMPT: `Verify your email to unlock your full ${totalText} free credits.`,
  LISTING: "Your listing is saved. Enter the code from your email and it is posted.",
});

export function QuickSignupModal() {
  const { starter, extraText, totalText } = useQuickSignupCredits();
  const unlock = useActionPrice("CONTACT_UNLOCK", { credits: 20, days: 0 }).credits;
  const starterContacts = Math.floor(starter / Math.max(1, unlock));
  const pathname = usePathname();
  const router = useRouter();
  const siteCountry = useCountryCode();
  const [country, setCountry] = useState<CountryCode>(siteCountry);
  const siteCountryRef = useRef(siteCountry);
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<Mode>("signup");
  const [what, setWhat] = useState("the contact");
  // "listing": opened from a posting flow (email required, "continue" wording).
  const [purpose, setPurpose] = useState<"contact" | "listing">("contact");
  const forListing = purpose === "listing";
  /** Form complete, this popup is the last step before the listing is posted. */
  const [ready, setReady] = useState(false);
  /** The code step right before posting: a listing needs a verified email, so there is no skip. */
  const mustVerify = () => forListing && ready;
  const [verifyReason, setVerifyReason] = useState<VerifyRequest["reason"]>("PROMPT");
  const resolverRef = useRef<((ok: boolean) => void) | null>(null);

  const [name, setName] = useState("");
  const [mobile, setMobile] = useState("");
  const mobileRef = useRef("");
  // The open handler is registered once; these keep its view of the latest values.
  useEffect(() => {
    siteCountryRef.current = siteCountry;
    mobileRef.current = mobile;
  }, [siteCountry, mobile]);
  const [email, setEmail] = useState("");
  // Separate passwords: going back from "Welcome back" to signup keeps the one they chose.
  const [password, setPassword] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [codeSentTo, setCodeSentTo] = useState<string | null>(null);
  // Step 2 right after signup (email given): enter the code or skip. Already signed in, so the contact
  // is shown whichever they choose (closing the popup counts as skip).
  const [justSignedUp, setJustSignedUp] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [boxErrors, setBoxErrors] = useState<BoxErrors>({});
  const formRef = useRef<HTMLFormElement>(null);
  const openedAtRef = useRef(0);
  // Account made by OTP / Google: no password yet, so offer to set one by email.
  const [noPassword, setNoPassword] = useState(false);

  const finish = useCallback((ok: boolean) => {
    resolverRef.current?.(ok);
    resolverRef.current = null;
    setOpen(false);
    setBusy(false);
    setError(null);
    setBoxErrors({});
    setPassword("");
    setLoginPassword("");
    setOtp("");
  }, []);

  useEffect(() => {
    markQuickSignupMounted(true);
    const off = onQuickSignupOpen((e) => {
      resolverRef.current?.(false); // a newer request replaces an open one
      resolverRef.current = e.pending.resolve;
      setError(null);
      setBoxErrors({});
      openedAtRef.current = Date.now();
      setOtp("");
      setPassword("");
      setLoginPassword("");
      setJustSignedUp(false);
      setNoPassword(false);
      if (e.kind === "signup") {
        const r = e.request as QuickSignupRequest;
        if (r.prefill?.country) setCountry(r.prefill.country);
        else if (!mobileRef.current) setCountry(siteCountryRef.current); // default to the site's country
        if (r.prefill?.name) setName(r.prefill.name);
        if (r.prefill?.mobile) setMobile(r.prefill.mobile);
        if (r.prefill?.email) setEmail(r.prefill.email);
        setWhat(r.what || "the contact");
        setPurpose(r.purpose || "contact");
        setReady(Boolean(r.ready));
        setMode("signup");
      } else {
        const r = e.request as VerifyRequest;
        setVerifyReason(r.reason || "PROMPT");
        // A code sent at signup (or a moment ago) still valid: open at the code box.
        const sent = verifyCodeSentTo();
        setEmail(sent || storedUser()?.email || "");
        setCodeSentTo(sent);
        setMode("verify");
      }
      setOpen(true);
    });
    return () => {
      off();
      markQuickSignupMounted(false);
    };
  }, []);

  // ---- tracking on listing forms (names of boxes only, never their contents) ----
  const filled = (): PopupField[] => {
    const boxes: [PopupField, string][] =
      mode === "signup"
        ? [["name", name], ["mobile", mobile], ["email", email], ["password", password]]
        : mode === "login"
          ? [["mobile", mobile], ["password", loginPassword]]
          : [["email", email], ["code", otp]];
    return boxes.filter(([, value]) => value.trim()).map(([field]) => field);
  };
  const filledRef = useRef(filled);
  useEffect(() => {
    filledRef.current = filled;
  });
  useEffect(() => {
    if (open) signupPopup.shown(mode, filledRef.current());
    else signupPopup.reset();
  }, [open, mode]);
  useEffect(() => {
    if (!open) return;
    const left = () => signupPopup.ended("left_page", filledRef.current());
    window.addEventListener("pagehide", left);
    return () => window.removeEventListener("pagehide", left);
  }, [open]);
  /** Ended by the person, not by signing in. */
  const endedBy = (how: Parameters<typeof signupPopup.ended>[0], ok = false) => {
    signupPopup.ended(how, filled());
    finish(ok);
  };
  const fail = (message: string) => {
    signupPopup.error(message);
    setError(message);
  };

  /** Every box to fix at once, and the first one brought into view with the cursor in it. */
  const failBoxes = (errors: BoxErrors, order: PopupField[]) => {
    signupPopup.error(order.flatMap((f) => errors[f] ?? []).join(" "));
    setBoxErrors(errors);
    const first = order.find((f) => errors[f]);
    const el = formRef.current?.querySelector<HTMLInputElement>(`[data-field="${first}"]`);
    if (!el) return;
    el.focus({ preventScroll: true });
    // The label stays visible above the box. Repeated by the sheet once the phone keyboard is open.
    (el.closest("label") ?? el).scrollIntoView({ block: "nearest" });
  };
  const clearBox = (field: string | undefined) => {
    if (field && boxErrors[field as PopupField]) setBoxErrors((all) => ({ ...all, [field]: undefined }));
  };
  const boxProps = (field: PopupField) => ({
    "data-field": field,
    className: cn(input, boxErrors[field] && inputMissing),
    "aria-invalid": boxErrors[field] ? true : undefined,
    "aria-describedby": boxErrors[field] ? `signup-${field}-error` : undefined,
  });
  const boxError = (field: PopupField) =>
    boxErrors[field] ? (
      <span id={`signup-${field}-error`} role="alert" className={cn(errorText, "flex items-start gap-1.5 text-sm font-semibold")}>
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {boxErrors[field]}
      </span>
    ) : null;

  // ---- signup ----
  const submitSignup = async () => {
    setError(null);
    const m = normaliseMobile(mobile, country);
    const typedEmail = email.trim();
    const errors: BoxErrors = {};
    if (name.trim().length < 2) errors.name = "Enter your full name.";
    if (!m) errors.mobile = `Enter a valid ${getCountry(country).name} WhatsApp number (e.g. ${getCountry(country).phoneExample}).`;
    if (forListing && !typedEmail) errors.email = "Enter your email. We'll send a code to confirm it.";
    else if (typedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(typedEmail))
      errors.email = forListing ? "Enter a valid email." : "Enter a valid email, or leave it empty.";
    if (password.length < 6) errors.password = "Choose a password of at least 6 characters.";
    setBoxErrors({});
    if (!m || Object.keys(errors).length) return failBoxes(errors, SIGNUP_BOXES);
    setBusy(true);
    const r = await post<Session & { isNewUser: boolean; verifyCodeSentTo?: string | null }>(API_ENDPOINTS.auth.quickSignup, {
      name: name.trim(),
      mobileNumber: m,
      password,
      email: email.trim() || undefined,
    });
    setBusy(false);
    if (r.ok && r.data) {
      signupPopup.success("account_created");
      saveSession(r.data);
      const first = r.data.user.name.split(" ")[0];
      if (r.data.verifyCodeSentTo) {
        // Code already in their inbox: step 2 here (verify or skip). If they skip, the reminder card
        // opens straight at the code box later.
        window.sessionStorage.removeItem("awasio_verify_bar_dismissed");
        rememberVerifyCodeSent(r.data.verifyCodeSentTo);
        setEmail(r.data.verifyCodeSentTo);
        setCodeSentTo(r.data.verifyCodeSentTo);
        setOtp("");
        setVerifyReason("PROMPT");
        setJustSignedUp(true);
        setMode("verify");
        return;
      }
      if (r.data.isNewUser) {
        toast.success(`Welcome, ${first}! ${r.data.user.credits ?? 0} free credits added.`);
      }
      return finish(true);
    }
    if (r.code === "ACCOUNT_EXISTS" || r.code === "EMAIL_EXISTS") {
      signupPopup.success("account_exists");
      setMode("login");
      setLoginPassword("");
      setError(null);
      if (r.code === "EMAIL_EXISTS") setMobile(email.trim());
      return;
    }
    fail(r.message || "Couldn't create your account. Please try again.");
  };

  // ---- login (number / email already registered) ----
  const submitLogin = async () => {
    setError(null);
    const loginId = mobile.includes("@") ? mobile.trim() : normaliseMobile(mobile, country) || mobile.trim();
    if (!loginPassword) return fail("Enter your password.");
    setBusy(true);
    const r = await post<Session>(API_ENDPOINTS.auth.login, { loginId, password: loginPassword });
    setBusy(false);
    if (r.ok && r.data) {
      signupPopup.success("logged_in");
      saveSession(r.data);
      if (mustVerify() && r.data.user.pendingVerification) {
        // An account that never entered its code: still needed before the listing can be posted.
        setEmail(r.data.user.email || "");
        setCodeSentTo(null);
        setOtp("");
        setJustSignedUp(true);
        setMode("verify");
        return;
      }
      return finish(true);
    }
    setNoPassword(r.code === "PASSWORD_NOT_SET");
    fail(r.message || "Wrong password. Try again or reset it.");
  };

  // ---- verify ----
  /** Verified away from the form (reminder card, profile, a contact): on to the listing that waited for it. */
  const verified = () => {
    signupPopup.success("verified");
    finish(true);
    const waiting = ownWaitingListing();
    if (!waiting || waiting.path.split("?")[0] === window.location.pathname) return; // the form itself posts it
    if (verifyReason === "PROMPT" && !justSignedUp) return router.push(waiting.path);
    toast.info("Your listing is ready to post.", { action: { label: "Post it", onClick: () => router.push(waiting.path) }, duration: 10_000 });
  };

  // The code was entered in another tab: this one carries on too.
  useEffect(() => {
    if (!open || mode !== "verify") return;
    const onStorage = (e: StorageEvent) => {
      if (e.key !== APP_CONFIG.AUTH.USER_KEY || !e.newValue) return;
      const u = storedUser();
      if (u?.id && !u.pendingVerification) finish(true);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [open, mode, finish]);

  /** Verified elsewhere (another device or tab): drop the stale "pending" mark kept in this browser. */
  const alreadyVerified = () => {
    window.localStorage.setItem(APP_CONFIG.AUTH.USER_KEY, JSON.stringify({ ...storedUser(), pendingVerification: false }));
    window.dispatchEvent(new Event("auth-change"));
    verified();
  };

  const sendCode = async () => {
    setError(null);
    const e = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return fail("Enter a valid email.");
    setBusy(true);
    const r = await post<{ email: string }>(API_ENDPOINTS.auth.verifyAccountSendCode, { email: e });
    setBusy(false);
    if (r.ok) {
      signupPopup.success("code_sent");
      setCodeSentTo(e);
      rememberVerifyCodeSent(e);
      setOtp("");
      return;
    }
    if (r.code === "ALREADY_VERIFIED") return alreadyVerified();
    fail(r.message || "Couldn't send the code. Please try again.");
  };

  const confirmVerify = async () => {
    setError(null);
    if (!/^\d{6}$/.test(otp.trim())) return fail("Enter the 6-digit code from your email.");
    setBusy(true);
    const r = await post<{ creditsAdded: number; user: SessionUser }>(API_ENDPOINTS.auth.verifyAccountConfirm, {
      email: codeSentTo,
      otp: otp.trim(),
    });
    setBusy(false);
    if (r.ok && r.data) {
      forgetVerifyCodeSent();
      window.localStorage.setItem(APP_CONFIG.AUTH.USER_KEY, JSON.stringify({ ...storedUser(), ...r.data.user }));
      window.dispatchEvent(new Event("auth-change"));
      toast.success(r.data.creditsAdded ? `Account verified. ${r.data.creditsAdded} free credits added!` : "Account verified.");
      return verified();
    }
    if (r.code === "ALREADY_VERIFIED") return alreadyVerified();
    // A wrong code is cancelled on the server: ask for a new one.
    if (/new (one|code)/i.test(r.message || "")) setCodeSentTo(null);
    fail(r.message || "Couldn't verify. Please try again.");
  };

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || Date.now() - openedAtRef.current < IGNORE_TAPS_MS) return;
    signupPopup.submit();
    if (mode === "signup") void submitSignup();
    else if (mode === "login") void submitLogin();
    else if (codeSentTo) void confirmVerify();
    else void sendCode();
  };

  /** "Next" on the phone keyboard goes to the next box; it used to press the button with boxes still empty. */
  const onKeyDown = (e: React.KeyboardEvent<HTMLFormElement>) => {
    const field = (e.target as HTMLElement).dataset?.field as PopupField | undefined;
    if (e.key !== "Enter" || mode !== "signup" || !field) return;
    const next = SIGNUP_BOXES[SIGNUP_BOXES.indexOf(field) + 1];
    if (!next) return; // the last box: post
    e.preventDefault();
    formRef.current?.querySelector<HTMLInputElement>(`[data-field="${next}"]`)?.focus();
  };

  const returnTo = encodeURIComponent(pathname || "/");
  const submitLabel =
    mode === "signup"
      ? forListing
        ? ready ? "Post my listing" : "Create account & continue"
        : "Show contact"
      : mode === "login"
        ? forListing
          ? ready ? "Log in & post my listing" : "Log in & continue"
          : "Log in & show contact"
        : codeSentTo
          ? (justSignedUp && mustVerify()) || verifyReason === "LISTING"
            ? "Verify & post my listing"
            : forListing || verifyReason === "ACTION"
            ? "Verify & continue"
            : `Verify & get ${totalText} credits`
          : "Send code";

  return (
    <KeyboardSafeSheet open={open} onClose={() => endedBy("closed", justSignedUp && !mustVerify())} label={mode === "verify" ? "Verify your account" : forListing ? "Sign up to post your listing" : "Sign up to view contact"}>
      <form
        ref={formRef}
        onSubmit={onSubmit}
        onKeyDown={onKeyDown}
        onInput={(e) => {
          const field = (e.target as HTMLElement).dataset?.field;
          signupPopup.typing(field);
          clearBox(field);
        }}
        noValidate className="space-y-4">
        {/* Header */}
        <div className="flex items-start gap-3 pr-8">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400">
            {mode === "verify" ? <BadgeCheck className="h-5 w-5" /> : mode === "login" ? <LockKeyhole className="h-5 w-5" /> : <Phone className="h-5 w-5" />}
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              {mode === "signup" && (forListing ? (ready ? "Your listing is ready. Where should customers contact you?" : `Sign up free to post ${what}`) : `View ${what}, free`)}
              {mode === "login" && "Welcome back"}
              {mode === "verify" && (justSignedUp ? (mustVerify() ? "Verify your email to post your listing" : "Account created") : verifyReason === "LISTING" ? "Verify your email to post your listing" : "Verify your account")}
            </h2>
            <p className={cn(helpText, "mt-0.5")}>
              {mode === "signup" && (forListing ? (ready ? "This also creates your free account. We'll email you a code to confirm." : "Free account. Your details stay saved.") : "Free account, takes 10 seconds.")}
              {mode === "login" && "This number already has an Awasio account. Enter your password to continue."}
              {mode === "verify" &&
                (justSignedUp
                  ? forListing
                    ? ready
                      ? codeSentTo
                        ? `We sent a 6-digit code to ${codeSentTo}. Enter it and your listing is posted.`
                        : "Send a new code to your email, then your listing is posted."
                      : `We sent a 6-digit code to ${codeSentTo}. Verify now, or later: it's needed before your listing goes live.`
                    : `We sent a 6-digit code to ${codeSentTo}. Verify now to get ${totalText} free credits.`
                  : verifyCopy(totalText)[verifyReason || "PROMPT"])}
            </p>
          </div>
        </div>

        {mode === "signup" && (
          <>
            <label className="block space-y-1.5">
              <span className={fieldLabel}>Full name</span>
              <input {...boxProps("name")} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" enterKeyHint="next" placeholder="e.g. Rahul Sharma" />
              {boxError("name")}
            </label>
            <label className="block space-y-1.5">
              <span className={fieldLabel}>WhatsApp number</span>
              <div className="flex gap-2">
                <Select value={country} onValueChange={(v) => { setCountry(v as CountryCode); clearBox("mobile"); }}>
                  <SelectTrigger aria-label="Country code" className="h-11 w-[6.5rem] shrink-0 rounded-xl text-base sm:text-sm">
                    <SelectValue>
                      {getCountry(country).flag} {getCountry(country).phoneCode}
                    </SelectValue>
                  </SelectTrigger>
                  {/* Above KeyboardSafeSheet (z-[130]); the default z-50 opens behind the popup. */}
                  <SelectContent className="z-[140] max-h-72">
                    {PHONE_COUNTRIES.map((c) => (
                      <SelectItem key={c.code} value={c.code}>
                        {c.flag} {c.name} ({c.phoneCode})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <input
                  {...boxProps("mobile")}
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  inputMode="tel"
                  autoComplete="tel-national"
                  enterKeyHint="next"
                  placeholder={getCountry(country).phoneExample}
                  maxLength={16}
                />
              </div>
              {boxError("mobile")}
              {/* Ask for a real, reachable number: it goes to the owner / builder with the enquiry. */}
              <span className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
                <MessageCircle className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden />
                <span>
                  {forListing
                    ? "Use your own WhatsApp number. People interested in your listing will reach you there."
                    : "Use your own WhatsApp number. The owner or builder can send you photos, the brochure and price details there."}
                </span>
              </span>
            </label>
            <label className="block space-y-1.5">
              <span className={fieldLabel}>
                Email {!forListing && <span className="font-normal text-slate-400">(optional)</span>}
              </span>
              <input {...boxProps("email")} value={email} onChange={(e) => setEmail(e.target.value)} inputMode="email" autoComplete="email" enterKeyHint="next" placeholder="you@example.com" />
              {boxError("email")}
            </label>
            <label className="block space-y-1.5">
              <span className={fieldLabel}>Create password</span>
              <input
                {...boxProps("password")}
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
                enterKeyHint="done"
                placeholder="At least 6 characters"
              />
              {boxError("password")}
            </label>
            {!forListing && (
            <div className="rounded-2xl border border-amber-300 bg-gradient-to-r from-amber-50 to-rose-50 px-3 py-2.5 dark:border-amber-800/70 dark:from-amber-950/40 dark:to-rose-950/30">
              <p className="flex items-center gap-1.5 text-sm font-bold text-amber-900 dark:text-amber-200">
                <Gift className="h-4 w-4 shrink-0" /> Verify your email, get {totalText} free credits
              </p>
              <p className="mt-0.5 text-xs text-amber-800/90 dark:text-amber-300/90">
                Without verifying: {starter} credits, enough for {starterContacts} {starterContacts === 1 ? "contact" : "contacts"}. Limited-time signup offer.
              </p>
            </div>
            )}
          </>
        )}

        {mode === "login" && (
          <>
            <label className="block space-y-1.5">
              <span className={fieldLabel}>Mobile or email</span>
              <input data-field="mobile" className={input} value={mobile} onChange={(e) => setMobile(e.target.value)} autoComplete="username" />
            </label>
            <label className="block space-y-1.5">
              <span className={fieldLabel}>Password</span>
              <input data-field="password" className={input} type="password" value={loginPassword} onChange={(e) => setLoginPassword(e.target.value)} autoComplete="current-password" enterKeyHint="go" autoFocus />
            </label>
            <div className="flex items-center justify-between text-xs">
              <Link href={`/login?mode=forgot&redirect=${returnTo}`} className="font-semibold text-rose-600 hover:underline dark:text-rose-400" onClick={() => endedBy("forgot_password")}>
                Forgot password?
              </Link>
              <button type="button" className="font-semibold text-slate-500 hover:underline" onClick={() => { setMode("signup"); setError(null); setNoPassword(false); if (mobile.includes("@")) setMobile(""); }}>
                Use a different number
              </button>
            </div>
          </>
        )}

        {mode === "verify" && (
          <>
            {!justSignedUp && verifyReason !== "LISTING" && (
            <div className="flex items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
              <Gift className="h-4 w-4 shrink-0" /> Get {extraText} more free credits when you verify
            </div>
            )}
            <label className="block space-y-1.5">
              <span className={fieldLabel}>Email</span>
              <input
                data-field="email"
                className={input}
                value={email}
                onChange={(e) => { setEmail(e.target.value); if (codeSentTo) setCodeSentTo(null); }}
                inputMode="email"
                autoComplete="email"
                placeholder="you@example.com"
              />
            </label>
            {codeSentTo && (
              <>
                <label className="block space-y-1.5">
                  <span className={fieldLabel}>6-digit code</span>
                  <input
                    data-field="code"
                    className={cn(input, "tracking-[0.4em]")}
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    placeholder="••••••"
                    autoFocus
                  />
                  <span className={helpText}>
                    Sent to {codeSentTo}.{" "}
                    <button type="button" className="font-semibold text-rose-600 hover:underline dark:text-rose-400" onClick={() => void sendCode()} disabled={busy}>
                      Resend
                    </button>
                  </span>
                </label>
              </>
            )}
          </>
        )}

        {error && <p className={errorText} role="alert">{error}</p>}
        {mode === "login" && noPassword && (
          <Link
            href={`/login?mode=forgot&redirect=${returnTo}`}
            onClick={() => endedBy("forgot_password")}
            className="flex h-11 w-full items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-sm font-bold text-rose-700 hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
          >
            Set a password with your email
          </Link>
        )}

        <Button type="submit" disabled={busy} className="h-12 w-full rounded-xl bg-rose-600 text-base font-bold text-white hover:bg-rose-700 dark:bg-rose-600 dark:hover:bg-rose-700">
          {busy && <Loader2 className="h-4 w-4 animate-spin" />}
          {submitLabel}
        </Button>

        {mode === "signup" && (
          <p className="text-center text-xs text-slate-500 dark:text-slate-400">
            Already have an account?{" "}
            <button type="button" className="font-semibold text-rose-600 hover:underline dark:text-rose-400" onClick={() => { setMode("login"); setError(null); setBoxErrors({}); }}>
              Log in
            </button>
            <br />
            By continuing you agree to the{" "}
            <Link href="/terms" className="underline" onClick={() => endedBy("opened_terms")}>Terms</Link>
            {forListing ? "." : " and to be contacted about listings you view."}
          </p>
        )}
        {mode === "verify" &&
          (justSignedUp && !mustVerify() ? (
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              className="h-11 w-full rounded-xl text-sm font-semibold"
              onClick={() => {
                toast.success(
                  forListing
                    ? "Account created. Verify your email before publishing; the code is in your inbox."
                    : `${starter} free credits added. Verify any time from the reminder to get the rest.`,
                );
                endedBy("skipped", true);
              }}
            >
              {forListing ? "Skip for now, verify before publishing" : `Skip, continue with ${starter} credits`}
            </Button>
          ) : (
            <button type="button" className="block w-full text-center text-xs font-semibold text-slate-500 hover:underline" onClick={() => endedBy("closed")}>
              Later
            </button>
          ))}
      </form>
    </KeyboardSafeSheet>
  );
}
