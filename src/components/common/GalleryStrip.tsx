"use client";

import React, { useMemo, useState, useRef, useEffect } from "react";
import { ChevronLeft, ChevronRight, LayoutGrid, Play, X } from "lucide-react";
import { useModalBackHandler } from "@/lib/navigation/useModalBackHandler";
import { useCardImageSwipe } from "@/components/common/useCardImageSwipe";
import { isVideoUrl } from "@/lib/media/isVideoUrl";

type GalleryStripProps = {
  images: string[];
  title?: string;
  subtitle?: string;
  /** Alt text for the photos ("<alt> photo <n>"). */
  alt?: string;
};

/** Desktop mosaic shape by number of tiles shown: big first photo, the rest in a grid. */
const MOSAIC: Record<number, { grid: string; first: string }> = {
  1: { grid: "grid-cols-1 grid-rows-1", first: "" },
  2: { grid: "grid-cols-2 grid-rows-1", first: "" },
  3: { grid: "grid-cols-3 grid-rows-2", first: "col-span-2 row-span-2" },
  5: { grid: "grid-cols-4 grid-rows-2", first: "col-span-2 row-span-2" },
};

function GalleryMedia({ src, alt, eager = false }: { src: string; alt: string; eager?: boolean }) {
  if (isVideoUrl(src)) {
    return (
      <>
        <video src={`${src}#t=0.1`} muted playsInline preload="metadata" className="h-full w-full bg-black object-cover" />
        <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <Play className="h-10 w-10 fill-white text-white drop-shadow-lg" />
        </span>
      </>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      loading={eager ? "eager" : "lazy"}
      fetchPriority={eager ? "high" : undefined}
      decoding="async"
      className="pointer-events-none h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
    />
  );
}

export function GalleryStrip({ images, title = "Property gallery", alt = "Property" }: GalleryStripProps) {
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

  const count = orderedImages.length;
  const tileCount = count >= 5 ? 5 : count >= 3 ? 3 : count;
  const mosaic = MOSAIC[tileCount];

  return (
    <>
      <section aria-label={title} className="relative">
        {/* Mobile / tablet: full-width swipe carousel */}
        <div
          ref={containerRef}
          onClickCapture={handleClickCapture}
          onMouseEnter={handleMouseEnter}
          onClick={handleHeroClick}
          className="group relative aspect-[4/3] cursor-pointer select-none overflow-hidden rounded-2xl bg-slate-100 touch-pan-y dark:bg-slate-800 md:hidden"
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
              alt={`${alt} photo ${activeIndex + 1}`}
              fetchPriority="high"
              decoding="async"
              className="pointer-events-none h-full w-full object-cover"
            />
          )}
          {hasMultipleImages && (
            <>
              <span className="absolute bottom-3 right-3 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-semibold tabular-nums text-white backdrop-blur">
                {activeIndex + 1} / {count}
              </span>
              <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center gap-1.5">
                {orderedImages.slice(0, 7).map((src, idx) => (
                  <span
                    key={src + idx}
                    className={`h-1.5 rounded-full bg-white shadow transition-all ${idx === Math.min(activeIndex, 6) ? "w-4" : "w-1.5 opacity-60"}`}
                  />
                ))}
              </div>
            </>
          )}
        </div>

        {/* Desktop: photo mosaic, every tile opens the full-screen viewer */}
        <div className={`hidden h-[420px] gap-2 overflow-hidden rounded-2xl md:grid lg:h-[460px] ${mosaic.grid}`}>
          {orderedImages.slice(0, tileCount).map((src, idx) => (
            <button
              type="button"
              key={src + idx}
              onClick={() => openAt(idx)}
              aria-label={`Open photo ${idx + 1} of ${count}`}
              className={`group relative overflow-hidden bg-slate-100 dark:bg-slate-800 ${idx === 0 ? mosaic.first : ""}`}
            >
              <GalleryMedia src={src} alt={`${alt} photo ${idx + 1}`} eager={idx === 0 || hasInteracted} />
              <span className="pointer-events-none absolute inset-0 bg-black/0 transition group-hover:bg-black/10" />
            </button>
          ))}
        </div>

        {count > 1 && (
          <button
            type="button"
            onClick={() => openAt(0)}
            className="absolute bottom-4 right-4 hidden items-center gap-2 rounded-xl border border-slate-900/10 bg-white px-3.5 py-2 text-xs font-bold text-slate-900 shadow-lg transition hover:bg-slate-50 md:inline-flex"
          >
            <LayoutGrid className="h-4 w-4" />
            Show all {count} photos
          </button>
        )}
      </section>

      {open && (
        <div
          onTouchStart={handleLightboxTouchStart}
          onTouchEnd={handleLightboxTouchEnd}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 px-4 py-6 select-none touch-pan-y"
        >
          <button
            type="button"
            aria-label="Close"
            className="absolute right-4 top-4 inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
            onClick={() => setOpen(false)}
          >
            <X className="h-5 w-5" />
          </button>
          <span className="absolute left-4 top-6 text-sm font-semibold tabular-nums text-white/80">
            {activeIndex + 1} / {count}
          </span>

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
              alt={`${alt} photo ${activeIndex + 1}`}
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
