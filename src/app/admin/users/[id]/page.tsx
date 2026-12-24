"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, BadgeCheck, Coins, KeyRound, LogOut, ShieldBan, UserRound } from "lucide-react";
import { useAdmin } from "@/features/admin/adminStore";
import { usersAdminApi, type AdminUserDetail } from "@/features/admin/manageApi";
import { AdminPageHeader, AuditHistory, buttonClass, Card, ErrorBanner, errorMessage, inputClass, ReasonDialog, StatusPill } from "@/features/admin/ui";
import { formatDateSafe, useIsMounted } from "@/features/admin/dateUtils";
import { DISPLAY_LOCALE } from "@/lib/locale";

type Dialog =
  | { kind: "edit"; changes: { name?: string; email?: string | null; mobileNumber?: string } }
  | { kind: "verify" }
  | { kind: "reset" }
  | { kind: "signout" }
  | { kind: "credits"; amount: number }
  | { kind: "status"; status: "ACTIVE" | "SUSPENDED" | "BLOCKED" };

const LEDGER_LABEL: Record<string, string> = {
  PURCHASE: "Purchase",
  BONUS: "Bonus",
  CONTACT_UNLOCK: "Contact unlock",
  PROPERTY_BOOST: "Listing boost",
  EXPIRY: "Expired",
  ADJUSTMENT: "Admin adjustment",
};

