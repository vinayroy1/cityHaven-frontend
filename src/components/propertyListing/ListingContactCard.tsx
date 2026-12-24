"use client";

import React from "react";
import { Mail, Phone, UserRound } from "lucide-react";
import { getCountry, type CountryCode } from "@/config/countries";
import { normaliseMobile } from "@/lib/quickSignup";
import { cn } from "@/components/ui/utils";
import { inputBase, fieldLabel, errorText } from "./theme";

/**
 * Step 1, logged-out posters only: name, mobile + email. Kept in this browser (not on the listing). At publish they
 * pre-fill the signup popup, so only a password is left; they're also recorded on the listing funnel so a
 * poster who stops can be followed up.
 */
export type ListingContact = { name: string; mobile: string; email: string };

const KEY = "awasio.listingContact";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function loadListingContact(): ListingContact {
  if (typeof window === "undefined") return { name: "", mobile: "", email: "" };
  try {
    const v = JSON.parse(window.localStorage.getItem(KEY) || "{}") as Partial<ListingContact>;
    return { name: String(v.name ?? ""), mobile: String(v.mobile ?? ""), email: String(v.email ?? "") };
  } catch {
    return { name: "", mobile: "", email: "" };
  }
}

export function saveListingContact(c: ListingContact) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(c));
  } catch {
    // private mode: fine, the popup just isn't pre-filled
  }
}

/** Errors per field, or null when both are valid. `mobile` comes back normalised. */
export type ListingContactErrors = { name?: string; mobile?: string; email?: string };

export function checkListingContact(c: ListingContact, country: CountryCode): ListingContactErrors | { ok: string } {
  const m = normaliseMobile(c.mobile, country);
  const errs: ListingContactErrors = {};
  if (c.name.trim().length < 2) errs.name = "Enter your full name.";
  if (!m) errs.mobile = `Enter a valid ${getCountry(country).name} mobile number (e.g. ${getCountry(country).phoneExample}).`;
  if (!EMAIL_RE.test(c.email.trim())) errs.email = "Enter a valid email address.";
  return errs.name || errs.mobile || errs.email ? errs : { ok: m! };
}

export function ListingContactCard({
  value,
  onChange,
  country,
  errors,
}: {
  value: ListingContact;
  onChange: (v: ListingContact) => void;
  country: CountryCode;
  errors: ListingContactErrors;
}) {
  const c = getCountry(country);
  const box = cn(inputBase, "h-11 rounded-xl border-slate-200 bg-white text-base shadow-2xs sm:text-sm dark:border-slate-700 dark:bg-slate-900");
  return (
    <section id="listing-contact" className="scroll-mt-24 space-y-4 rounded-2xl border border-slate-200/90 bg-slate-50/50 p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900/40">
      <div>
        <h3 className="flex items-center gap-2 text-[15px] font-semibold text-slate-900 dark:text-white">
          <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
          Your contact details
        </h3>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Interested people reach you here. Your number stays hidden until you allow it.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="min-w-0 space-y-1.5 sm:col-span-2">
          <span className={fieldLabel}>
            Your name <span className="text-rose-500">*</span>
          </span>
          <div className="relative">
            <UserRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              className={cn(box, "pl-9", errors.name && "border-rose-400")}
              type="text"
              autoComplete="name"
              autoCapitalize="words"
              placeholder="Full name"
              value={value.name}
              onChange={(e) => onChange({ ...value, name: e.target.value })}
            />
          </div>
          {errors.name && <p className={errorText}>{errors.name}</p>}
        </label>
        <label className="min-w-0 space-y-1.5">
          <span className={fieldLabel}>
            Mobile number <span className="text-rose-500">*</span>
          </span>
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 flex -translate-y-1/2 items-center gap-1.5 text-sm text-slate-500">
              <Phone className="h-4 w-4" /> {c.phoneCode}
            </span>
            <input
              className={cn(box, "pl-[4.6rem]", errors.mobile && "border-rose-400")}
              type="tel"
              inputMode="tel"
              autoComplete="tel-national"
              placeholder={c.phoneExample}
              value={value.mobile}
              onChange={(e) => onChange({ ...value, mobile: e.target.value })}
            />
          </div>
          {errors.mobile && <p className={errorText}>{errors.mobile}</p>}
        </label>
        <label className="min-w-0 space-y-1.5">
          <span className={fieldLabel}>
            Email <span className="text-rose-500">*</span>
          </span>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              className={cn(box, "pl-9", errors.email && "border-rose-400")}
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={value.email}
              onChange={(e) => onChange({ ...value, email: e.target.value })}
            />
          </div>
          {errors.email && <p className={errorText}>{errors.email}</p>}
        </label>
      </div>
    </section>
  );
}
