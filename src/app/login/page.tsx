"use client";

import { formatMoney, formatMoneyShort } from "@/lib/money";
import { useCountry } from "@/lib/country/useCountry";
import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Phone,
  KeyRound,
  Loader2,
  ShieldCheck,
  ArrowRight,
  Edit3,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Lock,
  Building2,
  Home,
  Users,
  Star,
  Check,
  Mail,
  Smartphone,
  MapPin,
  LogIn,
  UserPlus,
} from "lucide-react";

import { toast } from "sonner";
import { getApiErrorMessage } from "@/lib/api/apiErrorMessage";
import { safeRedirectPath } from "@/lib/auth/loginRedirect";
import { APP_CONFIG } from "@/constants/app-config";
import {
  useRequestOtpMutation,
  useVerifyOtpMutation,
  useUpdateProfileMutation,
  useLoginWithPasswordMutation,
  useSendSignupOtpMutation,
  useSignupMutation,
  useForgotPasswordMutation,
  useResetPasswordMutation,
} from "@/features/auth/api";
import { ProfileCompletion } from "./ProfileCompletion";
import { ThemeToggle } from "@/components/common/ThemeToggle";
import { BrandLogo } from "@/components/common/BrandLogo";
import { BackButton } from "@/components/common/BackButton";
import { registerBackHandler } from "@/lib/navigation/backNavigation";
import { PhoneInput } from "@/components/common/PhoneInput";
import { displayMobile, isValidPhone, toStoredMobile } from "@/lib/money";
import { getCountry, isDefaultCountry } from "@/config/countries";
import { getSelectedCountry } from "@/lib/country/countryStore";

// 6-digit split OTP input component with auto-focus & paste support
function SplitOtpInput({
  value,
  onChange,
  onComplete,
  disabled,
}: {
  value: string;
  onChange: (val: string) => void;
  onComplete?: (val: string) => void;
  disabled?: boolean;
}) {
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = useMemo(() => {
    const arr = value.split("").slice(0, 6);
    while (arr.length < 6) arr.push("");
    return arr;
  }, [value]);

  function handleChange(index: number, val: string) {
    const cleaned = val.replace(/\D/g, "");
    if (!cleaned) {
      const newDigits = [...digits];
      newDigits[index] = "";
      const newVal = newDigits.join("");
      onChange(newVal);
      return;
    }

    // If user pasted or typed multiple digits
    if (cleaned.length > 1) {
      const slice = cleaned.slice(0, 6);
      onChange(slice);
      if (slice.length === 6 && onComplete) onComplete(slice);
      const nextFocus = Math.min(slice.length, 5);
      inputRefs.current[nextFocus]?.focus();
      return;
    }

    const newDigits = [...digits];
    newDigits[index] = cleaned[0];
    const newVal = newDigits.join("");
    onChange(newVal);

    if (index < 5 && cleaned[0]) {
      inputRefs.current[index + 1]?.focus();
    }
    if (newVal.length === 6 && onComplete) {
      onComplete(newVal);
    }
  }

  function handleKeyDown(index: number, e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Backspace" && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowLeft" && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  }

  function handlePaste(e: React.ClipboardEvent<HTMLInputElement>) {
    e.preventDefault();
    const pastedData = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (pastedData) {
      onChange(pastedData);
      if (pastedData.length === 6 && onComplete) onComplete(pastedData);
      const focusIndex = Math.min(pastedData.length, 5);
      inputRefs.current[focusIndex]?.focus();
    }
  }

  return (
    <div className="flex items-center justify-between gap-2 sm:gap-3 my-2">
      {[0, 1, 2, 3, 4, 5].map((idx) => {
        const isFilled = Boolean(digits[idx]);
        return (
          <input
            key={idx}
            ref={(el) => {
              inputRefs.current[idx] = el;
            }}
            type="tel"
            inputMode="numeric"
            maxLength={1}
            disabled={disabled}
            value={digits[idx] || ""}
            onChange={(e) => handleChange(idx, e.target.value)}
            onKeyDown={(e) => handleKeyDown(idx, e)}
            onPaste={handlePaste}
            autoFocus={idx === 0}
            className={`h-12 w-11 sm:h-14 sm:w-13 text-center text-xl sm:text-2xl font-black rounded-2xl border-2 transition-all outline-none ${
              isFilled
                ? "border-emerald-500 bg-emerald-50/60 text-emerald-950 shadow-sm"
                : "border-slate-200 bg-slate-50/50 text-slate-900 focus:border-rose-500 focus:bg-white focus:ring-4 focus:ring-rose-500/10"
            } disabled:opacity-50`}
          />
        );
      })}
    </div>
  );
}

/** Inline, persistent form error (toasts vanish after a few seconds and were easy to miss). */
function AuthFormError({ message, onSignInInstead }: { message: string | null; onSignInInstead?: () => void }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      aria-live="assertive"
      className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
    >
      <span className="min-w-0 flex-1">{message}</span>
      {onSignInInstead && (
        <button type="button" onClick={onSignInInstead} className="shrink-0 font-semibold underline underline-offset-2">
          Sign in instead
        </button>
      )}
    </div>
  );
}

