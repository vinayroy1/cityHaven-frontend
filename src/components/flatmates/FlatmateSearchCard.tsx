"use client";

import React from "react";
import { useRouter } from "next/navigation";
import {
  BedDouble,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Home,
  MapPin,
  PawPrint,
  Search,
  Sofa,
  Users,
  Utensils,
} from "lucide-react";
import { cdnImageUrl } from "@/config/cdn";
import { getCountry } from "@/config/countries";
import { flatmatePath } from "@/features/flatmates/paths";
import { CardTitleLink } from "@/components/common/CardTitleLink";
import { CARD_CONTACT_BUTTON } from "@/components/common/cardContactStyle";
import { PhotoDots } from "@/components/common/PhotoDots";
import { useCardImageSwipe } from "@/components/common/useCardImageSwipe";
import { Skeleton } from "@/components/ui/skeleton";
import { formatMoney } from "@/lib/money";
import type { FlatmateListing } from "@/types/flatmate.types";
import { FlatmateCardContactButton } from "./FlatmateCardContactButton";
import { isRealUserPhoto } from "./FlatmateCard";
import { SeekerAvatarPlaceholder } from "./SeekerAvatarPlaceholder";

/** Mode → label, icon and accent; one place so rooms, seekers and teams read alike in a mixed list. */
/**
 * Mode → label and colour. Each type owns one colour across the whole card (stripe, tint,
 * label, price) so a mixed list reads at a glance: green = room available, violet = looking
 * for a room, amber = team up. Rose stays the brand/button colour, so no type uses it.
 */
export const FLATMATE_MODE_STYLE = {
  HAVE_ROOM: {
    label: "Room available",
    short: "Room",
    icon: Home,
    pill: "bg-emerald-600 text-white",
    accent: "text-emerald-700 dark:text-emerald-400",
    price: "text-emerald-700 dark:text-emerald-400",
    stripe: "bg-emerald-500",
    card: "border-emerald-200 bg-gradient-to-r from-emerald-50/80 via-white to-white hover:border-emerald-400 dark:border-emerald-900/60 dark:from-emerald-950/30 dark:via-slate-900 dark:to-slate-900",
    dot: "bg-emerald-500",
  },
  NEED_ROOM: {
    label: "Looking for a room",
    short: "Seeker",
    icon: Search,
    pill: "bg-violet-600 text-white",
    accent: "text-violet-700 dark:text-violet-400",
    price: "text-violet-700 dark:text-violet-400",
    stripe: "bg-violet-500",
    card: "border-violet-200 bg-gradient-to-r from-violet-50/80 via-white to-white hover:border-violet-400 dark:border-violet-900/60 dark:from-violet-950/30 dark:via-slate-900 dark:to-slate-900",
    dot: "bg-violet-500",
  },
  BUDDY_UP: {
    label: "Team up to rent",
    short: "Team up",
    icon: Users,
    pill: "bg-amber-500 text-amber-950",
    accent: "text-amber-700 dark:text-amber-400",
    price: "text-amber-700 dark:text-amber-400",
    stripe: "bg-amber-400",
    card: "border-amber-200 bg-gradient-to-r from-amber-50/80 via-white to-white hover:border-amber-400 dark:border-amber-900/60 dark:from-amber-950/30 dark:via-slate-900 dark:to-slate-900",
    dot: "bg-amber-400",
  },
} as const;
const MODE = FLATMATE_MODE_STYLE;

const DAY = 86_400_000;

const shortDate = (iso?: string | null) =>
  iso
    ? new Date(iso).toLocaleDateString("en-IN", {
        month: "short",
        day: "numeric",
      })
    : null;

/** "Today", "2d ago", "3w ago"; null when unknown. */
function postedAgo(iso: string | null | undefined, now: number): string | null {
  if (!iso) return null;
  const days = Math.floor((now - new Date(iso).getTime()) / DAY);
  if (!Number.isFinite(days) || days < 0) return null;
  if (days === 0) return "Today";
  if (days < 7) return `${days}d ago`;
  if (days < 60) return `${Math.floor(days / 7)}w ago`;
  return `${Math.floor(days / 30)}mo ago`;
}

