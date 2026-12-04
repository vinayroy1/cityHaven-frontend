"use client";

import React, { useMemo, useState, useRef, useEffect } from "react";
import { ChevronLeft, ChevronRight, Maximize, Play, X } from "lucide-react";
import { useModalBackHandler } from "@/lib/navigation/useModalBackHandler";
import { useCardImageSwipe } from "@/components/common/useCardImageSwipe";
import { isVideoUrl } from "@/lib/media/isVideoUrl";

type GalleryStripProps = {
  images: string[];
  title?: string;
  subtitle?: string;
};

export function GalleryStrip({ images, title = "Property gallery", subtitle = "Curated by owner • High resolution" }: GalleryStripProps) {
  const [open, setOpen] = useState(false);

  useModalBackHandler({
    isOpen: open,
    onClose: () => setOpen(false),
    name: "GalleryLightbox",
  });

  const orderedImages = useMemo(() => Array.from(new Set(images.filter(Boolean))), [images]);

  const {
    activeImage: activeIndex,
    setActiveImage: setActiveIndex,
    nextImage: next,
    prevImage: prev,
    hasCarousel: hasMultipleImages,
    hasInteracted,
    handleMouseEnter,
    containerRef,
    handleClickCapture,
    isCardDragged,
  } = useCardImageSwipe({
    images: orderedImages,
    totalImages: orderedImages.length,
  });

  const activeImage = orderedImages[activeIndex] ?? orderedImages[0];

  const openAt = (idx: number) => {
    setActiveIndex(idx);
    setOpen(true);
  };

  const handleHeroClick = () => {
    if (isCardDragged()) return;
    setOpen(true);
  };

  // Lightbox swipe gesture tracking
  const lightboxTouchStartRef = useRef<{ x: number; y: number } | null>(null);

  const handleLightboxTouchStart = (e: React.TouchEvent) => {
    const touch = e.touches[0];
    lightboxTouchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleLightboxTouchEnd = (e: React.TouchEvent) => {
    if (!lightboxTouchStartRef.current) return;
    const touch = e.changedTouches[0];
    const diffX = touch.clientX - lightboxTouchStartRef.current.x;
    const diffY = touch.clientY - lightboxTouchStartRef.current.y;
    lightboxTouchStartRef.current = null;

    if (Math.abs(diffX) > 40 && Math.abs(diffX) > Math.abs(diffY)) {
      if (diffX < 0) {
        next();
      } else {
        prev();
      }
    }
  };

  // Keyboard navigation inside lightbox
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") next();
      if (e.key === "ArrowLeft") prev();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, next, prev]);

  if (!orderedImages.length) return null;

  return (
    <>
      <div className="overflow-hidden rounded-lg bg-zinc-100 dark:bg-slate-900 border border-transparent dark:border-slate-800">
        <div
          ref={containerRef}
          onClickCapture={handleClickCapture}
          onMouseEnter={handleMouseEnter}
          onClick={handleHeroClick}
          className="relative aspect-[4/3] sm:aspect-[16/10] select-none touch-pan-y cursor-pointer"
        >
          {isVideoUrl(activeImage) ? (
            <video
              key={activeImage}
              src={activeImage}
              controls
              playsInline
              preload="metadata"
              onClick={(e) => e.stopPropagation()}
              className="h-full w-full bg-black object-contain"
            />
          ) : (
            <img
              src={activeImage}
              alt="Property cover"
              fetchPriority="high"
              decoding="async"
              className="h-full w-full object-cover pointer-events-none"
            />
          )}
          <div className={`absolute inset-x-0 ${isVideoUrl(activeImage) ? "top-0 bg-gradient-to-b" : "bottom-0 bg-gradient-to-t"} flex items-center justify-between from-black/60 via-black/20 to-transparent px-4 py-3 text-white pointer-events-none`}>
            <div>
              <p className="text-sm font-semibold">{title}</p>
              <p className="text-xs text-white/70">{subtitle}</p>
            </div>
            {hasMultipleImages && (
              <div className="flex items-center gap-2 pointer-events-auto">
                <button
                  type="button"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/20 text-white backdrop-blur transition hover:bg-white/30"
                  onClick={(e) => {
                    e.stopPropagation();
                    prev();
                  }}
                  aria-label="Previous image"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/20 text-white backdrop-blur transition hover:bg-white/30"
                  onClick={(e) => {
                    e.stopPropagation();
                    next();
                  }}
                  aria-label="Next image"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
          <button
            type="button"
            className="absolute right-3 top-3 inline-flex items-center gap-2 rounded-full bg-slate-900/70 px-3 py-1 text-xs font-semibold text-white backdrop-blur transition hover:bg-slate-900/90 pointer-events-auto"
            onClick={(e) => {
              e.stopPropagation();
              setOpen(true);
            }}
          >
            <Maximize className="h-4 w-4" /> View full
          </button>
        </div>

        {hasMultipleImages && (
          <div className="grid grid-cols-3 gap-2 p-3 sm:grid-cols-4">
            {orderedImages.map((src, idx) => (
              <button
                type="button"
                key={src + idx}
                onClick={() => openAt(idx)}
                aria-label={`View photo ${idx + 1}`}
                className={`relative h-20 overflow-hidden rounded-md border ${
                  idx === activeIndex
                    ? "border-emerald-500 ring-2 ring-emerald-100 dark:ring-emerald-950"
                    : "border-slate-100 dark:border-slate-800"
                } transition`}
              >
                {isVideoUrl(src) ? (
                  <>
                    <video src={`${src}#t=0.1`} muted playsInline preload="metadata" className="h-full w-full bg-black object-cover" />
                    <span className="absolute inset-0 flex items-center justify-center">
                      <Play className="h-6 w-6 fill-white text-white drop-shadow" />
                    </span>
                  </>
                ) : (
                  <img
                    src={src}
                    alt={`Property image ${idx + 1}`}
                    loading={hasInteracted ? "eager" : "lazy"}
                    decoding="async"
                    className="h-full w-full object-cover"
                  />
                )}
                {idx === orderedImages.length - 1 && (
                  <div className="absolute inset-0 flex items-center justify-center bg-slate-900/60 text-sm font-semibold text-white">
                    View all
                  </div>
                )}
              </button>
            ))}
          </div>
        )}
      </div>

      {open && (
        <div
          onTouchStart={handleLightboxTouchStart}
          onTouchEnd={handleLightboxTouchEnd}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-4 py-6 select-none touch-pan-y"
        >
          <button
            type="button"
            aria-label="Close"
            className="absolute right-4 top-4 inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
            onClick={() => setOpen(false)}
          >
            <X className="h-5 w-5" />
          </button>

          {hasMultipleImages && (
            <button
              type="button"
              aria-label="Previous"
              className="absolute left-4 top-1/2 -translate-y-1/2 rounded-full bg-white/10 p-3 text-white hover:bg-white/20"
              onClick={prev}
            >
              <ChevronLeft className="h-6 w-6" />
            </button>
          )}
          {isVideoUrl(activeImage) ? (
            <video
              key={activeImage}
              src={activeImage}
              controls
              autoPlay
              playsInline
              className="max-h-[80vh] max-w-full rounded-lg bg-black shadow-2xl"
            />
          ) : (
            <img
              src={activeImage}
              alt="Active property view"
              fetchPriority="high"
              decoding="async"
              className="max-h-[80vh] max-w-full rounded-lg object-contain shadow-2xl pointer-events-none"
            />
          )}
          {hasMultipleImages && (
            <button
              type="button"
              aria-label="Next"
              className="absolute right-4 top-1/2 -translate-y-1/2 rounded-full bg-white/10 p-3 text-white hover:bg-white/20"
              onClick={next}
            >
              <ChevronRight className="h-6 w-6" />
            </button>
          )}
        </div>
      )}
    </>
  );
}
