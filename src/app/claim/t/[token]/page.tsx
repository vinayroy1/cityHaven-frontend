"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { BadgeCheck, Building2, CheckCircle2, Clock, Eye, EyeOff, Loader2, LockKeyhole, ShieldCheck } from "lucide-react";
import { HeaderNav } from "@/app/homePage/components/HeaderNav";
import { APP_CONFIG } from "@/constants/app-config";
import { projectDetailPath } from "@/app/new-projects/lib/projectUrls";
import { inputBase, fieldLabel, errorText } from "@/components/propertyListing/theme";
import { cn } from "@/components/ui/utils";

/**
 * What the WhatsApp "manage your project" link opens: /claim/t/<token>.
 * The builder sets a password (and name / email) and the project moves into their account.
 */

type InviteState = "READY" | "USED" | "EXPIRED" | "ALREADY_MANAGED" | "LOGIN_REQUIRED";
type Invite = {
  project: { id: number; name: string; slug: string; developerName: string; locality: string | null; cityName: string | null; countryCode: string | null };
  phone: string;
  state: InviteState;
  hasAccount: boolean;
  name: string | null;
};

const API = `${APP_CONFIG.API.BASE_URL}/v1/projects/claim-invite`;
const input = cn(inputBase, "text-base sm:text-sm");

