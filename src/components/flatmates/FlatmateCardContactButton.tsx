"use client";

import React from "react";
import { toast } from "sonner";
import { Loader2, Phone } from "lucide-react";
import { CARD_CONTACT_LABEL } from "@/components/common/cardContactStyle";
import { getStoredUserContact } from "@/lib/auth/storedUser";
import { loginUrlForCurrentPage } from "@/lib/auth/loginRedirect";
import { isCreditGateError, requestQuickSignup } from "@/lib/quickSignup";
import { useUnlockFlatmateContactMutation } from "@/features/flatmates/api";
import { intlMobile } from "@/lib/money";
import { trackContactTap } from "@/lib/contactTracking";

/**
 * "View Contact" on a flatmate card, same inline flow as every other card (CardContactButton):
 * signed out → quick-signup popup; signed in → unlock (credits charged server-side), then the
 * button becomes the number and taps to call. No separate contact popup.
 */
export function FlatmateCardContactButton({ listingId, className }: { listingId: number; className: string }) {
  const [unlock, { isLoading }] = useUnlockFlatmateContactMutation();
  const [phone, setPhone] = React.useState<string | null>(null);

  const onClick = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (
      typeof window !== "undefined" &&
      !getStoredUserContact() &&
      !(await requestQuickSignup({ what: "the contact", fallbackHref: loginUrlForCurrentPage() }))
    ) {
      return;
    }
    try {
      const res = await unlock(listingId).unwrap();
      const n = res?.data?.mobileNumber;
      if (n) setPhone(n);
      else toast.error("This listing hasn't added a number yet. Open it to send a request instead.");
    } catch (err) {
      if (isCreditGateError((err as { data?: unknown })?.data)) return; // verify popup / buy-credits toast already shown
      toast.error((err as { data?: { message?: string } })?.data?.message || "Couldn't load the number. Please try again.");
    }
  };

  return phone ? (
    <a
      href={`tel:${intlMobile(phone)}`}
      onClick={(e) => {
        e.stopPropagation();
        trackContactTap("FLATMATE", listingId, "CALL_CLICK");
      }}
      className={`${className} gap-1.5`}
      aria-label={`Call ${phone}`}
    >
      <Phone className="h-3.5 w-3.5" aria-hidden /> {phone}
    </a>
  ) : (
    <button type="button" onClick={onClick} disabled={isLoading} className={`${className} gap-1.5 disabled:opacity-60`}>
      {isLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <Phone className="h-3.5 w-3.5" aria-hidden />}{" "}
      {CARD_CONTACT_LABEL}
    </button>
  );
}
