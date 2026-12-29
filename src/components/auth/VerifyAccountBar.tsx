"use client";

// A small, dismissible reminder for quick-signup accounts that haven't verified yet, and for a finished listing
// still waiting to be posted (lib/waitingListing). Hidden on the
// login, profile and listing-form pages, and for the rest of the session once closed.

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { FileCheck2, Gift, X } from "lucide-react";
import { isPendingVerification, requestVerifyAccount, verifyCodeSentTo } from "@/lib/quickSignup";
import { isListingFlowPath } from "@/lib/listingFormPath";
import { ownWaitingListing } from "@/lib/waitingListing/store";
import { useBottomBarTaken } from "@/lib/navigation/bottomBar";
import { useQuickSignupCredits } from "@/features/billing/useQuickSignupCredits";

const DISMISS_KEY = "awasio_verify_bar_dismissed";
const HIDDEN_ON = ["/login", "/auth", "/dashboard/profile"]; // the profile has its own verify card

export function VerifyAccountBar() {
  const pathname = usePathname();
  const router = useRouter();
  const barTaken = useBottomBarTaken();
  const [pending, setPending] = useState(false);
  const [waiting, setWaiting] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState(true);
  const [codeTo, setCodeTo] = useState<string | null>(null);
  const { extraText } = useQuickSignupCredits();

  useEffect(() => {
    const sync = () => {
      setPending(isPendingVerification());
      setWaiting(ownWaitingListing()?.path ?? null);
      setCodeTo(verifyCodeSentTo());
      setDismissed(window.sessionStorage.getItem(DISMISS_KEY) === "1");
    };
    sync();
    window.addEventListener("auth-change", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("auth-change", sync);
      window.removeEventListener("storage", sync);
    };
  }, [pathname]);

  if ((!pending && !waiting) || dismissed || HIDDEN_ON.some((r) => pathname?.startsWith(r)) || isListingFlowPath(pathname) || barTaken) return null;

  const close = () => {
    window.sessionStorage.setItem(DISMISS_KEY, "1");
    setDismissed(true);
  };

  return (
    <div className="fixed inset-x-3 bottom-[calc(5rem+env(safe-area-inset-bottom,0px))] z-[45] [body[data-mobile-cta]_&]:max-lg:hidden mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-amber-200 bg-white/95 p-3 shadow-lg backdrop-blur lg:bottom-5 lg:left-5 lg:right-auto lg:mx-0 dark:border-amber-900/60 dark:bg-slate-900/95">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400">
        {waiting ? <FileCheck2 className="h-4 w-4" /> : <Gift className="h-4 w-4" />}
      </div>
      <button type="button" onClick={() => (pending ? void requestVerifyAccount({ reason: "PROMPT" }) : waiting && router.push(waiting))} className="min-w-0 flex-1 text-left">
        <span className="block text-sm font-bold text-slate-900 dark:text-white">
          {waiting ? "Your listing isn't posted yet" : codeTo ? "Enter your verification code" : "Verify your email"}
        </span>
        <span className="block truncate text-xs text-slate-600 dark:text-slate-400">
          {waiting ? (pending ? "Verify your email and we post it." : "Tap to finish posting it.") : codeTo ? `Sent to ${codeTo}. Get ${extraText} more free credits.` : `Get ${extraText} more free credits. Takes a minute.`}
        </span>
      </button>
      <button type="button" onClick={close} aria-label="Dismiss" className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