/** Collapses the free-form gender list ("Male Only", "Any Gender") to one clear label. */
function genderLabel(genders?: string[] | null): string | null {
  if (!genders?.length) return null;
  const g = genders.map((x) => x.toLowerCase());
  const male = g.some((x) => /\bmale\b/.test(x) && !x.includes("female"));
  const female = g.some((x) => x.includes("female"));
  const any = g.some((x) => x.includes("any") || x.includes("all"));
  if (any || (male && female)) return "Any gender";
  if (female) return "Women only";
  if (male) return "Men only";
  return null;
}

/**
 * Search-results card: one horizontal layout for every listing type, so a mixed list
 * (rooms, seekers, buddy-up teams) scans evenly. Photos left, the decision facts right.
 */
export function FlatmateSearchCard({
  listing,
  priority = false,
}: {
  listing: FlatmateListing;
  priority?: boolean;
}) {
  const router = useRouter();
  const href = flatmatePath(listing);
  const mode = MODE[listing.mode] ?? MODE.HAVE_ROOM;
  const ModeIcon = mode.icon;
  const isRoom = listing.mode === "HAVE_ROOM";
  const profile = listing.profile;
  const country = getCountry(listing.countryCode);

  const roomPhotos = Array.from(
    new Set(
      (listing.photos || [])
        .map((p) => (p ? cdnImageUrl(p) : ""))
        .filter(Boolean),
    ),
  );
  const hostPhoto = profile?.profilePhoto
    ? cdnImageUrl(profile.profilePhoto)
    : "";
  const realHost = isRealUserPhoto(hostPhoto);
  // Rooms lead with the room (swipeable); seekers and teams lead with the person.
  const gallery = isRoom
    ? roomPhotos
    : realHost
      ? [hostPhoto]
      : roomPhotos.slice(0, 1);

  const {
    activeImage,
    nextImage,
    prevImage,
    hasCarousel,
    hasInteracted,
    handleMouseEnter,
    containerRef,
    handleClickCapture,
    handleCardTouchStart,
    handleCardTouchMove,
    handleCardTouchEnd,
    isCardDragged,
  } = useCardImageSwipe({ images: gallery, totalImages: gallery.length });
  const image = gallery[activeImage] || gallery[0];
  // Read the clock once per card, not on every render.
  const [now] = React.useState(() => Date.now());

  const age = profile?.birthYear
    ? new Date().getFullYear() - profile.birthYear
    : undefined;
  const posted = postedAgo(listing.createdAt, now);
  const isNew = listing.createdAt
    ? now - new Date(listing.createdAt).getTime() < 3 * DAY
    : false;

  const compact = (n: number) =>
    n >= 100_000 && country.bigNumbers === "lakh"
      ? `${country.currencySymbol}${(n / 100_000).toFixed(1).replace(/\.0$/, "")}L`
      : n >= 1000
        ? `${country.currencySymbol}${(n / 1000).toFixed(1).replace(/\.0$/, "")}k`
        : `${country.currencySymbol}${n}`;

  const price = isRoom
    ? listing.rent != null
      ? formatMoney(listing.rent, listing.countryCode)
      : "On request"
    : listing.budgetMin != null && listing.budgetMax != null
      ? `${compact(listing.budgetMin)} – ${compact(listing.budgetMax)}`
      : listing.budgetMax != null
        ? `Up to ${formatMoney(listing.budgetMax, listing.countryCode)}`
        : "Flexible";
  const priceLabel = isRoom
    ? "rent"
    : listing.mode === "BUDDY_UP"
      ? "team budget"
      : "budget";

  const title = isRoom
    ? listing.title
    : profile?.displayName
      ? `${profile.displayName}${age ? `, ${age}` : ""}`
      : listing.mode === "BUDDY_UP"
        ? "Buddy-up group"
        : "Room seeker";

  const areas = listing.preferredLocalities?.filter(Boolean).slice(0, 3) || [];
  const place = isRoom
    ? [listing.locality, listing.cityName].filter(Boolean).join(", ")
    : areas.length
      ? `Prefers ${areas.join(", ")}`
      : [listing.locality, listing.cityName].filter(Boolean).join(", ");

  const quote = (
    isRoom ? listing.description : profile?.bio || listing.description
  )
    ?.replace(/\s+/g, " ")
    .trim();
  const gender = genderLabel(listing.preferredGenders);

  const moveIn = shortDate(listing.availableFrom);
  const facts: Array<{
    icon?: React.ComponentType<{ className?: string }>;
    text: string;
  }> = [];
  if (isRoom && listing.bhk)
    facts.push({ icon: Home, text: `${listing.bhk} BHK` });
  if (listing.roomType) facts.push({ icon: BedDouble, text: listing.roomType });
  if (listing.furnishing) facts.push({ icon: Sofa, text: listing.furnishing });
  if (!isRoom && profile?.occupation) facts.push({ text: profile.occupation });
  facts.push({
    icon: Calendar,
    text: moveIn
      ? `${isRoom ? "From" : "Move-in"} ${moveIn}`
      : "Flexible move-in",
  });

  const lifestyle: Array<{
    icon?: React.ComponentType<{ className?: string }>;
    text: string;
  }> = [];
  if (listing.preferredDiet)
    lifestyle.push({ icon: Utensils, text: listing.preferredDiet });
  if (listing.petsAllowed)
    lifestyle.push({ icon: PawPrint, text: "Pet-friendly" });
  if (listing.smokingAllowed === false) lifestyle.push({ text: "Non-smoker" });

  const open = () => {
    if (isCardDragged()) return;
    router.push(href);
  };

  return (
    <div className="@container">
      <article
        tabIndex={0}
        aria-label={`View details for ${title}`}
        onClick={open}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            router.push(href);
          }
        }}
        onMouseEnter={handleMouseEnter}
        className={`group relative flex w-full cursor-pointer gap-3 overflow-hidden rounded-2xl border p-2.5 pl-3.5 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 @xl:gap-5 @xl:p-3 @xl:pl-4 ${mode.card} ${
          listing.isBoosted
            ? "border-amber-400 ring-2 ring-amber-200/60 dark:border-amber-600 dark:ring-amber-900/40"
            : ""
        }`}
      >
        {/* Colour stripe: the listing type at a glance */}
        <span
          aria-hidden
          className={`absolute inset-y-0 left-0 w-1.5 ${mode.stripe}`}
        />
        {/* Photos */}
        <div
          ref={containerRef}
          onClickCapture={handleClickCapture}
          onTouchStart={handleCardTouchStart}
          onTouchMove={handleCardTouchMove}
          onTouchEnd={handleCardTouchEnd}
          className="relative aspect-[4/5] w-28 shrink-0 select-none touch-pan-y overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-800 @xl:aspect-[4/3] @xl:w-48 @3xl:w-60"
        >
          {image ? (
            <img
              src={image}
              alt={title}
              loading={priority || hasInteracted ? "eager" : "lazy"}
              fetchPriority={priority ? "high" : "auto"}
              decoding="async"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
          ) : (
            <SeekerAvatarPlaceholder
              displayName={profile?.displayName || listing.title}
              gender={profile?.gender}
              occupation={profile?.occupation}
              mode={listing.mode}
            />
          )}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-black/10" />

          <div className="pointer-events-none absolute left-2 top-2 flex flex-col items-start gap-1">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold shadow ${mode.pill}`}
            >
              <ModeIcon className="h-3 w-3" />
              <span className="@xl:hidden">{mode.short}</span>
              <span className="hidden @xl:inline">{mode.label}</span>
            </span>
            {isNew && (
              <span className="rounded-full bg-white px-2 py-0.5 text-[9px] font-black uppercase tracking-wide text-rose-600 shadow">
                New
              </span>
            )}
            {listing.isBoosted && (
              <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[9px] font-black text-amber-950 shadow">
                FEATURED
              </span>
            )}
          </div>

          {hasCarousel && (
            <>
              <button
                type="button"
                aria-label="Previous photo"
                onClick={prevImage}
                className="absolute left-1.5 top-1/2 z-20 hidden h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-white/95 text-slate-800 opacity-0 shadow-md transition hover:bg-white focus:opacity-100 group-hover:opacity-100 @xl:inline-flex"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Next photo"
                onClick={nextImage}
                className="absolute right-1.5 top-1/2 z-20 hidden h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-white/95 text-slate-800 opacity-0 shadow-md transition hover:bg-white focus:opacity-100 group-hover:opacity-100 @xl:inline-flex"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </>
          )}
          <PhotoDots
            count={hasCarousel ? gallery.length : 0}
            active={activeImage}
            className="bottom-2"
          />
        </div>

        {/* Details */}
        <div className="flex min-w-0 flex-1 flex-col py-0.5">
          <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wide">
            <span className={`truncate @xl:hidden ${mode.accent}`}>
              {mode.label}
              {posted && (
                <span className="font-medium normal-case tracking-normal text-slate-400">
                  {" "}
                  · {posted}
                </span>
              )}
            </span>
          </div>

          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <h3 className="line-clamp-2 text-sm font-bold leading-snug text-slate-900 transition-colors group-hover:text-rose-600 dark:text-white dark:group-hover:text-rose-400 @xl:text-[17px]">
                <CardTitleLink href={href}>{title}</CardTitleLink>
              </h3>
              {place && (
                <p className="mt-0.5 flex min-w-0 items-center gap-1 text-xs text-slate-500 dark:text-slate-400 @xl:text-[13px]">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-rose-500" />
                  <span className="truncate">{place}</span>
                </p>
              )}
            </div>
            {/* One line: amount, then "/mo budget" right after it. */}
            <p className="hidden shrink-0 whitespace-nowrap text-right @xl:block">
              <span
                className={`text-xl font-black leading-tight tracking-tight ${mode.price}`}
              >
                {price}
              </span>
              <span className="ml-1 text-xs font-medium text-slate-500">
                /mo {priceLabel}
              </span>
            </p>
          </div>

          {/* Price on mobile */}
          <p
            className={`mt-1 text-[15px] font-black tracking-tight @xl:hidden ${mode.price}`}
          >
            {price}
            <span className="ml-0.5 text-[11px] font-medium text-slate-500">
              /mo {priceLabel}
            </span>
          </p>

          {quote && (
            <p className="mt-2 hidden truncate text-[13px] italic text-slate-600 dark:text-slate-300 @xl:block">
              “{quote}”
            </p>
          )}

          <div className="mt-2 flex gap-1.5 overflow-hidden @xl:flex-wrap">
            {gender && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
                <Users className="h-3 w-3" />
                {gender}
              </span>
            )}
            {facts.slice(0, 4).map(({ icon: Icon, text }) => (
              <span
                key={text}
                className="hidden shrink-0 items-center gap-1 rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300 @xl:inline-flex"
              >
                {Icon && <Icon className="h-3 w-3 text-slate-500" />}
                {text}
              </span>
            ))}
            {/* Mobile keeps one fact beside the gender pill. */}
            {!gender && facts[0] && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300 @xl:hidden">
                {facts[0].text}
              </span>
            )}
          </div>

          {(lifestyle.length > 0 || (isRoom && listing.spotsAvailable > 0)) && (
            <p className="mt-2 hidden min-w-0 items-center gap-x-3 text-[12px] text-slate-500 dark:text-slate-400 @xl:flex">
              {isRoom && listing.spotsAvailable > 0 && (
                <span className="shrink-0 font-semibold text-emerald-700 dark:text-emerald-400">
                  {listing.spotsAvailable} spot
                  {listing.spotsAvailable === 1 ? "" : "s"} open
                </span>
              )}
              {isRoom && listing.deposit != null && (
                <span className="shrink-0">
                  {formatMoney(listing.deposit, listing.countryCode)} deposit
                </span>
              )}
              {lifestyle.map(({ icon: Icon, text }) => (
                <span
                  key={text}
                  className="inline-flex shrink-0 items-center gap-1"
                >
                  {Icon && <Icon className="h-3 w-3" />}
                  {text}
                </span>
              ))}
            </p>
          )}

          {/* Footer: who posted, when, and contact */}
          <div className="mt-auto flex items-center justify-between gap-2 pt-3">
            <div className="flex min-w-0 items-center gap-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-tr from-rose-500 to-amber-500 text-xs font-bold text-white ring-2 ring-white dark:ring-slate-900">
                {realHost ? (
                  <img
                    src={hostPhoto}
                    alt=""
                    className="h-full w-full object-cover"
                    loading="lazy"
                    decoding="async"
                  />
                ) : (
                  (profile?.displayName || "A")[0].toUpperCase()
                )}
              </span>
              <span className="min-w-0">
                <span className="hidden items-center gap-1 text-xs font-bold text-slate-900 dark:text-slate-100 @xl:flex">
                  <span className="truncate">
                    {profile?.displayName || (isRoom ? "Flat host" : "Member")}
                  </span>
                </span>
                <span className="flex items-center gap-1 truncate text-[11px] text-slate-500 @xl:block @xl:text-[10px]">
                  <span className="hidden @xl:inline">
                    {[isRoom ? profile?.occupation : null, "Zero brokerage"]
                      .filter(Boolean)
                      .join(" · ")}
                    {posted ? ` · ${posted}` : ""}
                  </span>
                </span>
              </span>
            </div>
            <FlatmateCardContactButton
              listingId={listing.id}
              className={CARD_CONTACT_BUTTON.compact}
            />
          </div>
        </div>
      </article>
    </div>
  );
}

/** Loading placeholder with the same shape as FlatmateSearchCard. */
export function FlatmateSearchCardSkeleton() {
  return (
    <div className="@container">
      <div className="flex w-full gap-3 rounded-2xl border border-slate-200/90 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-900 @xl:gap-5 @xl:p-3">
        <Skeleton className="aspect-[4/5] w-28 shrink-0 rounded-xl @xl:aspect-[4/3] @xl:w-48 @3xl:w-60" />
        <div className="flex min-w-0 flex-1 flex-col gap-2 py-1">
          <div className="flex justify-between gap-4">
            <Skeleton className="h-5 w-3/5 rounded" />
            <Skeleton className="hidden h-6 w-24 rounded @xl:block" />
          </div>
          <Skeleton className="h-3.5 w-2/5 rounded" />
          <Skeleton className="h-4 w-24 rounded @xl:hidden" />
          <div className="mt-1 flex gap-1.5">
            <Skeleton className="h-5 w-20 rounded-lg" />
            <Skeleton className="hidden h-5 w-24 rounded-lg @xl:block" />
            <Skeleton className="hidden h-5 w-20 rounded-lg @xl:block" />
          </div>
          <div className="mt-auto flex items-center justify-between pt-2">
            <Skeleton className="h-8 w-28 rounded-full" />
            <Skeleton className="h-9 w-32 rounded-full" />
          </div>
        </div>
      </div>
    </div>
  );
}

/** Colour key for the result list: teaches the three listing-type colours once. */
export function FlatmateModeLegend({ modes }: { modes: readonly string[] }) {
  const shown = (
    Object.keys(FLATMATE_MODE_STYLE) as Array<keyof typeof FLATMATE_MODE_STYLE>
  ).filter((m) => modes.includes(m));
  if (shown.length < 2) return null;
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
      {shown.map((m) => (
        <span key={m} className="inline-flex items-center gap-1.5">
          <span
            aria-hidden
            className={`h-2.5 w-2.5 rounded-full ${FLATMATE_MODE_STYLE[m].dot}`}
          />
          {FLATMATE_MODE_STYLE[m].label}
        </span>
      ))}
    </div>
  );
}
