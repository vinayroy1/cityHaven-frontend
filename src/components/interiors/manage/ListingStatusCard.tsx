"use client";
import React, { useState } from "react";
import { toast } from "sonner";
import { Archive, CalendarClock, Loader2, Pause, Play, Rocket, Send } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { InteriorListingStatus as S, type InteriorProfile, type ReadinessReport } from "@/types/interior.types";
import { StatusBadge, effectiveStatus } from "./StatusBadge";
import { errorMessage, usePublishProfile, useSubmitProfile, useUpdateStatus, type StatusChange } from "./manageApi";
import Link from "next/link";
import { useDispatch } from "react-redux";
import { useGetMyInteriorBillingQuery } from "@/features/interiors/api";
import { contactVerifyApi } from "@/features/contactVerify/api";
import { DISPLAY_LOCALE } from "@/lib/locale";

/** 402 from publish/resume = not enough credits for the monthly listing fee. */
const isPaymentRequired = (e: unknown) => (e as { status?: number })?.status === 402;

type Pending = { kind: "PAUSED" | "TEMP_UNAVAILABLE" | "ARCHIVED" } | null;

const HELP: Partial<Record<S, string>> = {
  DRAFT: "Not visible to clients yet. Finish the next steps below and submit.",
  SUBMITTED: "Thanks! Our team will review your listing, usually within 1–2 working days.",
  IN_REVIEW: "Our team is reviewing your listing. You can keep editing; changes are included in the review.",
  CHANGES_REQUESTED: "The reviewer asked for a few changes. Fix them and re-submit.",
  PUBLISHED: "Your listing is live and visible in search.",
  PAUSED: "Your listing is hidden from search. Existing leads stay available.",
  TEMP_UNAVAILABLE: "Clients can see your profile but are told you are not taking new projects right now.",
  ARCHIVED: "Your listing is archived and hidden. You can restore it at any time.",
  REJECTED: "Your listing was not approved. Review the notes, update it, and re-submit.",
};

const todayIso = () => new Date().toISOString().slice(0, 10);

