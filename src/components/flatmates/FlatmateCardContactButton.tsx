"use client";

import React from "react";
import { toast } from "sonner";
import { Loader2, Phone } from "lucide-react";
import { CARD_ACTION, CARD_CONTACT_LABEL, CARD_WHATSAPP_LABEL } from "@/components/common/cardContactStyle";
import { getStoredUserContact } from "@/lib/auth/storedUser";
import { loginUrlForCurrentPage } from "@/lib/auth/loginRedirect";
import { isCreditGateError, requestQuickSignup } from "@/lib/quickSignup";
import { useUnlockFlatmateContactMutation } from "@/features/flatmates/api";
import { intlMobile, whatsappNumber } from "@/lib/money";
import { WhatsAppIcon } from "@/components/common/WhatsAppShareButton";
import { openContactLink } from "@/lib/hooks/useGatedContact";
import { trackContactTap } from "@/lib/contactTracking";

/**
 * "View Contact" on a flatmate card, same inline flow as every other card (CardContactButton):
 * signed out → quick-signup popup; signed in → unlock (credits charged server-side), then the
 * button becomes the number and taps to call. No separate contact popup.
 * The WhatsApp button beside it runs the same unlock, then opens a WhatsApp chat with the lister.
 */
export function FlatmateCardContactButton({
  listingId,
  className,
  fill = false,
}: {
  listingId: number;
  className: string;
  /** Fill the row: both buttons share the width and WhatsApp always shows its label. */
  fill?: boolean;
}) {
  const [unlock, { isLoading }] = useUnlockFlatmateContactMutation();
  const [phone, setPhone] = React.useState<string | null>(null);

  const waHref = (n: string) =>
    `https://wa.me/${whatsappNumber(n)}?text=${encodeURIComponent("Hi, I saw your flatmate listing on Awasio. Is it still available?")}`;

  /** Returns the number once revealed (or null). */
  const reveal = async (e: React.MouseEvent): Promise<string | null> => {
    e.preventDefault();
    e.stopPropagation();
    if (phone) return phone;
    if (
      typeof window !== "undefined" &&
      !getStoredUserContact() &&
      !(await requestQuickSignup({ what: "the contact", fallbackHref: loginUrlForCurrentPage() }))
    ) {
      return null;
    }
    try {
      const res = await unlock(listingId).unwrap();
      const n = res?.data?.mobileNumber;
      if (n) setPhone(n);
      else toast.error("This listing hasn't added a number yet. Open it to send a request instead.");
      return n ?? null;
    } catch (err) {
      if (isCreditGateError((err as { data?: unknown })?.data)) return null; // verify popup / buy-credits toast already shown
      toast.error((err as { data?: { message?: string } })?.data?.message || "Couldn't load the number. Please try again.");
      return null;
    }
  };

  const onClick = (e: React.MouseEvent) => void reveal(e);
  const onWhatsApp = async (e: React.MouseEvent) => {
    const n = await reveal(e);
    if (!n) return;
    trackContactTap("FLATMATE", listingId, "WHATSAPP_CLICK");
    openContactLink(waHref(n), true);
  };

  // Icon only in tight cards; inside a wide @container card (search list on desktop) it gets its label.
  const waButtonClass = fill
    ? CARD_ACTION.whatsapp
    : "relative z-20 inline-flex h-8 w-8 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-b from-[#1fb75c] to-[#13924a] text-xs font-semibold text-white shadow-xs transition hover:from-[#1aa653] hover:to-[#0f7f3f] active:scale-[0.97] disabled:opacity-60 @xl:w-auto @xl:px-3";
  const whatsAppButton = phone ? (
    <a
      href={waHref(phone)}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => {
        e.stopPropagation();
        trackContactTap("FLATMATE", listingId, "WHATSAPP_CLICK");
      }}
      className={waButtonClass}
      aria-label="Chat on WhatsApp"
      title="Chat on WhatsApp"
    >
      <WhatsAppIcon className={CARD_ACTION.icon} />
      <span className={fill ? "" : "hidden @xl:inline"}>{CARD_WHATSAPP_LABEL}</span>
    </a>
  ) : (
    <button
      type="button"
      onClick={onWhatsApp}
      disabled={isLoading}
      className={waButtonClass}
      aria-label="Chat on WhatsApp"
      title="Chat on WhatsApp"
    >
      <WhatsAppIcon className={CARD_ACTION.icon} />
      <span className={fill ? "" : "hidden @xl:inline"}>{CARD_WHATSAPP_LABEL}</span>
    </button>
  );

  const contactButton = phone ? (
    <a
      href={`tel:${intlMobile(phone)}`}
      onClick={(e) => {
        e.stopPropagation();
        trackContactTap("FLATMATE", listingId, "CALL_CLICK");
      }}
      className={fill ? CARD_ACTION.call : `${className} gap-1.5`}
      aria-label={`Call ${phone}`}
    >
      <Phone className={fill ? CARD_ACTION.icon : "h-3.5 w-3.5 shrink-0"} aria-hidden /> {phone}
    </a>
  ) : (
    <button type="button" onClick={onClick} disabled={isLoading} className={fill ? CARD_ACTION.call : `${className} gap-1.5 disabled:opacity-60`}>
      {isLoading ? <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden /> : <Phone className={fill ? CARD_ACTION.icon : "h-3.5 w-3.5 shrink-0"} aria-hidden />}{" "}
      {CARD_CONTACT_LABEL}
    </button>
  );

  return (
    <span className={fill ? CARD_ACTION.row : "inline-flex shrink-0 items-center gap-1.5"}>
      {contactButton}
      {whatsAppButton}
    </span>
  );
}
