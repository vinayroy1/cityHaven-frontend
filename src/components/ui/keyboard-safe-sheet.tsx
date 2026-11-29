"use client";

// A popup that stays usable while the phone keyboard is open.
//
// The site uses interactiveWidget: "overlays-content", so the keyboard covers the page instead of
// shrinking it; a normal centred dialog ends up under the keyboard, or the browser shoves it up to
// show the focused field. Here the overlay follows the *visible* area (visualViewport): on phones the
// panel sits at the bottom of what you can see, right above the keyboard, and scrolls inside itself.
// On wider screens it is a centred card. Put inputs at text-base (16px) on phones so iOS doesn't zoom.

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

type Props = {
  open: boolean;
  onClose: () => void;
  /** Accessible name for the dialog. */
  label: string;
  children: ReactNode;
  className?: string;
};

type Box = { top: number; height: number };

function useVisibleBox(active: boolean): Box | null {
  const [box, setBox] = useState<Box | null>(null);
  useEffect(() => {
    if (!active || typeof window === "undefined") return;
    const vv = window.visualViewport;
    const update = () => setBox(vv ? { top: vv.offsetTop, height: vv.height } : { top: 0, height: window.innerHeight });
    update();
    vv?.addEventListener("resize", update);
    vv?.addEventListener("scroll", update);
    window.addEventListener("resize", update);
    return () => {
      vv?.removeEventListener("resize", update);
      vv?.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [active]);
  return active ? box : null;
}

export function KeyboardSafeSheet({ open, onClose, label, children, className }: Props) {
  const box = useVisibleBox(open);
  const panelRef = useRef<HTMLDivElement>(null);

  // Lock the page behind, close on Escape.
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  // Keep the focused field in view inside the panel once the keyboard has opened.
  useEffect(() => {
    if (!open) return;
    const panel = panelRef.current;
    if (!panel) return;
    const onFocus = (e: FocusEvent) => {
      const el = e.target as HTMLElement | null;
      if (!el || !/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return;
      window.setTimeout(() => el.scrollIntoView({ block: "nearest" }), 250);
    };
    panel.addEventListener("focusin", onFocus);
    return () => panel.removeEventListener("focusin", onFocus);
  }, [open]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-x-0 z-[130] flex items-end justify-center sm:items-center"
      style={box ? { top: box.top, height: box.height } : { top: 0, bottom: 0 }}
    >
      <button type="button" aria-label="Close" className="absolute inset-0 bg-slate-950/60 backdrop-blur-[2px]" onClick={onClose} />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className={cn(
          "relative w-full overflow-y-auto overscroll-contain rounded-t-3xl border-t border-slate-200 bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] shadow-2xl",
          "animate-in slide-in-from-bottom-4 duration-200 dark:border-slate-800 dark:bg-slate-950",
          "sm:max-w-md sm:rounded-3xl sm:border sm:p-6",
          className,
        )}
        style={{ maxHeight: box ? box.height - 8 : "90dvh" }}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-3 top-3 inline-flex h-9 w-9 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <X className="h-4 w-4" />
        </button>
        {children}
      </div>
    </div>,
    document.body,
  );
}
