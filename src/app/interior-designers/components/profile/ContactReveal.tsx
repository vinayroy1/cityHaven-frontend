"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { isCreditGateError, requestQuickSignup } from "@/lib/quickSignup";
import { signupRedirectPath, useAutoRevealOnReturn } from "@/lib/signupRedirect";
import { interiorProfilePath } from "@/lib/interiors/profileUrl";
import { toast } from "sonner";
import { CARD_ACTION, CARD_CONTACT_BUTTON, CARD_CONTACT_LABEL, CARD_WHATSAPP_LABEL } from "@/components/common/cardContactStyle";
import { Loader2, MessageCircle, Phone } from "lucide-react";
import { useRevealInteriorContactMutation } from "@/features/interiors/api";
import { APP_CONFIG } from "@/constants/app-config";
import type { InteriorProfile } from "@/types/interior.types";
import { profileName, telHref, waHref } from "./utils";
import { trackContactHref } from "@/lib/contactTracking";
import { WhatsAppIcon } from "@/components/common/WhatsAppShareButton";
import { openContactLink } from "@/lib/hooks/useGatedContact";

type Ctx = {
  phone: string | null;
  whatsapp: string | null;
  /** Business email: only after reveal (never in the public payload, so scrapers can't harvest it). */
  email: string | null;
  loading: boolean;
  /** Fetches the number (login required). Resolves to the contact, or null if it couldn't be shown. */
  reveal: () => Promise<Revealed | null>;
  waText: string;
  /** Logs a call / WhatsApp tap for the admin Owner leads report. */
  track: (href: string) => void;
};

type Revealed = { phone: string | null; whatsapp: string | null; email: string | null; branches: { id: number; phone: string | null }[] };

const ContactCtx = createContext<Ctx | null>(null);

/** Shares one "view contact" state across the hero, sidebar, contact section and mobile bar. */
export function InteriorContactProvider({ profile, children }: { profile: InteriorProfile; children: ReactNode }) {
  const [trigger, { isLoading }] = useRevealInteriorContactMutation();
  const [revealed, setRevealed] = useState<Revealed | null>(null);

  // Like property listings, the number is never shown up front: only after login, via the reveal call
  // (which logs the lead and is where credits will be charged).
  const phone = revealed?.phone ?? null;
  const whatsapp = revealed?.whatsapp ?? phone;

  const reveal = useCallback(async () => {
    if (revealed) return revealed;
    const token = typeof window !== "undefined" ? window.localStorage.getItem(APP_CONFIG.AUTH.TOKEN_KEY) : null;
    // Signed out: sign up in a popup here, then carry on (full signup page only as a fallback).
    if (
      !token &&
      !(await requestQuickSignup({
        what: "the contact",
        fallbackHref: signupRedirectPath(interiorProfilePath(profile), { autoReveal: true }),
      }))
    ) {
      return null;
    }
    try {
      const data = await trigger(profile.id).unwrap();
      const next: Revealed = { phone: data.phone, whatsapp: data.whatsapp || data.phone, email: data.email ?? null, branches: data.branches ?? [] };
      setRevealed(next);
      return next;
    } catch (err) {
      if (isCreditGateError((err as { data?: unknown })?.data)) return null; // verify popup / buy-credits toast already shown
      toast.error((err as { data?: { message?: string } })?.data?.message || "Couldn't load the contact. Please send a quote request instead.");
      return null;
    }
  }, [revealed, trigger, profile]);

  // Back from signup / login: show the number without another tap (profile page only, not list cards).
  useAutoRevealOnReturn(reveal, { onlyOnPath: interiorProfilePath(profile) });

  const value = useMemo<Ctx>(
    () => ({
      phone,
      whatsapp,
      email: revealed?.email ?? null,
      loading: isLoading,
      reveal,
      waText: `Hi ${profileName(profile)}, I found you on Awasio and would like a quote.`,
      track: (href: string) => trackContactHref("INTERIOR", profile.id, href),
    }),
    [phone, whatsapp, revealed, isLoading, reveal, profile],
  );
  return <ContactCtx.Provider value={value}>{children}</ContactCtx.Provider>;
}

/** The revealed business email (null until View Contact). Safe outside the provider. */
export function useRevealedInteriorEmail() {
  return useContext(ContactCtx)?.email ?? null;
}

function useContact() {
  const ctx = useContext(ContactCtx);
  if (!ctx) throw new Error("InteriorContactProvider missing");
  return ctx;
}

type Variant = "hero" | "card" | "bar";

const STYLES: Record<Variant, { call: string; wa: string; wrap: string }> = {
  hero: {
    wrap: "flex flex-wrap gap-2",
    call: `${CARD_CONTACT_BUTTON.full} h-11 w-auto px-4`,
    wa: "inline-flex min-h-11 items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 text-sm font-semibold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300",
  },
  card: {
    // Stacked full-width: side by side, a revealed number ("+91 98765 43210") did not fit half a 340px card.
    wrap: "mt-5 grid grid-cols-1 gap-2.5",
    call: `${CARD_CONTACT_BUTTON.full} !h-12 whitespace-nowrap`,
    wa: "inline-flex h-12 w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-emerald-200 bg-emerald-50/60 text-sm font-semibold text-emerald-800 hover:bg-emerald-50 dark:border-emerald-900 dark:text-emerald-300 dark:hover:bg-emerald-950/40",
  },
  bar: {
    wrap: "flex shrink-0 gap-2",
    call: `${CARD_CONTACT_BUTTON.full} h-12 w-auto flex-1`,
    wa: "flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300",
  },
};

