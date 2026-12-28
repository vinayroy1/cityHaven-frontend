"use client";
import { sizedImageUrl } from "@/app/homePage/lib/homeImage";
import { stayPath } from "@/features/stays/options";

import Link from "next/link";
import {
  BadgeCheck,
  BedDouble,
  Heart,
  Loader2,
  MapPin,
  Phone,
  Snowflake,
  Star,
} from "lucide-react";
import { toast } from "sonner";
import {
  CARD_ACTION,
  CARD_CONTACT_LABEL,
  CARD_WHATSAPP_LABEL,
} from "@/components/common/cardContactStyle";
import { openContactLink, useGatedContact } from "@/lib/hooks/useGatedContact";
import { WhatsAppIcon } from "@/components/common/WhatsAppShareButton";
import { APP_CONFIG } from "@/constants/app-config";
import { formatMoney, intlMobile, whatsappNumber } from "@/lib/money";
import { stayTypeLabel } from "@/features/stays/options";
import type { Stay } from "@/features/stays/types";
import { trackContactTap } from "@/lib/contactTracking";
import { InteriorPhotoCarousel } from "@/components/interiors/InteriorPhotoCarousel";

/** Price headline for a stay: "Free stay", "Donation", or "₹1,200 / night". */
export function stayPriceLabel(
  stay: Pick<Stay, "rooms" | "minPrice" | "countryCode">,
) {
  const rooms = stay.rooms?.filter((r) => r.isAvailable) ?? [];
  if (rooms.length && rooms.every((r) => r.isFree))
    return { main: "Free stay", sub: "" };
  if (
    rooms.length &&
    rooms.every((r) => r.isFree || r.donationBased) &&
    stay.minPrice == null
  )
    return { main: "Donation", sub: "based" };
  if (stay.minPrice == null) return { main: "Price on request", sub: "" };
  if (stay.minPrice === 0) return { main: "From Free", sub: "" };
  return { main: formatMoney(stay.minPrice, stay.countryCode), sub: "/ night" };
}

export function StayCard({
  stay,
  priority = false,
}: {
  stay: Stay;
  priority?: boolean;
}) {
  // Cover first, then property photos, then room photos; de-duplicated.
  const photos = Array.from(
    new Set(
      [stay.coverImage, ...(stay.photos ?? []), ...(stay.rooms ?? []).flatMap((r) => r.photos ?? [])].filter(
        (u): u is string => Boolean(u),
      ),
    ),
  );
  const price = stayPriceLabel(stay);
  const hasAc = stay.rooms?.some((r) => r.ac);
  const roomTypes = stay.rooms?.length ?? 0;
  const place = [stay.locality, stay.cityName].filter(Boolean).join(", ");

  return (
    <div className="group flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs transition duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-rose-900/5 dark:border-slate-800 dark:bg-slate-900">
      <Link
        href={stayPath(stay)}
        prefetch={false}
        className="flex flex-1 flex-col"
      >
        <div className="relative aspect-[16/10] overflow-hidden bg-gradient-to-br from-rose-100 via-amber-50 to-sky-100 dark:from-slate-800 dark:to-slate-900">
          <InteriorPhotoCarousel
            photos={photos}
            alt={stay.name}
            renderImage={(src, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={sizedImageUrl(src, 640)}
                fetchPriority={priority && i === 0 ? "high" : undefined}
                decoding="async"
                alt={stay.name}
                loading={priority || i > 0 ? "eager" : "lazy"}
                className="pointer-events-none h-full w-full object-cover transition duration-500 group-hover:scale-105"
              />
            )}
            fallback={
              <div className="flex h-full items-center justify-center text-rose-300">
                <BedDouble className="h-12 w-12" />
              </div>
            }
          />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/60 to-transparent" />
          <span className="absolute left-3 top-3 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-bold text-slate-800 shadow-sm backdrop-blur">
            {stayTypeLabel(stay.type)}
          </span>
          {stay.isVerified && (
            <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-emerald-600/95 px-2 py-1 text-[10px] font-bold text-white shadow-sm">
              <BadgeCheck className="h-3.5 w-3.5" /> Verified
            </span>
          )}
          <div className="absolute bottom-3 left-3 text-white">
            {price.sub === "/ night" && (
              <p className="text-[10px] font-semibold uppercase tracking-wider opacity-90 drop-shadow">
                Starting from
              </p>
            )}
            <p className="text-lg font-black leading-none drop-shadow">
              {price.main}
            </p>
            {price.sub && (
              <p className="mt-0.5 text-[11px] font-medium opacity-90">
                {price.sub}
              </p>
            )}
          </div>
          {stay.starRating ? (
            <span className="absolute bottom-3 right-3 inline-flex items-center gap-0.5 rounded-full bg-black/40 px-2 py-0.5 text-[11px] font-bold text-amber-300 backdrop-blur">
              {Array.from({ length: stay.starRating }).map((_, i) => (
                <Star key={i} className="h-3 w-3 fill-current" />
              ))}
            </span>
          ) : null}
        </div>

        <div className="flex flex-1 flex-col gap-1.5 px-4 pb-3 pt-3">
          <h3 className="line-clamp-1 text-base font-bold text-slate-900 group-hover:text-rose-600 dark:text-white">
            {stay.name}
          </h3>
          {place && (
            <p className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-rose-500" />
              <span className="line-clamp-1">{place}</span>
            </p>
          )}
          {stay.tagline && (
            <p className="line-clamp-1 text-xs text-slate-600 dark:text-slate-300">
              {stay.tagline}
            </p>
          )}
          <div className="no-scrollbar mt-auto flex gap-1.5 overflow-x-auto whitespace-nowrap pt-1">
            <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
              {roomTypes} room type{roomTypes === 1 ? "" : "s"}
            </span>
            {hasAc && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-700 dark:bg-sky-950/50 dark:text-sky-300">
                <Snowflake className="h-3 w-3" /> AC
              </span>
            )}
            {stay.coupleFriendly && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
                <Heart className="h-3 w-3" /> Couple friendly
              </span>
            )}
            {(stay.bookingLinks?.length ?? 0) > 0 && (
              <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                Book online
              </span>
            )}
          </div>
        </div>
      </Link>
      <div className="px-4 pb-3">
        <StayContactButton stay={stay} />
      </div>
    </div>
  );
}