function LoginContent() {
  const loginCountry = useCountry();
  const year = new Date().getFullYear();
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTo = safeRedirectPath(searchParams.get("redirect"));
  const [redirectingSession, setRedirectingSession] = useState(false);

  // Form states
  const [mobile, setMobile] = useState("");
  // Country code for the mobile field; starts at the portal country (header switcher).
  const [mobileCountry, setMobileCountry] = useState("IN");
  useEffect(() => {
    setMobileCountry(getSelectedCountry());
  }, []);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [isSignup, setIsSignup] = useState(false);
  const [signupStep, setSignupStep] = useState<"details" | "verify_email">("details");
  const [signupOtp, setSignupOtp] = useState("");
  const [signupResendCountdown, setSignupResendCountdown] = useState(0);
  const [referralCode, setReferralCode] = useState<string>("");
  const [otpInput, setOtpInput] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [otpRequested, setOtpRequested] = useState(false);
  const [attemptsLeft, setAttemptsLeft] = useState(3);
  const [resendCountdown, setResendCountdown] = useState(0);

  // Mobile OTP login disabled due to carrier SMS costs; password sign-in is standard
  const [authMode] = useState<"password">("password");
  const [loginId, setLoginId] = useState("");
  // Only digits typed so far -> it's a mobile number (an email always has letters/@).
  const isMobileLoginId = /^\d+$/.test(loginId);

  // Profile completion states
  const [needsProfile, setNeedsProfile] = useState(false);
  const [profileName, setProfileName] = useState("");
  const [profileEmail, setProfileEmail] = useState("");
  const [profileMessage, setProfileMessage] = useState<string | null>(null);

  // Forgot password flow states
  const [isForgotPassword, setIsForgotPassword] = useState(false);
  const [forgotStep, setForgotStep] = useState<"enter_email" | "reset_password">("enter_email");
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotOtp, setForgotOtp] = useState("");
  // Set when "forgot password" finds no account for the email: offer to sign up instead.
  const [forgotNoAccount, setForgotNoAccount] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [forgotResendCountdown, setForgotResendCountdown] = useState(0);

  // API mutations
  const [requestOtp, { isLoading: sendingOtp }] = useRequestOtpMutation();
  const [verifyOtp, { isLoading: verifyingOtp }] = useVerifyOtpMutation();
  const [updateProfile, { isLoading: updatingProfile }] = useUpdateProfileMutation();
  const [loginWithPassword, { isLoading: loggingIn }] = useLoginWithPasswordMutation();
  const [sendSignupOtp, { isLoading: sendingSignupOtp }] = useSendSignupOtpMutation();
  const [signupUser, { isLoading: signingUp }] = useSignupMutation();
  const [forgotPassword, { isLoading: sendingForgotOtp }] = useForgotPasswordMutation();
  const [resetPassword, { isLoading: resettingPassword }] = useResetPasswordMutation();

  // Helper to handle tokens & session
  function handleAuthSuccess(tokens: any) {
    if (tokens?.accessToken) localStorage.setItem(APP_CONFIG.AUTH.TOKEN_KEY, tokens.accessToken);
    if (tokens?.refreshToken) localStorage.setItem(APP_CONFIG.AUTH.REFRESH_TOKEN_KEY, tokens.refreshToken);
    if (tokens?.user) localStorage.setItem(APP_CONFIG.AUTH.USER_KEY, JSON.stringify(tokens.user));

    window.dispatchEvent(new Event("auth-change"));
    setSuccessMessage("Authentication successful! Redirecting...");
    window.location.assign(redirectTo || "/");
  }

  // Check if session already exists
  useEffect(() => {
    const token = typeof window !== "undefined" ? localStorage.getItem(APP_CONFIG.AUTH.TOKEN_KEY) : null;
    if (token) {
      setRedirectingSession(true);
      window.location.assign(redirectTo || "/");
    } else {
      setRedirectingSession(false);
    }
  }, [redirectTo, router]);

  // Sync tab/mode and email from query parameters
  useEffect(() => {
    const emailParam = searchParams.get("email");
    if (emailParam) {
      const cleanEmail = emailParam.trim();
      setLoginId(cleanEmail);
      setEmail(cleanEmail);
    }
    const mode = searchParams.get("mode") || searchParams.get("tab");
    if (mode === "forgot" || mode === "reset") {
      setIsForgotPassword(true);
      setIsSignup(false);
    } else if (mode === "signup" || mode === "register") {
      setIsSignup(true);
      setIsForgotPassword(false);
    } else if (mode === "password" || mode === "login") {
      setIsSignup(false);
      setIsForgotPassword(false);
    }

    // Capture referral code from URL or persisted localStorage
    const refParam = searchParams.get("ref");
    if (refParam) {
      const cleanRef = refParam.trim().toUpperCase();
      setReferralCode(cleanRef);
      try {
        localStorage.setItem("awasio_referral_code", cleanRef);
      } catch {}
    } else if (typeof window !== "undefined") {
      try {
        const stored = localStorage.getItem("awasio_referral_code");
        if (stored) setReferralCode(stored.trim().toUpperCase());
      } catch {}
    }
  }, [searchParams]);

  // Handle sub-step back navigation for forgot password & signup flows in Expo / browser
  useEffect(() => {
    if (isForgotPassword) {
      return registerBackHandler(() => {
        if (forgotStep === "reset_password") {
          setForgotStep("enter_email");
        } else {
          setIsForgotPassword(false);
        }
        return true;
      });
    }

    if (isSignup) {
      return registerBackHandler(() => {
        if (signupStep === "verify_email") {
          setSignupStep("details");
        } else {
          setIsSignup(false);
        }
        return true;
      });
    }
  }, [isForgotPassword, forgotStep, isSignup, signupStep]);

  // Resend OTP countdown timer
  useEffect(() => {
    if (resendCountdown > 0) {
      const timer = setTimeout(() => setResendCountdown((prev) => prev - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [resendCountdown]);

  // Forgot password OTP countdown timer
  useEffect(() => {
    if (forgotResendCountdown > 0) {
      const timer = setTimeout(() => setForgotResendCountdown((prev) => prev - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [forgotResendCountdown]);

  // Signup OTP countdown timer
  useEffect(() => {
    if (signupResendCountdown > 0) {
      const timer = setTimeout(() => setSignupResendCountdown((prev) => prev - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [signupResendCountdown]);

  async function handleSendForgotOtp(e?: React.FormEvent) {
    if (e) e.preventDefault();
    const cleanEmail = forgotEmail.trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!cleanEmail || !emailRegex.test(cleanEmail)) {
      toast.error("Please enter a valid email address.");
      return;
    }

    try {
      const res = await forgotPassword({ email: cleanEmail }).unwrap();
      toast.success(res.message || `Verification OTP sent to ${cleanEmail}`);
      setForgotStep("reset_password");
      setForgotOtp("");
      setForgotResendCountdown(60);
      setForgotNoAccount(false);
    } catch (err: any) {
      // Toast notification is automatically shown by baseQueryWithReauth
      const msg = String(err?.data?.message ?? err?.message ?? "");
      if (/no account found/i.test(msg)) setForgotNoAccount(true);
    }
  }

  async function handleResetPasswordSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleanEmail = forgotEmail.trim().toLowerCase();
    const cleanOtp = forgotOtp.trim();

    if (!cleanOtp || cleanOtp.length !== 6) {
      toast.error("Please enter the complete 6-digit OTP code sent to your email.");
      return;
    }

    if (!newPassword || newPassword.length < 6) {
      toast.error("New password must be at least 6 characters long.");
      return;
    }

    if (newPassword !== confirmPassword) {
      toast.error("Passwords do not match. Please verify.");
      return;
    }

    try {
      const res = await resetPassword({
        email: cleanEmail,
        otp: cleanOtp,
        newPassword,
      }).unwrap();
      toast.success(res.message || "Password reset successfully! Please sign in with your new password.");
      // Reset forgot password state and switch back to password sign-in
      setIsForgotPassword(false);
      setForgotStep("enter_email");
      setForgotOtp("");
      setNewPassword("");
      setConfirmPassword("");
      setLoginId(cleanEmail);
      setPassword("");
    } catch (err: any) {
      // Toast notification is automatically shown by baseQueryWithReauth
    }
  }

  const validMobile = useMemo(() => isValidPhone(mobile, mobileCountry), [mobile, mobileCountry]);
  /** Value saved in User.mobileNumber: 10 digits for India, "+<code><number>" elsewhere. */
  const storedMobile = useMemo(() => toStoredMobile(mobile, mobileCountry), [mobile, mobileCountry]);

  // Step indicator state
  const currentStep = needsProfile ? 3 : otpRequested ? 2 : 1;

  async function handleSendOtp(e?: React.FormEvent) {
    if (e) e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!validMobile) {
      setErrorMessage(`Please enter a valid ${getCountry(mobileCountry).name} mobile number.`);
      return;
    }

    const cleanMobile = storedMobile;
    try {
      await requestOtp({ mobileNumber: cleanMobile }).unwrap();
      setOtpRequested(true);
      setAttemptsLeft(3);
      setOtpInput("");
      setResendCountdown(30);
      setSuccessMessage("OTP sent successfully to " + displayMobile(cleanMobile));
    } catch (err: any) {
      setErrorMessage(err?.data?.message || err?.message || "Unable to send OTP right now. Please try again.");
    }
  }

  async function handleVerifyOtp(e?: React.FormEvent, customOtp?: string) {
    if (e) e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const cleanMobile = storedMobile;
    const cleanOtp = (customOtp || otpInput).trim();

    if (!/^\d{6}$/.test(cleanOtp)) {
      setErrorMessage("Please enter the complete 6-digit OTP code.");
      return;
    }

    try {
      const tokens = await verifyOtp({ mobileNumber: cleanMobile, otp: cleanOtp }).unwrap();
      const userObj = tokens?.user as any;

      if (tokens?.accessToken) localStorage.setItem(APP_CONFIG.AUTH.TOKEN_KEY, tokens.accessToken);
      if (tokens?.refreshToken) localStorage.setItem(APP_CONFIG.AUTH.REFRESH_TOKEN_KEY, tokens.refreshToken);
      if (tokens?.user) localStorage.setItem(APP_CONFIG.AUTH.USER_KEY, JSON.stringify(tokens.user));

      // Dispatch auth change event for headers/listeners
      window.dispatchEvent(new Event("auth-change"));

      const isNew = Boolean(tokens?.isNewUser);
      if (isNew) {
        setNeedsProfile(true);
        setProfileName(userObj?.name ?? "");
        setProfileEmail(userObj?.email ?? "");
        setSuccessMessage("Mobile verified! Complete your profile to continue.");
      } else {
        setSuccessMessage("Authentication successful! Redirecting...");
        window.location.assign(redirectTo || "/");
      }
    } catch (err: any) {
      setAttemptsLeft((prev) => Math.max(0, prev - 1));
      setErrorMessage(err?.data?.message || err?.message || "Invalid OTP code. Please verify and try again.");
    }
  }

  async function handleSendSignupEmailOtp(e?: React.FormEvent) {
    if (e) e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const mobileRegex = /^[0-9]{10}$/;

    if (!fullName.trim()) {
      setErrorMessage("Please enter your full name.");
      return;
    }
    if (!emailRegex.test(email.trim())) {
      setErrorMessage("Please enter a valid email address.");
      return;
    }
    const cleanMobile = storedMobile;
    if (!cleanMobile) {
      setErrorMessage(`Please enter a valid ${getCountry(mobileCountry).name} mobile number.`);
      return;
    }
    if (password.length < 6) {
      setErrorMessage("Password must be at least 6 characters long.");
      return;
    }

    try {
      const res = await sendSignupOtp({
        name: fullName.trim(),
        email: email.trim(),
        mobileNumber: cleanMobile,
      }).unwrap();
      toast.success(res.message || `Verification code sent to ${email.trim()}`);
      setSignupStep("verify_email");
      setSignupOtp("");
      setSignupResendCountdown(60);
    } catch (err: unknown) {
      setErrorMessage(getApiErrorMessage(err, "Could not send the verification code. Please try again."));
    }
  }

  async function handleCompleteSignup(e: React.FormEvent) {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const cleanOtp = signupOtp.trim();
    if (!cleanOtp || cleanOtp.length !== 6) {
      setErrorMessage("Please enter the complete 6-digit verification code sent to your email.");
      return;
    }

    const cleanMobile = storedMobile;
    const storedRef = typeof window !== "undefined" ? localStorage.getItem("awasio_referral_code") : null;
    const activeRef = referralCode || searchParams.get("ref") || storedRef || undefined;
    try {
      const tokens = await signupUser({
        name: fullName.trim(),
        email: email.trim(),
        mobileNumber: cleanMobile,
        password,
        otp: cleanOtp,
        referralCode: activeRef?.trim() || undefined,
      }).unwrap();
      try {
        localStorage.removeItem("awasio_referral_code");
      } catch {}
      handleAuthSuccess(tokens);
    } catch (err: unknown) {
      setErrorMessage(getApiErrorMessage(err, "Could not create your account. Please try again."));
    }
  }

  async function handlePasswordSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (isSignup) {
      return handleSendSignupEmailOtp(e);
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    // Mobile: 10 digits (India), a local number of another supported country, or "+<code>…".
    const mobileRegex = /^\+?[0-9]{9,15}$/;

    const cleanLoginId = loginId.trim();
      const isEmail = emailRegex.test(cleanLoginId);
      const isMobile = mobileRegex.test(cleanLoginId.replace(/[^\d+]/g, ""));

      if (!isEmail && !isMobile) {
        setErrorMessage("Please enter a valid email address or mobile number.");
        return;
      }
      if (password.length < 6) {
        setErrorMessage("Password must be at least 6 characters long.");
        return;
      }

      try {
        const tokens = await loginWithPassword({
          loginId: isEmail
            ? cleanLoginId
            : toStoredMobile(cleanLoginId, mobileCountry) || cleanLoginId.replace(/[^\d+]/g, ""),
          password,
        }).unwrap();
        handleAuthSuccess(tokens);
      } catch (err: any) {
        const message = getApiErrorMessage(err, "Invalid credentials. Please verify and try again.");
        // Unknown email / mobile: they meant to sign up (e.g. "List your hotel" → login). Move them to
        // sign-up with what they typed already filled in, instead of leaving them at a dead end.
        if (/no account found/i.test(message)) {
          if (isEmail) {
            setEmail(cleanLoginId);
          } else {
            let digits = cleanLoginId.replace(/\D/g, "");
            // Bare numbers are stored without the code in the default country (India: "91" + 10 digits -> 10 digits).
            const home = getCountry(mobileCountry);
            const homeCode = home.phoneCode.replace("+", "");
            if (isDefaultCountry(mobileCountry) && digits.length === homeCode.length + home.phoneDigits && digits.startsWith(homeCode)) digits = digits.slice(homeCode.length);
            setMobile(digits);
          }
          setSignupStep("details");
          setIsSignup(true);
          setSuccessMessage(
            `No account found with this ${isEmail ? "email" : "mobile number"}. Create one now — just add the remaining details below.`,
          );
          return;
        }
        setErrorMessage(message);
      }
    }

  async function handleCompleteProfile(e: React.FormEvent) {
    e.preventDefault();
    setProfileMessage(null);

    if (!profileName.trim() || !profileEmail.trim()) {
      setProfileMessage("Please enter your full name and valid email address.");
      return;
    }

    try {
      const res = await updateProfile({ name: profileName.trim(), email: profileEmail.trim() }).unwrap();
      if (res?.user) localStorage.setItem(APP_CONFIG.AUTH.USER_KEY, JSON.stringify(res.user));
      window.dispatchEvent(new Event("auth-change"));
      window.location.assign(redirectTo || "/");
    } catch (err: any) {
      setProfileMessage(err?.data?.message || err?.message || "Unable to save profile right now.");
    }
  }

  if (redirectingSession) {
    return (
      <div className="flex min-h-svh items-center justify-center bg-slate-50 text-slate-500">
        <Loader2 className="h-6 w-6 animate-spin text-rose-600" />
      </div>
    );
  }

  return (
    <div className="min-h-svh bg-gradient-to-br from-rose-50/50 via-white to-amber-50/40 text-slate-900 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 dark:text-slate-100 flex flex-col justify-between transition-colors duration-150">
      {/* Main Container */}
      <main className="flex-1 lg:grid lg:grid-cols-[1.1fr_0.9fr]">
        {/* Left Column: Interactive Login/Auth Card */}
        <section className="flex items-center justify-center p-3 sm:p-8 lg:p-12">
          <div className="w-full max-w-md rounded-3xl border border-slate-200/80 bg-white/95 p-5 sm:p-8 shadow-[0_24px_70px_-20px_rgba(15,23,42,0.12)] backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/95 dark:shadow-black/60">
            {/* Top Navigation & Brand Header */}
            <div className="mb-4 flex items-center justify-between">
              <BackButton fallbackHref={redirectTo || "/"} label="Back" variant="ghost" size="sm" />
              <div className="flex items-center gap-2">
                <ThemeToggle compact />
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[11px] font-bold text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  OTP Secure
                </span>
              </div>
            </div>

            <div className="mb-4 sm:mb-6">
              <BrandLogo size="md" showTagline taglineText="Verified Real Estate" />
            </div>





            {redirectTo.includes("/dashboard/organization/invitations") && (
              <div className="mb-4 flex items-start gap-2.5 rounded-2xl border border-sky-200 bg-sky-50/90 p-3.5 text-xs text-sky-900 dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-200 animate-in fade-in slide-in-from-top-1">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
                <div>
                  <p className="font-bold">Team Invitation Pending</p>
                  <p className="mt-0.5 text-[11px] text-sky-700 dark:text-sky-300">
                    Sign in or create your account{email ? ` with ${email}` : ""} to accept your organization workspace invite.
                  </p>
                </div>
              </div>
            )}

            {successMessage && (
              <div className="mb-4 flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50/90 p-3.5 text-xs text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200 animate-in fade-in slide-in-from-top-1">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span>{successMessage}</span>
              </div>
            )}

            {!needsProfile ? (
              isForgotPassword ? (
                /* FORGOT PASSWORD FLOW */
                <div className="animate-in fade-in zoom-in-95 duration-200">
                  <div className="flex items-center justify-between mb-2">
                    <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-950 dark:text-white">
                      {forgotStep === "enter_email" ? "Reset Password" : "Set New Password"}
                    </h1>
                    <button
                      type="button"
                      onClick={() => {
                        setIsForgotPassword(false);
                        setForgotStep("enter_email");
                      }}
                      className="text-xs font-bold text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                    >
                      Back to Sign In
                    </button>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mb-5">
                    {forgotStep === "enter_email"
                      ? "Enter your registered email address to receive a 6-digit verification code."
                      : `Enter the 6-digit code sent to ${forgotEmail} and choose a new password.`}
                  </p>

                  {forgotStep === "enter_email" ? (
                    <form onSubmit={handleSendForgotOtp} className="space-y-4">
                      <div>
                        <label htmlFor="forgotEmail" className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                          Email Address
                        </label>
                        <div className="relative">
                          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">
                            <Mail className="h-4 w-4" />
                          </span>
                          <input
                            id="forgotEmail"
                            type="email"
                            className="h-12 w-full rounded-2xl border border-slate-200 bg-white pl-11 pr-4 text-sm font-medium text-slate-900 dark:border-slate-800 dark:bg-slate-950 dark:text-white outline-none transition focus:border-rose-500 focus:ring-4 focus:ring-rose-500/10"
                            placeholder="you@example.com"
                            value={forgotEmail}
                            onChange={(e) => {
                              setForgotEmail(e.target.value);
                              setForgotNoAccount(false);
                            }}
                            required
                            autoFocus
                          />
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={sendingForgotOtp || !forgotEmail.trim()}
                        className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-rose-600 px-5 py-3.5 text-xs font-bold text-white shadow-lg shadow-rose-600/20 transition hover:bg-rose-700 hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {sendingForgotOtp ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            <span>Sending Verification Code...</span>
                          </>
                        ) : (
                          <>
                            <span>Send Verification Code</span>
                            <ArrowRight className="h-4 w-4" />
                          </>
                        )}
                      </button>

                      {forgotNoAccount && (
                        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200">
                          <p className="font-semibold">No Awasio account uses {forgotEmail.trim()}.</p>
                          <p className="mt-1">New here? Create a free account. If you signed up with your mobile number, log in with that number and your password.</p>
                          <div className="mt-3 flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setEmail(forgotEmail.trim().toLowerCase());
                                setForgotNoAccount(false);
                                setIsForgotPassword(false);
                                setIsSignup(true);
                                setSignupStep("details");
                              }}
                              className="rounded-xl bg-rose-600 px-4 py-2 font-bold text-white hover:bg-rose-700"
                            >
                              Create account
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setForgotNoAccount(false);
                                setIsForgotPassword(false);
                                setIsSignup(false);
                              }}
                              className="rounded-xl border border-amber-300 px-4 py-2 font-bold hover:bg-amber-100 dark:border-amber-800 dark:hover:bg-amber-900/40"
                            >
                              Log in with mobile
                            </button>
                          </div>
                        </div>
                      )}
                    </form>
                  ) : (
                    <form onSubmit={handleResetPasswordSubmit} className="space-y-4">
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                            6-Digit Verification Code
                          </label>
                          <button
                            type="button"
                            onClick={() => setForgotStep("enter_email")}
                            className="text-[11px] font-bold text-rose-600 hover:underline dark:text-rose-400"
                          >
                            Change Email
                          </button>
                        </div>
                        <SplitOtpInput
                          value={forgotOtp}
                          onChange={setForgotOtp}
                          disabled={resettingPassword}
                        />
                      </div>

                      <div>
                        <label htmlFor="newPassword" className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                          New Password
                        </label>
                        <div className="relative">
                          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">
                            <KeyRound className="h-4 w-4" />
                          </span>
                          <input
                            id="newPassword"
                            type="password"
                            className="h-12 w-full rounded-2xl border border-slate-200 bg-white pl-11 pr-4 text-sm font-medium text-slate-900 dark:border-slate-800 dark:bg-slate-950 dark:text-white outline-none transition focus:border-rose-500 focus:ring-4 focus:ring-rose-500/10"
                            placeholder="At least 6 characters"
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            required
                          />
                        </div>
                      </div>

                      <div>
                        <label htmlFor="confirmPassword" className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                          Confirm New Password
                        </label>
                        <div className="relative">
                          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">
                            <KeyRound className="h-4 w-4" />
                          </span>
                          <input
                            id="confirmPassword"
                            type="password"
                            className="h-12 w-full rounded-2xl border border-slate-200 bg-white pl-11 pr-4 text-sm font-medium text-slate-900 dark:border-slate-800 dark:bg-slate-950 dark:text-white outline-none transition focus:border-rose-500 focus:ring-4 focus:ring-rose-500/10"
                            placeholder="Re-enter new password"
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            required
                          />
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={resettingPassword || forgotOtp.length !== 6 || !newPassword || !confirmPassword}
                        className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-5 py-3.5 text-xs font-bold text-white shadow-lg shadow-emerald-600/20 transition hover:bg-emerald-700 hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {resettingPassword ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            <span>Updating Password...</span>
                          </>
                        ) : (
                          <>
                            <span>Set New Password & Sign In</span>
                            <CheckCircle2 className="h-4 w-4" />
                          </>
                        )}
                      </button>

                      <div className="flex items-center justify-between text-xs pt-1">
                        <span className="text-slate-500 dark:text-slate-400">Didn&apos;t receive code?</span>
                        {forgotResendCountdown > 0 ? (
                          <span className="font-semibold text-slate-400">
                            Resend in <strong className="text-slate-600 dark:text-slate-300">{forgotResendCountdown}s</strong>
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={sendingForgotOtp}
                            onClick={() => handleSendForgotOtp()}
                            className="font-bold text-rose-600 dark:text-rose-400 hover:underline disabled:opacity-50"
                          >
                            Resend OTP
                          </button>
                        )}
                      </div>
                    </form>
                  )}

                  <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 pt-5">
                    <Lock className="h-3 w-3 text-slate-400" />
                    <span>Your security is our top priority.</span>
                  </div>
                </div>
              ) : isSignup && signupStep === "verify_email" ? (
                /* SIGNUP EMAIL OTP VERIFICATION FLOW */
                <div className="animate-in fade-in zoom-in-95 duration-200">
                  <div className="flex items-center justify-between mb-2">
                    <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-950 dark:text-white">
                      Verify Your Email
                    </h1>
                    <button
                      type="button"
                      onClick={() => setSignupStep("details")}
                      className="text-xs font-bold text-rose-600 hover:underline dark:text-rose-400"
                    >
                      Change Details
                    </button>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mb-5">
                    We sent a 6-digit verification code to <span className="font-semibold text-slate-900 dark:text-white">{email}</span>. Enter the code below to complete registration.
                  </p>

                  <form onSubmit={handleCompleteSignup} className="space-y-4">
                    <AuthFormError
                      message={errorMessage}
                      onSignInInstead={
                        isSignup && errorMessage && /already exists/i.test(errorMessage)
                          ? () => {
                              setIsSignup(false);
                              setSignupStep("details");
                              setLoginId(email.trim());
                              setErrorMessage(null);
                            }
                          : undefined
                      }
                    />
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                          6-Digit Verification Code
                        </label>
                        <button
                          type="button"
                          onClick={() => setSignupStep("details")}
                          className="text-[11px] font-bold text-rose-600 hover:underline dark:text-rose-400"
                        >
                          Change Details
                        </button>
                      </div>
                      <SplitOtpInput
                        value={signupOtp}
                        onChange={(v) => {
                          setSignupOtp(v);
                          if (errorMessage) setErrorMessage(null);
                        }}
                        disabled={signingUp}
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={signingUp || signupOtp.length !== 6}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-rose-600 px-5 py-3.5 text-xs font-bold text-white shadow-lg shadow-rose-600/20 transition hover:bg-rose-700 hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50 disabled:cursor-not-allowed mt-2"
                    >
                      {signingUp ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span>Creating Account...</span>
                        </>
                      ) : (
                        <>
                          <span>Verify Email & Create Account</span>
                          <CheckCircle2 className="h-4 w-4" />
                        </>
                      )}
                    </button>

                    <div className="flex items-center justify-between text-xs pt-1">
                      <span className="text-slate-500 dark:text-slate-400">Didn&apos;t receive code?</span>
                      {signupResendCountdown > 0 ? (
                        <span className="font-semibold text-slate-400">
                          Resend in <strong className="text-slate-600 dark:text-slate-300">{signupResendCountdown}s</strong>
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={sendingSignupOtp}
                          onClick={() => handleSendSignupEmailOtp()}
                          className="font-bold text-rose-600 dark:text-rose-400 hover:underline disabled:opacity-50"
                        >
                          Resend Code
                        </button>
                      )}
                    </div>

                    <div className="mt-4 space-y-2 text-center">
                      <p className="text-xs text-slate-500 dark:text-slate-400">Already have an account?</p>
                      <button
                        type="button"
                        onClick={() => {
                          setIsSignup(false);
                          setSignupStep("details");
                          setSignupOtp("");
                        }}
                        className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white text-sm font-bold text-slate-800 shadow-xs transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-rose-700 dark:hover:bg-rose-950/40 dark:hover:text-rose-300"
                      >
                        <LogIn className="h-4 w-4" />
                        Sign In
                      </button>
                    </div>
                  </form>

                  <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 pt-5">
                    <Lock className="h-3 w-3 text-slate-400" />
                    <span>Your data is protected and encrypted.</span>
                  </div>
                </div>
              ) : !otpRequested ? (
                /* STEP 1: Enter Mobile / Email Credentials */
                <div className="animate-in fade-in zoom-in-95 duration-200">
                  <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-950 dark:text-white">
                    {isSignup ? "Create Your Account" : "Sign In or Register"}
                  </h1>
                  <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-400 mb-4">
                    {isSignup
                      ? "Join Awasio to discover verified properties, connect with owners, and list properties."
                      : "Enter your registered email address or mobile number and password to securely sign in."}
                  </p>

                  {isSignup && referralCode && (
                    <div className="mb-4 flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 p-2.5 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
                      <Sparkles className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                      <span>
                        Referral code <strong className="font-bold">{referralCode}</strong> applied! You&apos;ll receive 1,000 Welcome Credits on signup.
                      </span>
                    </div>
                  )}

                  <form onSubmit={handlePasswordSubmit} className="space-y-4">
                      <AuthFormError
                        message={errorMessage}
                        onSignInInstead={
                          isSignup && errorMessage && /already exists/i.test(errorMessage)
                            ? () => {
                                setIsSignup(false);
                                setSignupStep("details");
                                setLoginId(email.trim());
                                setErrorMessage(null);
                              }
                            : undefined
                        }
                      />
                      {isSignup && (
                        <div>
                          <label htmlFor="fullName" className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                            Full Name <span className="text-rose-500">*</span>
                          </label>
                          <div className="relative">
                            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">
                              <Users className="h-4 w-4" />
                            </span>
                            <input
                              id="fullName"
                              type="text"
                              className="h-12 w-full rounded-2xl border border-slate-200 bg-white pl-11 pr-4 text-sm font-medium text-slate-900 dark:border-slate-800 dark:bg-slate-950 dark:text-white outline-none transition focus:border-rose-500 focus:ring-4 focus:ring-rose-500/10"
                              placeholder="John Doe"
                              value={fullName}
                              onChange={(e) => setFullName(e.target.value)}
                              required={isSignup}
                              autoFocus
                            />
                          </div>
                        </div>
                      )}
                      
                      {isSignup ? (
                        <>
                          <div>
                            <label htmlFor="email" className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                              Email Address <span className="text-rose-500">*</span>
                            </label>
                            <div className="relative">
                              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">
                                <Mail className="h-4 w-4" />
                              </span>
                              <input
                                id="email"
                                type="email"
                                className="h-12 w-full rounded-2xl border border-slate-200 bg-white pl-11 pr-4 text-sm font-medium text-slate-900 dark:border-slate-800 dark:bg-slate-950 dark:text-white outline-none transition focus:border-rose-500 focus:ring-4 focus:ring-rose-500/10"
                                placeholder="you@example.com"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                required
                              />
                            </div>
                          </div>
                          <div>
                            <label htmlFor="mobile_pwd" className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                              Mobile Number <span className="text-rose-500">*</span>
                            </label>
                            <PhoneInput
                              id="mobile_pwd"
                              value={mobile}
                              onChange={setMobile}
                              countryCode={mobileCountry}
                              onCountryChange={setMobileCountry}
                              required
                            />
                          </div>
                        </>
                      ) : (
                        <div>
                          <label htmlFor="loginId" className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                            Email or Mobile
                          </label>
                          {/* Typing digits turns the field into a mobile number with a country code picker. */}
                          {isMobileLoginId ? (
                            <PhoneInput
                              id="loginId"
                              value={loginId}
                              onChange={(v) => setLoginId(v)}
                              allowText
                              countryCode={mobileCountry}
                              onCountryChange={setMobileCountry}
                              placeholder="Email or Mobile"
                              required
                              autoFocus
                            />
                          ) : (
                          <div className="relative">
                            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">
                              <Users className="h-4 w-4" />
                            </span>
                            <input
                              id="loginId"
                              type="text"
                              className="h-12 w-full rounded-2xl border border-slate-200 bg-white pl-11 pr-4 text-sm font-medium text-slate-900 dark:border-slate-800 dark:bg-slate-950 dark:text-white outline-none transition focus:border-rose-500 focus:ring-4 focus:ring-rose-500/10"
                              placeholder="Email or Mobile"
                              value={loginId}
                              onChange={(e) => setLoginId(e.target.value)}
                              required
                              autoFocus
                            />
                          </div>
                          )}
                        </div>
                      )}

                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label htmlFor="password" className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                            Password
                          </label>
                          {!isSignup && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                setIsForgotPassword(true);
                                setForgotStep("enter_email");
                                setForgotEmail(loginId.includes("@") ? loginId : "");
                              }}
                              className="text-[11px] font-bold text-rose-600 hover:text-rose-700 hover:underline dark:text-rose-400 dark:hover:text-rose-300 cursor-pointer relative z-10 py-0.5 px-1"
                            >
                              Forgot password?
                            </button>
                          )}
                        </div>
                        <div className="relative">
                          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">
                            <KeyRound className="h-4 w-4" />
                          </span>
                          <input
                            id="password"
                            type="password"
                            className="h-12 w-full rounded-2xl border border-slate-200 bg-white pl-11 pr-4 text-sm font-medium text-slate-900 dark:border-slate-800 dark:bg-slate-950 dark:text-white outline-none transition focus:border-rose-500 focus:ring-4 focus:ring-rose-500/10"
                            placeholder="••••••••"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            required
                          />
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={isSignup ? sendingSignupOtp : loggingIn}
                        className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-slate-950 px-5 py-3.5 text-xs font-bold text-white shadow-lg shadow-slate-900/10 transition hover:bg-slate-800 hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50 disabled:cursor-not-allowed dark:bg-rose-600 dark:hover:bg-rose-700 dark:shadow-rose-950/50 mt-2"
                      >
                        {isSignup ? (
                          sendingSignupOtp ? (
                            <>
                              <Loader2 className="h-4 w-4 animate-spin" />
                              <span>Sending Verification Code...</span>
                            </>
                          ) : (
                            <>
                              <span>Verify Email & Continue</span>
                              <ArrowRight className="h-4 w-4" />
                            </>
                          )
                        ) : loggingIn ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            <span>Signing In...</span>
                          </>
                        ) : (
                          <span>Sign In with Password</span>
                        )}
                      </button>

                      <div className="mt-4 space-y-2 text-center">
                        <p className="text-xs text-slate-500 dark:text-slate-400">{isSignup ? "Already have an account?" : "New to Awasio?"}</p>
                        <button
                          type="button"
                          onClick={() => {
                            setIsSignup(!isSignup);
                            setSignupStep("details");
                            setSignupOtp("");
                          }}
                          className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white text-sm font-bold text-slate-800 shadow-xs transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-rose-700 dark:hover:bg-rose-950/40 dark:hover:text-rose-300"
                        >
                          {isSignup ? <LogIn className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
                          {isSignup ? "Sign In" : "Create a free account"}
                        </button>
                      </div>
                    </form>

                  <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 pt-5">
                    <Lock className="h-3 w-3 text-slate-400" />
                    <span>Your data is protected and encrypted.</span>
                  </div>
                </div>
              ) : (
                /* STEP 2: Verify 6-Digit OTP with Split Inputs */
                <div className="animate-in fade-in zoom-in-95 duration-200">
                  <div className="flex items-center justify-between">
                    <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-950 dark:text-white">
                      Verify OTP
                    </h1>
                    <button
                      type="button"
                      onClick={() => {
                        setOtpRequested(false);
                        setErrorMessage(null);
                        setSuccessMessage(null);
                      }}
                      className="inline-flex items-center gap-1 text-xs font-bold text-rose-600 dark:text-rose-400 hover:underline"
                    >
                      <Edit3 className="h-3 w-3" />
                      Change number
                    </button>
                  </div>

                  <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                    Enter the 6-digit code sent to <strong className="text-slate-900 dark:text-white">{displayMobile(storedMobile || mobile)}</strong>
                  </p>

                  <form onSubmit={(e) => handleVerifyOtp(e)} className="mt-5 space-y-4">
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                          <KeyRound className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
                          6-Digit Code
                        </label>
                        <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          {attemptsLeft} attempts remaining
                        </span>
                      </div>

                      {/* Split 6-digit input */}
                      <SplitOtpInput
                        value={otpInput}
                        onChange={setOtpInput}
                        onComplete={(code) => handleVerifyOtp(undefined, code)}
                        disabled={verifyingOtp}
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={verifyingOtp || otpInput.trim().length !== 6}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-5 py-3.5 text-xs font-bold text-white shadow-lg shadow-emerald-600/20 transition hover:bg-emerald-700 hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0 dark:bg-emerald-500 dark:hover:bg-emerald-600"
                    >
                      {verifyingOtp ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Verifying...
                        </>
                      ) : (
                        <>
                          <span>Verify & Sign In</span>
                          <CheckCircle2 className="h-4 w-4" />
                        </>
                      )}
                    </button>

                    {/* Resend OTP Button / Timer */}
                    <div className="flex items-center justify-between text-xs pt-1">
                      <span className="text-slate-500 dark:text-slate-400">Didn&apos;t receive code?</span>
                      {resendCountdown > 0 ? (
                        <span className="font-semibold text-slate-400">
                          Resend in <strong className="text-slate-600 dark:text-slate-300">{resendCountdown}s</strong>
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={sendingOtp}
                          onClick={() => handleSendOtp()}
                          className="font-bold text-rose-600 dark:text-rose-400 hover:underline disabled:opacity-50"
                        >
                          Resend OTP
                        </button>
                      )}
                    </div>
                  </form>
                </div>
              )
            ) : (
              /* STEP 3: Profile Completion for New Users */
              <div className="animate-in fade-in zoom-in-95 duration-200">
                <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-950 dark:text-white">
                  Complete Your Profile
                </h1>
                <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                  Just a few quick details to personalize your Awasio experience.
                </p>

                <ProfileCompletion
                  name={profileName}
                  email={profileEmail}
                  onChangeName={setProfileName}
                  onChangeEmail={setProfileEmail}
                  onSubmit={handleCompleteProfile}
                  isSaving={updatingProfile}
                  message={profileMessage}
                />
              </div>
            )}
          </div>
        </section>

        {/* Right Column: Premium Real Estate Showcase Matching App Theme */}
        <section className="relative hidden lg:flex flex-col justify-between border-l border-slate-200/80 bg-gradient-to-br from-rose-50/60 via-slate-50/70 to-amber-50/40 p-12 text-slate-900 overflow-hidden dark:border-slate-800/80 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 dark:text-white">
          {/* Subtle Ambient Radial Glows & Grid Mesh */}
          <div className="absolute inset-0 bg-[radial-gradient(#e11d4812_1px,transparent_1px)] dark:bg-[radial-gradient(#ffffff0a_1px,transparent_1px)] [background-size:24px_24px] opacity-70 pointer-events-none" />
          <div className="absolute top-[-10%] right-[-10%] h-[450px] w-[450px] rounded-full bg-gradient-to-br from-rose-400/15 to-amber-400/15 dark:from-rose-600/15 dark:to-amber-500/10 blur-[100px] pointer-events-none" />
          <div className="absolute bottom-[-10%] left-[-10%] h-[450px] w-[450px] rounded-full bg-gradient-to-tr from-emerald-400/15 to-sky-400/10 dark:from-emerald-600/15 dark:to-sky-500/10 blur-[100px] pointer-events-none" />

          {/* Top Pill & Live Activity Bar */}
          <div className="relative z-10 flex items-center justify-between">
            <div className="inline-flex items-center gap-2 rounded-full border border-rose-200/80 bg-white/90 px-3.5 py-1.5 text-xs font-bold text-slate-800 shadow-sm backdrop-blur-md dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
              <Sparkles className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400 animate-pulse" />
              <span>Owners, Brokers &amp; Builders: All Verified</span>
            </div>
            <div className="flex items-center gap-2 rounded-full border border-emerald-200/80 bg-emerald-50/90 px-3 py-1 text-xs font-bold text-emerald-800 shadow-sm backdrop-blur-md dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>
              <span>Live Platform</span>
            </div>
          </div>

          {/* Center Showcase with Realistic Interactive Glass Card */}
          <div className="relative z-10 my-auto max-w-lg space-y-6">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-rose-200/70 bg-rose-50/80 px-3 py-1 text-xs font-bold uppercase tracking-wider text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
                <Star className="h-3.5 w-3.5 fill-rose-500 text-rose-500 dark:fill-rose-400 dark:text-rose-400" />
                <span>Verified Listings • Transparent Brokerage</span>
              </div>
              <h2 className="text-3xl sm:text-4xl font-black leading-tight tracking-tight text-slate-950 dark:text-white">
                Find Your Next Home. <br />
                <span className="bg-gradient-to-r from-rose-600 via-rose-500 to-amber-500 bg-clip-text text-transparent dark:from-rose-400 dark:via-rose-300 dark:to-amber-400">
                  Your Way, Your Choice.
                </span>
              </h2>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300 font-medium">
                Deal directly with owners or with verified brokers. Brokerage is shown upfront on every listing, so there are no surprises. Book site visits, contact sellers instantly, and manage your agency team in one place.
              </p>
            </div>

            {/* Interactive Floating Glass Property Preview Card */}
            <div className="group rounded-3xl border border-slate-200/90 bg-white/95 p-5 shadow-[0_20px_50px_-15px_rgba(15,23,42,0.08)] backdrop-blur-xl transition duration-300 hover:shadow-[0_24px_60px_-15px_rgba(225,29,72,0.12)] hover:border-rose-200/90 dark:border-slate-800 dark:bg-slate-900/90 dark:shadow-2xl dark:hover:border-slate-700">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-3.5 dark:border-slate-800/80">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-500 to-rose-600 text-white shadow-md shadow-rose-500/20">
                    <Home className="h-5 w-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-black text-slate-900 dark:text-white">3 BHK Luxury Sky Villa</h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1 font-medium mt-0.5">
                      <MapPin className="h-3 w-3 text-rose-500 shrink-0" />
                      <span>Indiranagar, Bangalore • 1,850 sq.ft</span>
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[11px] font-bold text-emerald-700 dark:bg-emerald-950/50 dark:border-emerald-800 dark:text-emerald-300 shadow-sm">
                  <CheckCircle2 className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                  <span>Verified Owner</span>
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs mb-3.5">
                <div className="rounded-2xl border border-slate-150 bg-slate-50/80 p-3 dark:border-slate-800/80 dark:bg-slate-950/60">
                  <span className="block text-[10px] uppercase font-bold tracking-wider text-slate-500 dark:text-slate-400">Expected Price</span>
                  <span className="text-base font-black text-slate-900 dark:text-white">{isDefaultCountry(loginCountry.code) ? formatMoneyShort(14500000, loginCountry.code, { decimals: "trim" }) : formatMoneyShort(1450000, loginCountry.code, { decimals: "trim" })}</span>
                </div>
                <div className="rounded-2xl border border-emerald-200/70 bg-emerald-50/70 p-3 dark:border-emerald-900/50 dark:bg-emerald-950/40">
                  <div className="flex items-center justify-between">
                    <span className="block text-[10px] uppercase font-bold tracking-wider text-emerald-700 dark:text-emerald-400">Brokerage</span>
                    <span className="rounded-md bg-emerald-100 px-1.5 py-0.5 text-[9px] font-black text-emerald-800 dark:bg-emerald-900/80 dark:text-emerald-200">100% SAVED</span>
                  </div>
                  <span className="text-base font-black text-emerald-600 dark:text-emerald-400">{formatMoney(0, loginCountry.code)} (Zero)</span>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-2xl border border-rose-100 bg-gradient-to-r from-rose-50/80 via-white to-amber-50/70 p-3 shadow-sm dark:border-slate-800 dark:bg-gradient-to-r dark:from-slate-850 dark:via-slate-900 dark:to-slate-850">
                <div className="flex items-center gap-2.5">
                  <div className="h-8 w-8 rounded-xl bg-emerald-500 text-white flex items-center justify-center shadow-sm shadow-emerald-500/25">
                    <Phone className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <span>Owner Contact Verified</span>
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">{loginCountry.phoneCode} 98••• •••89 • Instant Access</p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] font-bold bg-slate-950 text-white dark:bg-rose-600 dark:text-white px-3 py-1.5 rounded-xl shadow-md transition hover:bg-slate-800 dark:hover:bg-rose-500">
                  <Sparkles className="h-3 w-3 text-amber-300" />
                  <span>1-Click Unlock</span>
                </span>
              </div>
            </div>

            {/* Quick Metrics & Feature Chips */}
            <div className="grid grid-cols-3 gap-3 pt-1 text-center">
              <div className="rounded-2xl border border-slate-200/80 bg-white/80 p-3 shadow-sm backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/80">
                <div className="text-lg font-black text-slate-900 dark:text-white">50k+</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold mt-0.5">Verified Homes</div>
              </div>
              <div className="rounded-2xl border border-emerald-200/60 bg-emerald-50/40 p-3 shadow-sm backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/80">
                <div className="text-lg font-black text-emerald-600 dark:text-emerald-400">0%</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold mt-0.5">Brokerage</div>
              </div>
              <div className="rounded-2xl border border-rose-200/60 bg-rose-50/40 p-3 shadow-sm backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/80">
                <div className="text-lg font-black text-rose-600 dark:text-rose-400">Instant</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold mt-0.5">Owner Access</div>
              </div>
            </div>
          </div>

          {/* Bottom Trust Line with Security & Privacy Badges */}
          <div className="relative z-10 border-t border-slate-200/80 pt-6 flex items-center justify-between text-xs text-slate-500 dark:border-slate-800/80 dark:text-slate-400 font-medium">
            <span className="flex items-center gap-1.5">
              <Lock className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>End-to-end encrypted OTP</span>
            </span>
          </div>
        </section>
      </main>

      {/* Simplified Footer */}
      <footer className="border-t border-slate-200/60 bg-white/80 py-3 px-6 text-xs sm:py-4 text-slate-500 dark:border-slate-800 dark:bg-slate-950/80 dark:text-slate-400">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <div className="max-sm:hidden">© {year} Awasio. All rights reserved.</div>
          <nav className="flex items-center gap-4 text-slate-600 dark:text-slate-400 font-medium">
            <Link href="/" className="hover:text-slate-900 dark:hover:text-white transition">Home</Link>
            <Link href="/pricing" className="hover:text-slate-900 dark:hover:text-white transition">Pricing</Link>
            <Link href="/terms" className="hover:text-slate-900 dark:hover:text-white transition">Terms</Link>
            <Link href="/privacy" className="hover:text-slate-900 dark:hover:text-white transition">Privacy</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-svh bg-slate-50 p-8 text-center text-sm text-slate-500 dark:bg-slate-950 dark:text-slate-400">Loading sign in...</div>}>
      <LoginContent />
    </Suspense>
  );
}