/** "View contact" (→ Call once revealed) + WhatsApp. Before login/reveal, both buttons fetch the number first. */
export function ContactButtons({ variant }: { variant: Variant }) {
  const { phone, whatsapp, loading, reveal, waText, track } = useContact();
  const s = STYLES[variant];

  const onView = async () => {
    const c = await reveal();
    if (c?.phone && variant === "bar") {
      track("tel:");
      window.location.href = telHref(c.phone);
    }
  };
  const onWa = async () => {
    const c = await reveal();
    const n = c?.whatsapp || c?.phone;
    if (n) {
      track("wa.me");
      window.location.href = waHref(n, waText);
    }
  };

  return (
    <div className={s.wrap}>
      {phone ? (
        <a href={telHref(phone)} onClick={() => track("tel:")} className={s.call} aria-label={`Call ${phone}`}>
          <Phone className="h-4 w-4" aria-hidden /> {variant === "bar" ? "Call" : phone}
        </a>
      ) : (
        <button type="button" onClick={onView} disabled={loading} className={s.call}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Phone className="h-4 w-4" aria-hidden />}
          {CARD_CONTACT_LABEL}
        </button>
      )}
      {whatsapp ? (
        <a href={waHref(whatsapp, waText)} onClick={() => track("wa.me")} target="_blank" rel="noopener noreferrer" className={s.wa} aria-label="WhatsApp">
          <MessageCircle className="h-4 w-4" aria-hidden /> {variant === "bar" ? null : "WhatsApp"}
        </a>
      ) : (
        <button type="button" onClick={onWa} disabled={loading} className={s.wa} aria-label="WhatsApp">
          <MessageCircle className="h-4 w-4" aria-hidden /> {variant === "bar" ? null : "WhatsApp"}
        </button>
      )}
    </div>
  );
}

/** Single "View contact" button for directory cards: same login + reveal flow, then shows / dials the number. */
export function ViewContactButton({
  profile,
  className,
  withWhatsApp = false,
}: {
  profile: InteriorProfile;
  className?: string;
  /** Add a green WhatsApp button beside it (list cards); it reveals first, then opens the chat. */
  withWhatsApp?: boolean;
}) {
  return (
    <InteriorContactProvider profile={profile}>
      <ViewContactInner className={className} />
      {withWhatsApp && <CardWhatsAppInner />}
    </InteriorContactProvider>
  );
}

const CARD_WA_CLASS = CARD_ACTION.whatsapp;

function CardWhatsAppInner() {
  const { whatsapp, loading, reveal, waText, track } = useContact();
  if (whatsapp) {
    return (
      <a href={waHref(whatsapp, waText)} onClick={() => track("wa.me")} target="_blank" rel="noopener noreferrer" className={CARD_WA_CLASS} aria-label="Chat on WhatsApp">
        <WhatsAppIcon className={CARD_ACTION.icon} /> {CARD_WHATSAPP_LABEL}
      </a>
    );
  }
  const onClick = async () => {
    const c = await reveal();
    const n = c?.whatsapp || c?.phone;
    if (!n) return;
    track("wa.me");
    openContactLink(waHref(n, waText), true);
  };
  return (
    <button type="button" onClick={onClick} disabled={loading} className={CARD_WA_CLASS} aria-label="Chat on WhatsApp">
      <WhatsAppIcon className={CARD_ACTION.icon} /> {CARD_WHATSAPP_LABEL}
    </button>
  );
}

function ViewContactInner({ className }: { className?: string }) {
  const { phone, loading, reveal, track } = useContact();
  return phone ? (
    <a href={telHref(phone)} onClick={() => track("tel:")} className={className} aria-label={`Call ${phone}`}>
      <Phone className={CARD_ACTION.icon} aria-hidden /> <span className="truncate">{phone}</span>
    </a>
  ) : (
    <button type="button" onClick={() => void reveal()} disabled={loading} className={className}>
      {loading ? <Loader2 className={`${CARD_ACTION.icon} animate-spin`} aria-hidden /> : <Phone className={CARD_ACTION.icon} aria-hidden />} {CARD_CONTACT_LABEL}
    </button>
  );
}

/**
 * "Call branch": branch numbers aren't in the page. Goes through the same login + reveal as "View contact"
 * (one gated place to log the lead and, later, charge credits), then dials that branch.
 */
export function BranchCallButton({ branchId, className }: { branchId: number; className?: string }) {
  const { reveal, loading, track } = useContact();
  const [shown, setShown] = useState<string | null>(null);
  const onClick = async () => {
    const c = await reveal();
    if (!c) return;
    const n = c.branches.find((b) => b.id === branchId)?.phone || c.phone;
    if (!n) return toast.error("This branch hasn't added a number yet.");
    setShown(n);
    track("tel:");
    window.location.href = telHref(n);
  };
  return shown ? (
    <a href={telHref(shown)} onClick={() => track("tel:")} className={className}>
      <Phone className="h-4 w-4" aria-hidden /> {shown}
    </a>
  ) : (
    <button type="button" onClick={onClick} disabled={loading} className={className}>
      {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Phone className="h-4 w-4" aria-hidden />} Call branch
    </button>
  );
}