export default function ClaimInvitePage() {
  const token = String(useParams()?.token ?? "");
  const [invite, setInvite] = useState<Invite | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ slug: string; countryCode: string | null; name: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch(`${API}/${encodeURIComponent(token)}`)
      .then(async (r) => {
        const body = await r.json().catch(() => ({}));
        if (cancelled) return;
        if (!r.ok) return setLoadError(body?.message || "This link is not valid.");
        setInvite(body.data);
        if (body.data?.name) setName(body.data.name);
      })
      .catch(() => !cancelled && setLoadError("No connection. Please try again."));
    return () => {
      cancelled = true;
    };
  }, [token]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (name.trim().length < 2) return setError("Enter your name.");
    if (password.length < 8) return setError("Use at least 8 characters for the password.");
    setBusy(true);
    try {
      const r = await fetch(`${API}/${encodeURIComponent(token)}/accept`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ name: name.trim(), email: email.trim(), password }),
      });
      const body = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(body?.message || "Could not set up your account. Please try again.");
      const d = body.data;
      window.localStorage.setItem(APP_CONFIG.AUTH.TOKEN_KEY, d.accessToken);
      window.localStorage.setItem(APP_CONFIG.AUTH.REFRESH_TOKEN_KEY, d.refreshToken);
      window.localStorage.setItem(APP_CONFIG.AUTH.USER_KEY, JSON.stringify(d.user));
      window.dispatchEvent(new Event("auth-change"));
      setDone({ slug: d.project.slug, countryCode: d.project.countryCode, name: d.project.name });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const p = invite?.project;
  const place = p ? [p.locality, p.cityName].filter(Boolean).join(", ") : "";

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <HeaderNav />
      <main className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-64 bg-gradient-to-br from-rose-100 via-orange-50 to-amber-50 dark:from-rose-950/40 dark:via-slate-950 dark:to-slate-950" />
        <div className="relative mx-auto w-full max-w-md px-4 pb-16 pt-8 sm:pt-12">
          {loadError ? (
            <Card>
              <Clock className="mx-auto h-10 w-10 text-slate-400" />
              <h1 className="mt-3 text-center text-lg font-bold">This link doesn&apos;t work</h1>
              <p className="mt-1 text-center text-sm text-slate-500">{loadError} Reply on WhatsApp and we&apos;ll send a new one.</p>
            </Card>
          ) : !invite ? (
            <div className="flex justify-center py-20">
              <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
            </div>
          ) : done ? (
            <Card>
              <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-500" />
              <h1 className="mt-3 text-center text-xl font-black">You&apos;re all set</h1>
              <p className="mt-1 text-center text-sm text-slate-600 dark:text-slate-400">
                <b>{done.name}</b> is now in your Awasio account. Buyer enquiries will reach you directly.
              </p>
              <p className="mt-3 rounded-xl bg-slate-50 p-3 text-center text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                Next time, log in with your mobile number <b>{invite.phone}</b> and the password you just set.
              </p>
              <div className="mt-5 grid gap-2">
                <Link href={projectDetailPath({ slug: done.slug, countryCode: done.countryCode })} className="flex h-11 items-center justify-center rounded-xl bg-rose-600 font-bold text-white hover:bg-rose-700">
                  View my project
                </Link>
                <Link href="/dashboard/enquiries" className="flex h-11 items-center justify-center rounded-xl border border-slate-300 font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200">
                  See enquiries
                </Link>
              </div>
            </Card>
          ) : (
            <>
              <div className="mb-4 text-center">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-3 py-1 text-xs font-bold text-rose-600 shadow-sm ring-1 ring-rose-100 dark:bg-slate-900/80 dark:ring-rose-900">
                  <BadgeCheck className="h-3.5 w-3.5" /> Builder access
                </span>
                <h1 className="mt-3 text-2xl font-black tracking-tight">Manage your project on Awasio</h1>
              </div>

              <Card>
                <div className="flex items-start gap-3 rounded-2xl bg-slate-50 p-3 dark:bg-slate-800/60">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600 dark:bg-rose-950/50">
                    <Building2 className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="font-bold leading-tight">{p!.name}</p>
                    <p className="text-xs text-slate-500">{[p!.developerName, place].filter(Boolean).join(" · ")}</p>
                  </div>
                </div>

                {invite.state === "READY" ? (
                  <form onSubmit={submit} className="mt-5 space-y-3.5">
                    <p className="text-sm text-slate-600 dark:text-slate-400">
                      Set a password to manage this project and get buyer enquiries. You&apos;ll log in with <b>{invite.phone}</b>.
                    </p>
                    <div>
                      <label className={fieldLabel} htmlFor="ci-name">Your name</label>
                      <input id="ci-name" className={input} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" placeholder="e.g. Rahul Sharma" />
                    </div>
                    {!invite.hasAccount && (
                      <div>
                        <label className={fieldLabel} htmlFor="ci-email">Email <span className="font-normal text-slate-400">(optional, for password reset)</span></label>
                        <input id="ci-email" type="email" className={input} value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="you@company.com" />
                      </div>
                    )}
                    <div>
                      <label className={fieldLabel} htmlFor="ci-pass">Create a password</label>
                      <div className="relative">
                        <input id="ci-pass" type={show ? "text" : "password"} className={cn(input, "pr-10")} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" placeholder="At least 8 characters" />
                        <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-400" aria-label={show ? "Hide password" : "Show password"}>
                          {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>
                    {error && <p className={errorText}>{error}</p>}
                    <button type="submit" disabled={busy} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-rose-600 to-orange-500 font-black text-white shadow-lg shadow-rose-500/25 disabled:opacity-60">
                      {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <LockKeyhole className="h-5 w-5" />} Set password &amp; continue
                    </button>
                    <p className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
                      <ShieldCheck className="h-3.5 w-3.5" /> This link works once and expires 24 hours after it was sent.
                    </p>
                  </form>
                ) : (
                  <div className="mt-5 space-y-3 text-center">
                    <p className="text-sm text-slate-600 dark:text-slate-400">
                      {invite.state === "USED" && "This link was already used. Log in with your mobile number and password."}
                      {invite.state === "EXPIRED" && "This link has expired. Reply on WhatsApp and we'll send a new one."}
                      {invite.state === "ALREADY_MANAGED" && "This project is already managed from an Awasio account."}
                      {invite.state === "LOGIN_REQUIRED" && `${invite.phone} already has an Awasio account. Log in with it, then open the project to manage it.`}
                    </p>
                    {(invite.state === "USED" || invite.state === "LOGIN_REQUIRED") && (
                      <Link href={`/login?redirect=${encodeURIComponent(projectDetailPath(p!))}`} className="inline-flex h-11 items-center justify-center rounded-xl bg-rose-600 px-6 font-bold text-white">
                        Log in
                      </Link>
                    )}
                  </div>
                )}
              </Card>
            </>
          )}
        </div>
      </main>
    </div>
  );
}

function Card({ children }: { children: React.ReactNode }) {
  return <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xl shadow-rose-500/5 dark:border-slate-800 dark:bg-slate-900">{children}</div>;
}
