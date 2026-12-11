/**
 * Photo position dots for every listing card carousel (property, project, flatmate, interior,
 * architect, construction), so they all look the same. Shows at most 5 dots: with more photos the
 * window slides with the active photo and the edge dots shrink, like native carousels.
 * Purely visual (the "n/N" counter on the card carries the accessible text).
 */
export function PhotoDots({ count, active, className = "bottom-12" }: { count: number; active: number; className?: string }) {
  if (count < 2) return null;
  const MAX = 5;
  const start = count <= MAX ? 0 : Math.min(Math.max(active - 2, 0), count - MAX);
  const shown = Math.min(count, MAX);
  return (
    <div aria-hidden className={`pointer-events-none absolute inset-x-0 z-10 flex items-center justify-center gap-1 ${className}`}>
      {Array.from({ length: shown }, (_, k) => {
        const i = start + k;
        const isActive = i === active;
        // Edge dots of a sliding window are smaller: "there are more photos this way".
        const edge = count > MAX && ((k === 0 && start > 0) || (k === shown - 1 && start + shown < count));
        return (
          <span
            key={i}
            className={`rounded-full bg-white shadow-[0_0_2px_rgba(0,0,0,0.45)] transition-all duration-200 ${
              isActive ? "h-1.5 w-4 opacity-100" : edge ? "h-1 w-1 opacity-60" : "h-1.5 w-1.5 opacity-70"
            }`}
          />
        );
      })}
    </div>
  );
}
