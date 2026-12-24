"use client";

import React from "react";
import { toast } from "sonner";
import { CARD_ACTION, CARD_CONTACT_LABEL, CARD_WHATSAPP_LABEL } from "@/components/common/cardContactStyle";
import { Loader2, Phone } from "lucide-react";
import { getStoredUserContact } from "@/lib/auth/storedUser";
import { loginUrlForCurrentPage } from "@/lib/auth/loginRedirect";
import { isCreditGateError, requestQuickSignup } from "@/lib/quickSignup";
import { useRevealConstructionContactMutation } from "@/features/construction/api";
import { useRevealArchitectContactMutation } from "@/features/architect/api";
import { useRevealPanditContactMutation } from "@/features/pandit/api";
import { trackContactTap } from "@/lib/contactTracking";
import { WhatsAppIcon } from "@/components/common/WhatsAppShareButton";
import { openContactLink } from "@/lib/hooks/useGatedContact";
import { telHref as anyTelHref } from "@/lib/money";

type Kind = "construction" | "architect" | "pandit";

const HOOKS = {
  construction: useRevealConstructionContactMutation,
  architect: useRevealArchitectContactMutation,
  pandit: useRevealPanditContactMutation,
} as const;

// tel: link in the number's own country (bare 10 digits are Indian).
const telHref = (phone: string) => anyTelHref(phone);
const waHref = (phone: string, text: string) => `https://wa.me/91${phone.replace(/\D/g, "").slice(-10)}?text=${encodeURIComponent(text)}`;
const WA_TEXT = "Hi, I found you on Awasio and would like to know more.";
const WA_CLASS = CARD_ACTION.whatsapp;

/**
 * "View contact" for directory cards. Same gated flow as the profile page: logged-out visitors go to
 * login and come back; signed-in visitors get the number (the reveal call logs the lead), then tap to call.
 * Renders View contact + WhatsApp as two siblings (a fragment), so a `[&>*]:flex-1` card footer sizes both.
 */
export function CardContactButton({
  kind,
  profileId,
  withWhatsApp = true,
}: {
  kind: Kind;
  profileId: number;
  /** Ignored: card buttons use the shared CARD_ACTION style so every card matches. */
  className?: string;
  withWhatsApp?: boolean;
}) {
  const [reveal, { isLoading }] = HOOKS[kind]();
  const [phone, setPhone] = React.useState<string | null>(null);
  const [whatsapp, setWhatsapp] = React.useState<string | null>(null);
  const listingKind = kind === "construction" ? "CONSTRUCTION" : kind === "architect" ? "ARCHITECT" : "PANDIT";

  /** Returns the WhatsApp (or phone) number once revealed, or null. */
  const onClick = async (): Promise<string | null> => {
    if (phone) return whatsapp || phone;
    // Signed out: sign up in a popup here, then reveal (login page only as a fallback).
    if (
      typeof window !== "undefined" &&
      !getStoredUserContact() &&
      !(await requestQuickSignup({ what: "the contact", fallbackHref: loginUrlForCurrentPage() }))
    ) {
      return null;
    }
    try {
      const c = await reveal(profileId).unwrap();
      if (c?.phone) {
        setPhone(c.phone);
        setWhatsapp(c.whatsapp || null);
        return c.whatsapp || c.phone;
      }
      toast.error("This listing hasn't added a number yet. Send an enquiry instead.");
      return null;
    } catch (e) {
      if (isCreditGateError((e as { data?: unknown })?.data)) return null; // verify popup / buy-credits toast already shown
      toast.error((e as { data?: { message?: string } })?.data?.message || "Couldn't load the number. Send an enquiry instead.");
      return null;
    }
  };
  const onWhatsApp = async () => {
    const n = await onClick();
    if (!n) return;
    trackContactTap(listingKind, profileId, "WHATSAPP_CLICK");
    openContactLink(waHref(n, WA_TEXT), true);
  };

  const callButton = phone ? (
    <a
      href={telHref(phone)}
      onClick={() => trackContactTap(listingKind, profileId, "CALL_CLICK")}
      className={CARD_ACTION.call}
      aria-label={`Call ${phone}`}
    >
      <Phone className={CARD_ACTION.icon} aria-hidden /> <span className="truncate">{phone}</span>
    </a>
  ) : (
    <button type="button" onClick={() => void onClick()} disabled={isLoading} className={CARD_ACTION.call}>
      {isLoading ? <Loader2 className={`${CARD_ACTION.icon} animate-spin`} aria-hidden /> : <Phone className={CARD_ACTION.icon} aria-hidden />} {CARD_CONTACT_LABEL}
    </button>
  );
  if (!withWhatsApp) return callButton;
  const n = whatsapp || phone;
  return (
    <>
      {callButton}
      {n ? (
        <a
          href={waHref(n, WA_TEXT)}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => trackContactTap(listingKind, profileId, "WHATSAPP_CLICK")}
          className={WA_CLASS}
          aria-label="Chat on WhatsApp"
        >
          <WhatsAppIcon className={CARD_ACTION.icon} /> {CARD_WHATSAPP_LABEL}
        </a>
      ) : (
        <button type="button" onClick={onWhatsApp} disabled={isLoading} className={WA_CLASS} aria-label="Chat on WhatsApp">
          <WhatsAppIcon className={CARD_ACTION.icon} /> {CARD_WHATSAPP_LABEL}
        </button>
      )}
    </>
  );
}
