"use client";

import React from "react";
import { toast } from "sonner";
import { Loader2, Mail, MessageCircle, Phone } from "lucide-react";
import { CARD_CONTACT_BUTTON, CARD_CONTACT_LABEL } from "@/components/common/cardContactStyle";
import { APP_CONFIG } from "@/constants/app-config";
import { useGetUnlockedFlatmateContactQuery, useUnlockFlatmateContactMutation } from "@/features/flatmates/api";
import { getStoredUserContact } from "@/lib/auth/storedUser";
import { loginUrlForCurrentPage } from "@/lib/auth/loginRedirect";
import { displayMobile, intlMobile } from "@/lib/money";
import { isCreditGateError, requestQuickSignup } from "@/lib/quickSignup";
import type { FlatmateListing } from "@/types/flatmate.types";
import { trackContactTap } from "@/lib/contactTracking";

const noopSubscribe = () => () => {};

export type FlatmateContact = { name?: string; mobileNumber?: string | null; email?: string | null };

/**
 * One "View Contact" state for a flatmate listing, shared by every button on the detail page.
 * Same flow as properties and the directories: one tap → quick signup if signed out → unlock
 * (credits charged server-side; short of credits opens the shared buy-credits popup) → the
 * number shows in place. No confirmation popup. Already unlocked → shown straight away.
 */
export function useFlatmateContact(listingId: number | undefined) {
  const hasToken = React.useSyncExternalStore(
    noopSubscribe,
    () => Boolean(localStorage.getItem(APP_CONFIG.AUTH.TOKEN_KEY)),
    () => false,
  );

  const { data: unlocked } = useGetUnlockedFlatmateContactQuery(listingId ?? 0, { skip: !listingId || !hasToken });
  const [unlock, { isLoading }] = useUnlockFlatmateContactMutation();
  const [revealed, setRevealed] = React.useState<FlatmateContact | null>(null);

  const already = unlocked?.data?.unlocked ? unlocked.data : null;
  const contact = revealed ?? already;

  const reveal = React.useCallback(async () => {
    if (!listingId || isLoading) return;
    if (!getStoredUserContact() && !(await requestQuickSignup({ what: "the contact", fallbackHref: loginUrlForCurrentPage() }))) {
      return;
    }
    try {
      const res = await unlock(listingId).unwrap();
      if (!res?.data?.mobileNumber && !res?.data?.email) {
        toast.error("This listing hasn't added a contact yet.");
        return;
      }
      setRevealed(res.data);
    } catch (err) {
      if (isCreditGateError((err as { data?: unknown })?.data)) return; // verify / buy-credits popup already open
      toast.error((err as { data?: { message?: string } })?.data?.message || "Couldn't load the contact. Please try again.");
    }
  }, [listingId, isLoading, unlock]);

  return { contact, loading: isLoading, reveal };
}

/**
 * The contact block: "View Contact" until revealed, then Call (the number) + WhatsApp (+ email),
 * the same buttons architects, construction and pandit profiles show.
 */
export function FlatmateContactActions({
  listing,
  state,
  compact = false,
}: {
  listing: FlatmateListing;
  state: ReturnType<typeof useFlatmateContact>;
  /** Mobile bottom bar: one row, no email line. */
  compact?: boolean;
}) {
  const { contact, loading, reveal } = state;
  const posterName = listing.profile?.displayName?.split(" ")[0] || "there";

  if (!contact) {
    return (
      <button
        type="button"
        onClick={() => void reveal()}
        disabled={loading}
        className={`${CARD_CONTACT_BUTTON.full} ${compact ? "h-11" : "h-12"} gap-1.5 disabled:opacity-60`}
      >
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Phone className="h-4 w-4" />} {CARD_CONTACT_LABEL}
      </button>
    );
  }

  const phone = contact.mobileNumber ? intlMobile(contact.mobileNumber) : null;
  const waText = `Hi ${posterName}, I saw your listing "${listing.title}" on Awasio and would love to connect!`;

  return (
    <div className="space-y-2">
      {phone && (
        <div className="grid grid-cols-2 gap-2">
          <a
            href={`tel:${phone}`}
            onClick={() => trackContactTap("FLATMATE", listing.id, "CALL_CLICK")}
            className={`inline-flex ${compact ? "h-11" : "h-12"} items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-2 text-sm font-bold text-white hover:bg-emerald-700`}
          >
            <Phone className="h-4 w-4 shrink-0" />
            <span className="truncate">{displayMobile(contact.mobileNumber!)}</span>
          </a>
          <a
            href={`https://wa.me/${phone.replace(/^\+/, "")}?text=${encodeURIComponent(waText)}`}
            onClick={() => trackContactTap("FLATMATE", listing.id, "WHATSAPP_CLICK")}
            target="_blank"
            rel="noopener noreferrer"
            className={`inline-flex ${compact ? "h-11" : "h-12"} items-center justify-center gap-1.5 rounded-xl border border-emerald-300 text-sm font-bold text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-400 dark:hover:bg-emerald-950/40`}
          >
            <MessageCircle className="h-4 w-4" /> WhatsApp
          </a>
        </div>
      )}
      {contact.email && !compact && (
        <a
          href={`mailto:${contact.email}?subject=${encodeURIComponent(`About your listing "${listing.title}" on Awasio`)}`}
          className="flex items-center justify-center gap-1.5 truncate text-xs font-semibold text-slate-600 hover:text-rose-600 dark:text-slate-300"
        >
          <Mail className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{contact.email}</span>
        </a>
      )}
    </div>
  );
}