export default function AdminUserDetailPage() {
  const params = useParams();
  const id = Number(params?.id);
  const mounted = useIsMounted();
  const date = (iso: string | null) => (iso && mounted ? formatDateSafe(iso) : "—");
  const { hasPermission } = useAdmin();
  const canEdit = hasPermission("USER_EDIT");
  const canCredits = hasPermission("CREDITS_ADJUST");
  const canStatus = hasPermission("USER_STATUS_UPDATE");

  const [user, setUser] = useState<AdminUserDetail | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", email: "", mobileNumber: "" });
  const [creditInput, setCreditInput] = useState("");
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const apply = (u: AdminUserDetail) => {
    setUser(u);
    setForm({ name: u.name ?? "", email: u.email ?? "", mobileNumber: u.mobileNumber ?? "" });
  };

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    usersAdminApi.get(id).then(
      (u) => !cancelled && apply(u),
      (err: unknown) => !cancelled && setLoadError(errorMessage(err, "Could not load the user")),
    );
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (loadError) return <ErrorBanner message={loadError} />;
  if (!user) return <p className="text-xs text-slate-500">Loading user #{id}...</p>;

  const changes: { name?: string; email?: string | null; mobileNumber?: string } = {};
  if (form.name.trim() && form.name.trim() !== (user.name ?? "")) changes.name = form.name.trim();
  if (form.email.trim() !== (user.email ?? "")) changes.email = form.email.trim() || null;
  if (form.mobileNumber.trim() && form.mobileNumber.trim() !== (user.mobileNumber ?? "")) changes.mobileNumber = form.mobileNumber.trim();
  const changeCount = Object.keys(changes).length;
  const creditAmount = Number(creditInput);
  const creditValid = Number.isInteger(creditAmount) && creditAmount !== 0;

  const run = async (reason: string) => {
    if (!dialog) return;
    if (dialog.kind === "edit") apply(await usersAdminApi.edit(user.id, { ...dialog.changes, reason }));
    else if (dialog.kind === "verify") apply(await usersAdminApi.verifyEmail(user.id, reason));
    else if (dialog.kind === "signout") apply(await usersAdminApi.signOut(user.id, reason));
    else if (dialog.kind === "credits") {
      apply(await usersAdminApi.credits(user.id, dialog.amount, reason));
      setCreditInput("");
    } else if (dialog.kind === "reset") {
      const r = await usersAdminApi.passwordReset(user.id, reason);
      setNotice(`Password reset code sent to ${r.sentTo}.`);
    } else {
      await usersAdminApi.setStatus(user.id, dialog.status, reason);
      apply(await usersAdminApi.get(user.id));
    }
  };

  const dialogTitle: Record<Dialog["kind"], string> = {
    edit: "Save account changes",
    verify: "Mark email as verified",
    reset: "Send password reset code",
    signout: "Sign out on every device",
    credits: "Adjust credits",
    status: "Change account status",
  };

  return (
    <div className="space-y-6">
      <Link href="/admin/users" className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-rose-600">
        <ArrowLeft className="w-3.5 h-3.5" /> All users
      </Link>

      <AdminPageHeader
        icon={UserRound}
        title={user.name || `User #${user.id}`}
        subtitle={`#${user.id} • joined ${date(user.createdAt)} • last login ${date(user.lastLoginAt)}${user.signupSource ? ` • via ${user.signupSource.toLowerCase().replace(/_/g, " ")}` : ""}`}
        right={
          <>
            <StatusPill status={user.status} />
            {user.isStaff && <StatusPill status="Staff" tone="blue" />}
            {user.emailVerifiedAt ? <StatusPill status="Email verified" tone="green" /> : user.email ? <StatusPill status="Email unverified" tone="amber" /> : null}
          </>
        }
      />

      {user.statusReason && user.status !== "ACTIVE" && (
        <ErrorBanner message={`${user.status.toLowerCase()}: ${user.statusReason} (${date(user.statusChangedAt)})`} />
      )}
      {notice && <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-700 dark:text-emerald-300">{notice}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card
            title="Account"
            right={
              canEdit && (
                <button disabled={!changeCount} onClick={() => setDialog({ kind: "edit", changes })} className={buttonClass("primary")}>
                  Save {changeCount ? `${changeCount} change${changeCount > 1 ? "s" : ""}` : ""}
                </button>
              )
            }
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {(["name", "mobileNumber", "email"] as const).map((key) => (
                <label key={key}>
                  <span className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    {key === "mobileNumber" ? "Mobile" : key === "email" ? "Email" : "Name"}
                  </span>
                  <input
                    disabled={!canEdit}
                    value={form[key]}
                    onChange={(e) => setForm((prev) => ({ ...prev, [key]: e.target.value }))}
                    className={inputClass}
                  />
                </label>
              ))}
            </div>
            <p className="mt-2 text-[11px] text-slate-500">Changing the email marks it unverified. Mobile and email must not belong to another account.</p>
          </Card>

          <Card title={`Listings (${user.counts.listings})`} right={
              user.counts.listings > 0 && (
                <Link href={`/admin/property-listings?owner=${user.id}`} className="text-xs text-rose-600 hover:underline">
                  See all →
                </Link>
              )
            }>
            {user.listings.length === 0 ? (
              <p className="text-xs text-slate-500">No property listings.</p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {user.listings.map((l) => (
                  <li key={l.id} className="py-2 flex items-center justify-between gap-3 text-xs">
                    <Link href={`/admin/property-listings/${l.id}`} className="font-medium text-slate-800 dark:text-slate-200 hover:text-rose-600 truncate">
                      {l.title}
                    </Link>
                    <span className="flex items-center gap-2 shrink-0">
                      <span className="text-slate-400">{l.cityName}</span>
                      <StatusPill status={l.isDeleted ? "DELETED" : l.status} />
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title="Credit ledger">
            {user.ledger.length === 0 ? (
              <p className="text-xs text-slate-500">No credit movements.</p>
            ) : (
              <table className="w-full text-xs">
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {user.ledger.map((t) => (
                    <tr key={t.id}>
                      <td className="py-2 text-slate-500 font-mono text-[11px] w-28">{date(t.createdAt)}</td>
                      <td className="py-2">
                        {LEDGER_LABEL[t.reason] ?? t.reason}
                        {t.note && <div className="text-[10px] text-slate-400">{t.note}</div>}
                      </td>
                      <td className={`py-2 text-right font-mono font-semibold ${t.change > 0 ? "text-emerald-600" : "text-rose-600"}`}>
                        {t.change > 0 ? `+${t.change}` : t.change}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>

          <Card title="Admin history">
            <AuditHistory entries={user.history} formatDate={(d) => date(d)} />
          </Card>
        </div>

        <div className="space-y-6">
          <Card title="Credits">
            <div className="text-3xl font-bold text-emerald-600 dark:text-emerald-400">{user.credits.toLocaleString(DISPLAY_LOCALE)}</div>
            <div className="text-[11px] text-slate-500 mb-3">
              {user.counts.unlocks} contact unlocks • {user.counts.leadsAsBuyer} enquiries sent
            </div>
            {canCredits && (
              <div className="flex gap-2">
                <input
                  value={creditInput}
                  onChange={(e) => setCreditInput(e.target.value.replace(/[^\d-]/g, ""))}
                  placeholder="+50 or -25"
                  className={inputClass}
                />
                <button disabled={!creditValid} onClick={() => setDialog({ kind: "credits", amount: creditAmount })} className={buttonClass("primary")}>
                  <Coins className="w-3.5 h-3.5" /> Apply
                </button>
              </div>
            )}
            <p className="mt-2 text-[10px] text-slate-400">Over 500 credits needs a super admin. The balance cannot go below 0.</p>
          </Card>

          <Card title="Account actions">
            <div className="flex flex-col gap-2">
              {canEdit && user.email && !user.emailVerifiedAt && (
                <button onClick={() => setDialog({ kind: "verify" })} className={buttonClass("ok")}>
                  <BadgeCheck className="w-3.5 h-3.5" /> Mark email verified
                </button>
              )}
              {canEdit && user.email && (
                <button onClick={() => setDialog({ kind: "reset" })} className={buttonClass()}>
                  <KeyRound className="w-3.5 h-3.5" /> Send password reset code
                </button>
              )}
              {canEdit && (
                <button onClick={() => setDialog({ kind: "signout" })} className={buttonClass("warn")}>
                  <LogOut className="w-3.5 h-3.5" /> Sign out everywhere
                </button>
              )}
              {canStatus &&
                (user.status === "ACTIVE" ? (
                  <>
                    <button onClick={() => setDialog({ kind: "status", status: "SUSPENDED" })} className={buttonClass("warn")}>
                      <ShieldBan className="w-3.5 h-3.5" /> Suspend
                    </button>
                    <button onClick={() => setDialog({ kind: "status", status: "BLOCKED" })} className={buttonClass("danger")}>
                      <ShieldBan className="w-3.5 h-3.5" /> Block
                    </button>
                  </>
                ) : (
                  <button onClick={() => setDialog({ kind: "status", status: "ACTIVE" })} className={buttonClass("ok")}>
                    Restore access
                  </button>
                ))}
            </div>
            {user.sessionsRevokedAt && <p className="mt-3 text-[10px] text-slate-400">Last signed out by admin {date(user.sessionsRevokedAt)}</p>}
          </Card>

          {user.organizations.length > 0 && (
            <Card title="Organizations">
              <ul className="text-xs space-y-1">
                {user.organizations.map((o) => (
                  <li key={o.id}>{o.name}</li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      </div>

      {dialog && (
        <ReasonDialog
          title={dialogTitle[dialog.kind]}
          description={
            dialog.kind === "edit" ? (
              <ul className="font-mono text-[11px] space-y-0.5">
                {Object.entries(dialog.changes).map(([k, v]) => (
                  <li key={k}>
                    {k}: {String(user[k as keyof AdminUserDetail] ?? "—")} → {String(v ?? "—")}
                  </li>
                ))}
              </ul>
            ) : dialog.kind === "credits" ? (
              `${dialog.amount > 0 ? "Grant" : "Deduct"} ${Math.abs(dialog.amount)} credits: ${user.credits} → ${user.credits + dialog.amount}.`
            ) : dialog.kind === "signout" ? (
              "Every device is logged out at once; the user can log in again with their password."
            ) : dialog.kind === "reset" ? (
              `A reset code is emailed to ${user.email}.`
            ) : dialog.kind === "status" ? (
              dialog.status === "ACTIVE" ? "The user can sign in again." : "The user is signed out everywhere and cannot sign in until restored."
            ) : undefined
          }
          confirmLabel="Confirm"
          tone={dialog.kind === "status" && dialog.status !== "ACTIVE" ? "danger" : "primary"}
          requireReason={!(dialog.kind === "status" && dialog.status === "ACTIVE")}
          onConfirm={run}
          onClose={() => setDialog(null)}
        />
      )}
    </div>
  );
}
