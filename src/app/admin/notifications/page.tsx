"use client";

import React, { useEffect, useState } from "react";
import { BellRing, Send } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAdmin } from "@/features/admin/adminStore";
import { notifyApi, type NotifySegment } from "@/features/admin/manageApi";
import { AdminPageHeader, buttonClass, Card, ErrorBanner, errorMessage, inputClass, ReasonDialog } from "@/features/admin/ui";
import { DISPLAY_LOCALE } from "@/lib/locale";

type Segments = Awaited<ReturnType<typeof notifyApi.segments>>;

export default function AdminNotificationsPage() {
  const { hasPermission } = useAdmin();
  const canSend = hasPermission("NOTIFY_SEND");
  const [info, setInfo] = useState<Segments | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [target, setTarget] = useState<string>("user");
  const [userId, setUserId] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [link, setLink] = useState("");
  const [email, setEmail] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    notifyApi.segments().then(
      (s) => !cancelled && setInfo(s),
      (err: unknown) => !cancelled && setLoadError(errorMessage(err, "Could not load segments")),
    );
    return () => { cancelled = true; };
  }, []);

  const recipients = target === "user" ? (Number(userId) > 0 ? 1 : 0) : info?.segments[target as NotifySegment]?.count ?? 0;
  const valid = recipients > 0 && title.trim().length >= 3 && body.trim().length >= 3 && (!link || link.startsWith("/"));

  return (
    <div className="space-y-6">
      <AdminPageHeader
        icon={BellRing}
        title="Send a notification"
        subtitle="Message one user or a group. It appears in their Awasio notifications; email is sent too when enabled. Every send is recorded in the audit trail."
      />
      {loadError && <ErrorBanner message={loadError} />}
      {result && <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-700 dark:text-emerald-300">{result}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <Card title="Message">
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label>
                  <span className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Send to</span>
                  <Select value={target} onValueChange={setTarget}>
                    <SelectTrigger className="text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="user">One user (by account #id)</SelectItem>
                      {info &&
                        (Object.keys(info.segments) as NotifySegment[]).map((s) => (
                          <SelectItem key={s} value={s}>{info.segments[s].label} ({info.segments[s].count.toLocaleString(DISPLAY_LOCALE)})</SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </label>
                {target === "user" && (
                  <label>
                    <span className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Account #id</span>
                    <input value={userId} onChange={(e) => setUserId(e.target.value.replace(/\D/g, ""))} placeholder="e.g. 1234" className={inputClass} />
                  </label>
                )}
              </div>
              <label className="block">
                <span className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Title</span>
                <input value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} className={inputClass} />
              </label>
              <label className="block">
                <span className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Message</span>
                <textarea rows={5} maxLength={2000} value={body} onChange={(e) => setBody(e.target.value)} className={inputClass} />
              </label>
              <label className="block">
                <span className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Link (optional site path, e.g. /pricing)</span>
                <input value={link} onChange={(e) => setLink(e.target.value.trim())} className={inputClass} />
              </label>
              <label className="flex items-center gap-2 text-xs">
                <input type="checkbox" checked={email} disabled={!info?.emailEnabled} onChange={(e) => setEmail(e.target.checked)} className="h-4 w-4 accent-rose-600" />
                Also send by email
                {!info?.emailEnabled && <span className="text-slate-400">(set MSG91_ADMIN_BROADCAST_TEMPLATE_ID on the server to enable)</span>}
              </label>
              <div className="flex justify-end">
                <button disabled={!canSend || !valid} onClick={() => setConfirming(true)} className={buttonClass("primary")}>
                  <Send className="w-3.5 h-3.5" /> Send to {recipients.toLocaleString(DISPLAY_LOCALE)} {recipients === 1 ? "user" : "users"}
                </button>
              </div>
              {!canSend && <p className="text-[11px] text-slate-500">Only super admins and operations managers can send.</p>}
            </div>
          </Card>
        </div>
        <Card title="Preview">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 text-xs">
            <div className="font-semibold text-slate-900 dark:text-white">{title || "Title"}</div>
            <div className="mt-1 text-slate-600 dark:text-slate-400 whitespace-pre-line">{body || "Your message appears here."}</div>
            {link && <div className="mt-2 text-rose-600">awasio.com{link}</div>}
          </div>
        </Card>
      </div>

      {confirming && (
        <ReasonDialog
          title={`Send to ${recipients.toLocaleString(DISPLAY_LOCALE)} ${recipients === 1 ? "user" : "users"}?`}
          description={recipients > 100 ? "This reaches a large group and cannot be undone." : "This cannot be undone."}
          confirmLabel="Send now"
          onConfirm={async (reason) => {
            const r = await notifyApi.send({
              target: target === "user" ? { userId: Number(userId) } : { segment: target as NotifySegment },
              title: title.trim(),
              body: body.trim(),
              link: link || undefined,
              email,
              reason,
            });
            setResult(`Sent to ${r.recipients.toLocaleString(DISPLAY_LOCALE)} users (${r.email}).`);
            setTitle("");
            setBody("");
            setLink("");
          }}
          onClose={() => setConfirming(false)}
        />
      )}
    </div>
  );
}
