"use client";

/**
 * Report / block controls for a chat (App Store guideline 1.2). Blocking stops both people from messaging
 * each other; reports go to the admin Reports queue.
 */
import React, { useState } from "react";
import { Ban, Flag, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { apiClient } from "@/lib/services/api/client";
import { API_ENDPOINTS } from "@/constants/api-endpoints";

const REASONS = ["Spam or scam", "Fake or misleading listing", "Abusive or harassing", "Asking for money upfront", "Other"];

export function SafetyActions({ otherUserId, otherName }: { otherUserId: number; otherName: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState(REASONS[0]);
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState<"report" | "block" | null>(null);
  const [blocked, setBlocked] = useState(false);

  const report = async () => {
    setBusy("report");
    try {
      await apiClient.post(API_ENDPOINTS.messaging.reports, { targetType: "USER", targetUserId: otherUserId, reason, details: details.trim() || undefined });
      toast.success("Reported. Our team will review this within 24 hours.");
      setOpen(false);
      setDetails("");
    } catch {
      toast.error("Could not send the report. Please try again.");
    } finally {
      setBusy(null);
    }
  };

  const toggleBlock = async () => {
    if (!blocked && !window.confirm(`Block ${otherName}? Neither of you will be able to message the other.`)) return;
    setBusy("block");
    try {
      if (blocked) await apiClient.delete(API_ENDPOINTS.messaging.unblock(otherUserId));
      else await apiClient.post(API_ENDPOINTS.messaging.blocks, { userId: otherUserId });
      setBlocked(!blocked);
      toast.success(blocked ? `${otherName} unblocked` : `${otherName} blocked`);
    } catch {
      toast.error("Something went wrong. Please try again.");
    } finally {
      setBusy(null);
    }
  };

  const btn =
    "inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300";

  return (
    <div className="relative flex items-center gap-1.5">
      <button type="button" className={btn} onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <Flag className="h-3 w-3" /> Report
      </button>
      <button type="button" className={btn} onClick={toggleBlock} disabled={busy === "block"}>
        {busy === "block" ? <Loader2 className="h-3 w-3 animate-spin" /> : <Ban className="h-3 w-3" />} {blocked ? "Unblock" : "Block"}
      </button>
      {open && (
        <div className="absolute right-0 top-9 z-20 w-72 rounded-2xl border border-slate-200 bg-white p-3 text-xs shadow-lg dark:border-slate-700 dark:bg-slate-900">
          <p className="font-bold text-slate-900 dark:text-white">Report {otherName}</p>
          <div className="mt-2 space-y-1">
            {REASONS.map((r) => (
              <label key={r} className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                <input type="radio" name="report-reason" checked={reason === r} onChange={() => setReason(r)} /> {r}
              </label>
            ))}
          </div>
          <textarea
            rows={2}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            placeholder="Anything else we should know (optional)"
            className="mt-2 w-full rounded-xl border border-slate-200 bg-white p-2 text-xs outline-none dark:border-slate-700 dark:bg-slate-950"
          />
          <button
            type="button"
            onClick={report}
            disabled={busy === "report"}
            className="mt-2 inline-flex w-full items-center justify-center gap-1 rounded-full bg-rose-600 py-1.5 font-bold text-white hover:bg-rose-700 disabled:opacity-50"
          >
            {busy === "report" && <Loader2 className="h-3 w-3 animate-spin" />} Send report
          </button>
        </div>
      )}
    </div>
  );
}