/** "View Contact" + WhatsApp on a stay card: same login-gated reveal as the stay page, then call / chat. */
function StayContactButton({ stay }: { stay: Stay }) {
  const gated = useGatedContact(
    `${APP_CONFIG.API.BASE_URL}/v1/stays/${stay.id}/contact`,
    "the stay's contact number",
    stayPath(stay),
  );
  const phone = gated.contact ? gated.contact.phone || gated.contact.whatsapp : null;
  const wa = gated.contact ? gated.contact.whatsapp || gated.contact.phone : null;
  const waText = `Hi, I found ${stay.name || "your stay"} on Awasio. Is it available?`;

  const reveal = async () => {
    const c = await gated.reveal();
    if (c && !c.phone && !c.whatsapp) toast.info("This stay hasn't added a number yet. Open it to send an enquiry.");
    return c;
  };
  const onWhatsApp = async () => {
    const c = await reveal();
    const n = c?.whatsapp || c?.phone;
    if (!n) return;
    trackContactTap("STAY", stay.id, "WHATSAPP_CLICK");
    openContactLink(`https://wa.me/${whatsappNumber(n)}?text=${encodeURIComponent(waText)}`, true);
  };

  return (
    <div className={CARD_ACTION.row}>
      {phone ? (
        <a
          href={`tel:${intlMobile(phone)}`}
          onClick={() => trackContactTap("STAY", stay.id, "CALL_CLICK")}
          className={CARD_ACTION.call}
          aria-label={`Call ${phone}`}
        >
          <Phone className={CARD_ACTION.icon} aria-hidden /> <span className="truncate">{phone}</span>
        </a>
      ) : (
        <button type="button" onClick={() => void reveal()} disabled={gated.loading} className={CARD_ACTION.call}>
          {gated.loading ? <Loader2 className={`${CARD_ACTION.icon} animate-spin`} aria-hidden /> : <Phone className={CARD_ACTION.icon} aria-hidden />}
          {CARD_CONTACT_LABEL}
        </button>
      )}
      {wa ? (
        <a
          href={`https://wa.me/${whatsappNumber(wa)}?text=${encodeURIComponent(waText)}`}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => trackContactTap("STAY", stay.id, "WHATSAPP_CLICK")}
          className={CARD_ACTION.whatsapp}
          aria-label="Chat on WhatsApp"
        >
          <WhatsAppIcon className={CARD_ACTION.icon} /> {CARD_WHATSAPP_LABEL}
        </a>
      ) : (
        <button type="button" onClick={onWhatsApp} disabled={gated.loading} className={CARD_ACTION.whatsapp} aria-label="Chat on WhatsApp">
          <WhatsAppIcon className={CARD_ACTION.icon} /> {CARD_WHATSAPP_LABEL}
        </button>
      )}
    </div>
  );
}

export function StayCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="aspect-[16/10] animate-pulse bg-slate-100 dark:bg-slate-800" />
      <div className="space-y-2 p-4">
        <div className="h-4 w-3/4 animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
        <div className="h-3 w-1/2 animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
        <div className="h-5 w-2/3 animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
      </div>
    </div>
  );
}
