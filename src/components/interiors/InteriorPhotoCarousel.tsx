"use client";
/**
 * Swipeable portfolio photos for interior designer cards (homepage + search).
 * Touch swipe on mobile, hover arrows on desktop, "n of N" counter. A swipe never
 * opens the profile link the card is wrapped in.
 */
import { Camera, ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { useCardImageSwipe } from "@/components/common/useCardImageSwipe";
import { DEFAULT_INTERIOR_IMAGE } from "@/config/cdn";

export const MAX_CARD_PHOTOS = 8;

export function InteriorPhotoCarousel({
  photos,
  alt,
  renderImage,
  className = "",
  fallback,
  autoPlayMs,
}: {
  photos: string[];
  alt: string;
  /** Renders the active photo (lets each card keep its own <img>/<Image> sizing). */
  renderImage: (src: string, index: number) => ReactNode;
  className?: string;
  fallback?: ReactNode;
  /** Advance on its own every N ms (paused on hover / touch / hidden tab, off for reduced motion). */
  autoPlayMs?: number;
}) {
  const list = photos.slice(0, MAX_CARD_PHOTOS);
  const { activeImage, nextImage, prevImage, hasCarousel, handleMouseEnter, containerRef, handleClickCapture } =
    useCardImageSwipe({ images: list });
  const src = list[activeImage] ?? list[0];
  const [paused, setPaused] = useState(false);

  // Timer restarts on every slide change, so a manual swipe gets a full interval before the next auto step.
  useEffect(() => {
    if (!autoPlayMs || !hasCarousel || paused) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setTimeout(() => {
      if (!document.hidden) nextImage();
    }, autoPlayMs);
    return () => window.clearTimeout(t);
  }, [autoPlayMs, hasCarousel, paused, activeImage, nextImage]);

  return (
    <div
      ref={containerRef}
      onClickCapture={handleClickCapture}
      onMouseEnter={() => {
        handleMouseEnter();
        setPaused(true);
      }}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={() => setPaused(true)}
      aria-label={hasCarousel ? `${alt}: photo ${activeImage + 1} of ${list.length}` : undefined}
      className={`relative h-full w-full select-none touch-pan-y ${className}`}
    >
      {src ? renderImage(src, activeImage) : fallback}
      {hasCarousel && (
        <>
          <button
            type="button"
            aria-label="Previous photo"
            onClick={prevImage}
            className="absolute left-2 top-1/2 z-20 hidden h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-white/95 text-slate-800 shadow-md transition hover:bg-white focus:opacity-100 sm:inline-flex sm:opacity-0 sm:group-hover:opacity-100"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Next photo"
            onClick={nextImage}
            className="absolute right-2 top-1/2 z-20 hidden h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-white/95 text-slate-800 shadow-md transition hover:bg-white focus:opacity-100 sm:inline-flex sm:opacity-0 sm:group-hover:opacity-100"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <div className="pointer-events-none absolute inset-x-0 bottom-12 z-10 flex justify-center gap-1">
            {list.map((p, i) => (
              <span
                key={p}
                className={`h-1.5 rounded-full bg-white shadow transition-all ${i === activeImage ? "w-4 opacity-100" : "w-1.5 opacity-60"}`}
              />
            ))}
          </div>
          <span className="pointer-events-none absolute right-2.5 top-11 z-10 inline-flex items-center gap-1 rounded-full bg-slate-950/70 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur">
            <Camera className="h-2.5 w-2.5" aria-hidden />
            {activeImage + 1}/{list.length}
          </span>
        </>
      )}
    </div>
  );
}

/**
 * Hero (featured project cover) first, then the cover banner, the work gallery, then project photos; de-duplicated.
 * No photos at all -> the default interior image, so a card or profile header is never blank.
 */
export function interiorCardPhotos(profile: {
  coverBanner?: string | null;
  workGallery?: string[] | null;
  projects?: { coverImage?: string | null; images?: string[] | null; isFeatured?: boolean; isApproved?: boolean }[];
}): string[] {
  const projects = profile.projects ?? [];
  const hero =
    projects.find((p) => p.isFeatured && p.coverImage)?.coverImage ||
    projects.find((p) => p.isApproved && p.coverImage)?.coverImage ||
    projects.find((p) => p.coverImage)?.coverImage ||
    null;
  const photos = Array.from(
    new Set(
      [hero, profile.coverBanner, ...(profile.workGallery || []), ...projects.flatMap((p) => [p.coverImage, ...(p.images || [])])].filter(
        (s): s is string => Boolean(s),
      ),
    ),
  );
  return photos.length ? photos : [DEFAULT_INTERIOR_IMAGE];
}