export function ListingStatusCard({ profile, readiness }: { profile: InteriorProfile; readiness: ReadinessReport }) {
  const status = effectiveStatus(profile);
  const [updateStatus, { isLoading: updating }] = useUpdateStatus();
  const [submit, { isLoading: submitting }] = useSubmitProfile();
  const [publish, { isLoading: publishing }] = usePublishProfile();
  const [pending, setPending] = useState<Pending>(null);
  const [until, setUntil] = useState("");
  const [reason, setReason] = useState("");
  const busy = updating || submitting || publishing;
  const dispatch = useDispatch();
  const { data: billing } = useGetMyInteriorBillingQuery();
  const [needsCredits, setNeedsCredits] = useState(false);
  // Going live charges the monthly fee unless a paid period is still running.
  const goLiveCost = billing && !billing.isPaid && billing.monthlyCredits > 0 ? billing.monthlyCredits : 0;
  const costSuffix = goLiveCost ? ` · ${goLiveCost} credits` : "";
  const refreshCredits = () => dispatch(contactVerifyApi.util.invalidateTags(["Credits", "BillingSummary"]));
  const paymentDue = profile.statusReason === "PAYMENT_DUE";

  const change = async (body: StatusChange, ok: string) => {
    try {
      await updateStatus(body).unwrap();
      if (body.status === "PUBLISHED") refreshCredits();
      setNeedsCredits(false);
      toast.success(ok);
      setPending(null);
      setUntil("");
      setReason("");
    } catch (e) {
      if (isPaymentRequired(e)) setNeedsCredits(true);
      toast.error(errorMessage(e, "Could not update the listing status."));
    }
  };

  const doSubmit = async () => {
    try {
      const res = (await submit().unwrap()) as { status?: string } | undefined;
      if (res?.status === S.PUBLISHED) toast.success("🎉 You're live! Homeowners can now find you.");
      else if (profile.reviewRequired === false) toast.success("Approved! Check the next step below to go live.");
      else toast.success("Submitted for review.");
    } catch (e) {
      toast.error(errorMessage(e, "Could not submit. Check the next steps below."));
    }
  };

  const doPublish = async () => {
    try {
      await publish().unwrap();
      refreshCredits();
      setNeedsCredits(false);
      toast.success("Your listing is live.");
    } catch (e) {
      if (isPaymentRequired(e)) setNeedsCredits(true);
      toast.error(errorMessage(e, "Could not publish yet. Check the next steps below."));
    }
  };

  const btn =
    "inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-50";
  const ghost = `${btn} border border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800`;
  const primary = `${btn} bg-slate-900 text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900`;

  const canSubmitNow = [S.DRAFT, S.CHANGES_REQUESTED, S.REJECTED].includes(status);
  const isPaused = [S.PAUSED, S.TEMP_UNAVAILABLE, S.ARCHIVED].includes(status);
  const wasPublished = Boolean(profile.publishedAt) || profile.isPublished;
  const publishReady = readiness.canPublish && (status === S.SUBMITTED || status === S.IN_REVIEW);

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5" aria-labelledby="listing-status-title">
      <div className="flex flex-wrap items-center gap-2">
        <h2 id="listing-status-title" className="text-sm font-bold text-slate-900 dark:text-white">Listing status</h2>
        <StatusBadge profile={profile} />
      </div>
      <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
        {paymentDue && status === S.PAUSED
          ? "Paused because the monthly listing fee couldn't be charged. Top up your credits, then resume."
          : paymentDue
            ? `Approved! Publish to go live${goLiveCost ? ` — ${goLiveCost} credits for ${billing?.periodDays ?? 30} days` : ""}.`
            : HELP[status]}
      </p>
      {needsCredits && (
        <p className="mt-2 rounded-xl border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
          You need {goLiveCost || billing?.monthlyCredits || 100} credits to go live (balance: {billing?.balance ?? 0}).{" "}
          <Link href="/pricing" className="font-semibold underline">Top up credits</Link>
        </p>
      )}

      {status === S.TEMP_UNAVAILABLE && profile.pausedUntil && (
        <p className="mt-1 text-xs font-medium text-orange-700 dark:text-orange-300">
          Back on {new Date(profile.pausedUntil).toLocaleDateString(DISPLAY_LOCALE, { day: "numeric", month: "short", year: "numeric" })}
        </p>
      )}
      {(status === S.CHANGES_REQUESTED || status === S.REJECTED) && profile.reviewNotes && (
        <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          <p className="font-semibold">Reviewer notes</p>
          <p className="mt-0.5 whitespace-pre-line">{profile.reviewNotes}</p>
        </div>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        {canSubmitNow && (
          <button type="button" className={primary} disabled={busy || !readiness.canSubmit} onClick={doSubmit}
            title={readiness.canSubmit ? undefined : "Finish the steps marked 'Needed to go live' first"}>
            {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
            {profile.reviewRequired === false ? "Publish listing" : status === S.DRAFT ? "Submit for review" : "Re-submit for review"}
          </button>
        )}
        {publishReady && (
          <button type="button" className={primary} disabled={busy} onClick={doPublish}>
            {publishing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Rocket className="h-3.5 w-3.5" />} Publish{costSuffix}
          </button>
        )}
        {status === S.PUBLISHED && (
          <>
            <button type="button" className={ghost} disabled={busy} onClick={() => setPending({ kind: "PAUSED" })}>
              <Pause className="h-3.5 w-3.5" /> Pause
            </button>
            <button type="button" className={ghost} disabled={busy} onClick={() => setPending({ kind: "TEMP_UNAVAILABLE" })}>
              <CalendarClock className="h-3.5 w-3.5" /> Temporarily unavailable
            </button>
          </>
        )}
        {isPaused && wasPublished && (
          <button type="button" className={primary} disabled={busy}
            onClick={() => change({ status: "PUBLISHED" }, "Your listing is live again.")}>
            {updating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
            {status === S.ARCHIVED ? "Restore listing" : "Resume listing"}
            {costSuffix}
          </button>
        )}
        {status !== S.ARCHIVED && status !== S.DRAFT && (
          <button type="button" className={`${ghost} text-rose-700 dark:text-rose-300`} disabled={busy} onClick={() => setPending({ kind: "ARCHIVED" })}>
            <Archive className="h-3.5 w-3.5" /> Archive
          </button>
        )}
      </div>
      {canSubmitNow && !readiness.canSubmit && (
        <p className="mt-2 text-[11px] text-slate-500">Finish the steps marked “Needed to go live” below, then submit.</p>
      )}

      <AlertDialog open={pending !== null} onOpenChange={(o: boolean) => !o && setPending(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {pending?.kind === "PAUSED" && "Pause your listing?"}
              {pending?.kind === "TEMP_UNAVAILABLE" && "Mark as temporarily unavailable"}
              {pending?.kind === "ARCHIVED" && "Archive your listing?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {pending?.kind === "PAUSED" && "You will be hidden from search until you resume. Leads you already have stay available."}
              {pending?.kind === "TEMP_UNAVAILABLE" && "Your profile stays visible, but clients see that you are not taking new projects until the date you choose."}
              {pending?.kind === "ARCHIVED" && "Your listing will be hidden. You can restore it later from this page."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {pending?.kind === "TEMP_UNAVAILABLE" && (
            <div className="space-y-1.5">
              <label htmlFor="until" className="text-xs font-semibold text-slate-700 dark:text-slate-300">Available again from</label>
              <input id="until" type="date" min={todayIso()} value={until} onChange={(e) => setUntil(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900" />
            </div>
          )}
          {pending && (
            <div className="space-y-1.5">
              <label htmlFor="reason" className="text-xs font-semibold text-slate-700 dark:text-slate-300">Reason (optional, private)</label>
              <input id="reason" value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Team on leave"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900" />
            </div>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={updating}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={updating || (pending?.kind === "TEMP_UNAVAILABLE" && !until)}
              onClick={(e: React.MouseEvent) => {
                e.preventDefault();
                if (!pending) return;
                const msg = { PAUSED: "Listing paused.", TEMP_UNAVAILABLE: "Marked as temporarily unavailable.", ARCHIVED: "Listing archived." }[pending.kind];
                change(
                  { status: pending.kind, until: pending.kind === "TEMP_UNAVAILABLE" ? new Date(until).toISOString() : null, reason: reason.trim() || undefined },
                  msg,
                );
              }}
            >
              {updating ? "Saving…" : "Confirm"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
