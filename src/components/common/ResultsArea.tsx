import type { ReactNode } from "react";

/**
 * Wraps the results of a public directory (cards, loading cards or the "nothing here yet" card).
 * The visitor's country and city are detected after the page is shown; when that place has few or no
 * results the list shrinks, and without a minimum height the box below it jumps onto the screen
 * (Google counts that as a layout shift). 70svh keeps whatever follows below the first screen.
 */
export function ResultsArea({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`min-h-[70svh] ${className}`}>{children}</div>;
}
