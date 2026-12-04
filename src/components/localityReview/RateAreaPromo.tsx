import Link from "next/link";
import { ArrowRight, Gift, Star } from "lucide-react";
import { cn } from "@/components/ui/utils";
import { LOCALITY_REVIEWS_LIVE, REVIEW_CREDITS, rateAreaHref } from "./config";

/**
 * "Rate your area, earn 100 free credits" card. Server-rendered, no JS. Renders nothing until reviews are live.
 * variant "wide": homepage band; "compact": sidebar / inside a locality guide.
 */
export function RateAreaPromo({
  locality,
  city,
  source,
  variant = "wide",
  className,
}: {
  locality?: string | null;
  city?: string | null;
  source: string;
  variant?: "wide" | "compact";
  className?: string;
}) {
  if (!LOCALITY_REVIEWS_LIVE) return null;
  const where = locality ? `${locality}${city ? `, ${city}` : ""}` : "your area";
  const href = rateAreaHref({ locality, city, source });

  if (variant === "compact") {
    return (
      <Link
        href={href}
        className={cn(
          "group flex items-center gap-3 rounded-2xl border border-rose-200/70 bg-gradient-to-br from-rose-50 to-orange-50 p-3.5 transition hover:shadow-md dark:border-rose-900/60 dark:from-rose-950/40 dark:to-slate-900",
          className,
        )}
      >
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-rose-500 to-orange-400 text-white shadow">
          <Gift className="h-5 w-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-black text-slate-900 dark:text-white">Live in {where}?</span>
          <span className="block text-xs text-slate-600 dark:text-slate-400">Rate it in 60 sec · earn {REVIEW_CREDITS} free credits</span>
        </span>
        <ArrowRight className="h-4 w-4 shrink-0 text-rose-600 transition group-hover:translate-x-0.5" />
      </Link>
    );
  }

  return (
    <section className={cn("mx-auto w-full max-w-6xl px-4 sm:px-6", className)}>
      <Link
        href={href}
        className="group relative flex flex-col gap-4 overflow-hidden rounded-3xl bg-gradient-to-r from-rose-600 via-rose-500 to-orange-400 p-5 text-white shadow-xl shadow-rose-500/20 sm:flex-row sm:items-center sm:p-7"
      >
        <div aria-hidden className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full bg-white/10 blur-2xl" />
        <div className="flex items-center gap-1 text-amber-200" aria-hidden>
          {[0, 1, 2, 3, 4].map((i) => (
            <Star key={i} className="h-5 w-5 fill-current" />
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold uppercase tracking-wider text-white/80">Rate your area · earn {REVIEW_CREDITS} free credits</p>
          <h2 className="mt-1 text-xl font-black leading-tight sm:text-2xl">How is life in {where}? Tell home seekers.</h2>
          <p className="mt-1 text-sm text-white/85">Safety, water, power, monsoon, colony approval. Tap answers, takes under a minute.</p>
        </div>
        <span className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-2xl bg-white px-5 font-black text-rose-600 shadow transition group-hover:gap-3">
          Rate my area <ArrowRight className="h-4 w-4" />
        </span>
      </Link>
    </section>
  );
}
