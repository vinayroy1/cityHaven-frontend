"use client";

import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCardImageSwipe } from "@/components/common/useCardImageSwipe";
import { PhotoDots } from "@/components/common/PhotoDots";

const FALLBACK = "https://images.unsplash.com/photo-1560518883-ce09059eeffa?w=800&auto=format&fit=crop&q=60";

/** Photo carousel for a My Properties card: swipe on touch, arrows on hover, shared photo dots. */
export function MyPropertyCardPhotos({
  media,
  alt,
  children,
}: {
  media?: { url?: string | null }[] | null;
  alt: string;
  children?: React.ReactNode;
}) {
  const photos = (media ?? []).map((m) => m?.url).filter((u): u is string => Boolean(u));
  const { activeImage, nextImage, prevImage, hasCarousel, handleMouseEnter, containerRef, handleClickCapture } =
    useCardImageSwipe({ images: photos, totalImages: photos.length });
  const src = photos[activeImage] || photos[0] || "/placeholder-property.jpg";

  return (
    <div
      ref={containerRef}
      onMouseEnter={handleMouseEnter}
      onClickCapture={handleClickCapture}
      className="relative aspect-[16/9] w-full touch-pan-y overflow-hidden bg-slate-100 dark:bg-slate-800"
    >
      <img
        src={src}
        alt={alt}
        draggable={false}
        className="h-full w-full select-none object-cover transition duration-500 group-hover:scale-105"
        onError={(e) => {
          (e.target as HTMLImageElement).src = FALLBACK;
        }}
      />
      {hasCarousel && (
        <>
          <button
            type="button"
            aria-label="Previous photo"
            onClick={prevImage}
            className="absolute left-2 top-1/2 z-10 hidden -translate-y-1/2 rounded-full bg-white/90 p-1 text-slate-800 shadow-md opacity-0 transition group-hover:opacity-100 sm:flex"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Next photo"
            onClick={nextImage}
            className="absolute right-2 top-1/2 z-10 hidden -translate-y-1/2 rounded-full bg-white/90 p-1 text-slate-800 shadow-md opacity-0 transition group-hover:opacity-100 sm:flex"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </>
      )}
      <PhotoDots count={photos.length} active={activeImage} className="bottom-10" />
      {children}
      {hasCarousel && (
        <span className="sr-only">
          Photo {activeImage + 1} of {photos.length}
        </span>
      )}
    </div>
  );
}
