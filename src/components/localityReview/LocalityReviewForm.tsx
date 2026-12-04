"use client";

import React, { useEffect, useRef, useState } from "react";
import { Check, CloudCheck, Gift, Loader2, MapPin, Share2, Sparkles, Star } from "lucide-react";
import { INDIAN_STATES_AND_UTS } from "@/components/propertyListing/LocationStep";
import { SearchableSelect } from "@/components/propertyListing/SearchableSelect";
import { PropertyListingCitySelector, type CitySelection } from "@/components/propertyListing/PropertyListingCitySelector";
import { PropertyListingLocalitySelector, type LocalitySelection } from "@/components/propertyListing/PropertyListingLocalitySelector";
import { cn } from "@/components/ui/utils";
import { BEST_FOR, LEGAL_QUESTIONS, LIVING_QUESTIONS, NOTE_MAX, RECOMMEND, RELATIONS, noteProblem, type Option, type Question } from "./questions";

/**
 * One-screen locality review: pick the area, tap one chip per row, optional note, submit.
 * Every answer is predefined; the only free text is a short, filtered note.
 * Answers are kept as a draft in this browser on every tap and sent to the server once, on submit.
 */

const MIN_LIVING = 5;
const DRAFT_KEY = "awasio.localityReview.draft.v1";

type Draft = {
  state: string;
  city: CitySelection | null;
  locality: LocalitySelection | null;
  relation: string;
  overall: number;
  answers: Record<string, string>;
  bestFor: string[];
  recommend: string;
  note: string;
};
const EMPTY: Draft = { state: "", city: null, locality: null, relation: "", overall: 0, answers: {}, bestFor: [], recommend: "", note: "" };

const TONE: Record<Option["tone"], { on: string; dot: string }> = {
  good: { on: "border-emerald-500 bg-emerald-500 text-white shadow-emerald-500/30", dot: "bg-emerald-500" },
  mid: { on: "border-amber-500 bg-amber-500 text-white shadow-amber-500/30", dot: "bg-amber-500" },
  bad: { on: "border-rose-500 bg-rose-500 text-white shadow-rose-500/30", dot: "bg-rose-500" },
  unknown: { on: "border-slate-500 bg-slate-500 text-white shadow-slate-500/30", dot: "bg-slate-400" },
};
const TONE_POINTS: Record<Option["tone"], number | null> = { good: 1, mid: 0.5, bad: 0, unknown: null };

/** Live score out of 10 from the stars and the living answers (what the locality page will show). */
function liveScore(d: Draft): number | null {
  const pts = LIVING_QUESTIONS.map((q) => q.options.find((o) => o.value === d.answers[q.id])).map((o) => (o ? TONE_POINTS[o.tone] : null)).filter((x): x is number => x != null);
  if (!d.overall && !pts.length) return null;
  const parts: number[] = [];
  if (d.overall) parts.push((d.overall - 1) / 4);
  if (pts.length) parts.push(pts.reduce((a, b) => a + b, 0) / pts.length);
  return Math.round((parts.reduce((a, b) => a + b, 0) / parts.length) * 100) / 10;
}

export function LocalityReviewForm() {
  const [d, setD] = useState<Draft>(EMPTY);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((cur) => ({ ...cur, [k]: v }));
  const [hoverStar, setHoverStar] = useState(0);
  const [showLegal, setShowLegal] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [tried, setTried] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const loaded = useRef(false);

  // Restore the draft once (browser only), then save it on every change.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      const draft = raw ? { ...EMPTY, ...(JSON.parse(raw) as Partial<Draft>) } : EMPTY;
      // Promo links pass ?city=&locality= to start on the right area (unless a draft already has one).
      const q = new URLSearchParams(window.location.search);
      const qCity = q.get("city")?.trim();
      const qLoc = q.get("locality")?.trim();
      if (!draft.city && qCity) {
        draft.city = { name: qCity.slice(0, 80) };
        if (qLoc) draft.locality = { name: qLoc.slice(0, 120) };
      }
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (raw || qCity) setD(draft);
    } catch {
      /* ignore a broken draft */
    }
    loaded.current = true;
  }, []);
  useEffect(() => {
    if (!loaded.current) return;
    const t = setTimeout(() => {
      try {
        localStorage.setItem(DRAFT_KEY, JSON.stringify(d));
        setSavedAt(Date.now());
      } catch {
        /* storage full or blocked */
      }
    }, 300);
    return () => clearTimeout(t);
  }, [d]);

  const { state, city, locality, relation, overall, answers, bestFor, recommend, note } = d;
  // Owners / ex-residents usually know the legal status; tenants opt in.
  const legalOpen = showLegal || relation === "OWNER" || relation === "EX_RESIDENT";
  const score = liveScore(d);

  const livingDone = LIVING_QUESTIONS.filter((q) => answers[q.id]).length;
  const noteError = noteProblem(note);
  // Only 4 answers are required to submit; 5+ living rows are needed for the 100 credits.
  const required = [Boolean(locality), Boolean(relation), overall > 0, Boolean(recommend), !noteError];
  const earnsCredits = livingDone >= MIN_LIVING;
  // What to do next, shown on the button until everything required is answered.
  const nextStep = !locality
    ? "Pick your area"
    : !relation
      ? "Choose Owner / Tenant"
      : !overall
        ? "Tap the overall stars"
        : !recommend
            ? "Would you recommend it?"
            : noteError
              ? "Fix the note"
              : "";
  const progress = Math.round((required.filter(Boolean).length / required.length) * 100);
  const ready = required.every(Boolean);

  const submit = async () => {
    setTried(true);
    if (!ready) {
      document.querySelector("[data-missing='true']")?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setSubmitting(true);
    // Preview: the review API is not built yet. Here we would ask for OTP (if logged out) and POST.
    await new Promise((r) => setTimeout(r, 700));
    setSubmitting(false);
    setSubmitted(true);
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch {
      /* ignore */
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  if (submitted && locality && city) {
    return <ThankYou locality={locality.name} city={city.name} overall={overall} answers={answers} recommend={recommend} />;
  }

  return (
    <div className="space-y-4">
      {/* Hero */}
      <header className="text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-3 py-1 text-xs font-bold text-rose-600 shadow-sm ring-1 ring-rose-100 backdrop-blur dark:bg-slate-900/80 dark:ring-rose-900">
          <Gift className="h-3.5 w-3.5" /> Earn 100 credits
        </span>
        <h1 className="mt-3 text-2xl font-black tracking-tight text-slate-950 sm:text-4xl dark:text-white">
          How is life in <span className="bg-gradient-to-r from-rose-600 to-orange-500 bg-clip-text text-transparent">your area?</span>
        </h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-slate-600 dark:text-slate-400">Tap one answer per row. Takes under a minute and helps thousands of home seekers.</p>
      </header>

      <div className="rounded-3xl border border-slate-200/80 bg-white p-4 shadow-xl shadow-rose-500/5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        {/* Location */}
        <Section title="Your area" required icon={<MapPin className="h-4 w-4" />} missing={tried && !locality}>
          <div className="grid gap-2 sm:grid-cols-3">
            <SearchableSelect
              value={state}
              onChange={(v) => setD((cur) => ({ ...cur, state: v, city: null, locality: null }))}
              options={INDIAN_STATES_AND_UTS}
              placeholder="State"
              searchPlaceholder="Search state…"
              searchable
              aria-label="State"
            />
            <PropertyListingCitySelector
              value={city?.name ?? ""}
              selectedState={state || undefined}
              countryCode="IN"
              placeholder="City"
              hasError={tried && !city}
              onChange={(c) => setD((cur) => ({ ...cur, city: c, state: cur.state || c.state || "", locality: null }))}
            />
            <PropertyListingLocalitySelector
              value={locality?.name ?? ""}
              cityName={city?.name ?? ""}
              selectedState={state || undefined}
              countryCode="IN"
              placeholder={city ? "Locality / colony" : "Pick city first"}
              hasError={tried && !locality}
              menuAlignEnd
              onChange={(l) => set("locality", l)}
            />
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2" data-missing={tried && !relation}>
            <span className="text-xs font-semibold text-slate-500">I am <Req /></span>
            {RELATIONS.map((r) => (
              <Chip key={r.value} active={relation === r.value} onClick={() => set("relation", r.value)} tone="neutral">
                {r.label}
              </Chip>
            ))}
          </div>
        </Section>

        {/* Overall */}
        <div className="my-4 flex flex-col items-center gap-1 rounded-2xl bg-gradient-to-br from-rose-50 to-orange-50 py-4 dark:from-rose-950/30 dark:to-slate-900" data-missing={tried && !overall}>
          <p className="text-sm font-bold text-slate-800 dark:text-slate-100">Overall, how would you rate it? <Req /></p>
          <div className="flex gap-1.5" onMouseLeave={() => setHoverStar(0)}>
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" aria-label={`${n} star`} onMouseEnter={() => setHoverStar(n)} onClick={() => set("overall", n)} className="transition-transform active:scale-90 hover:scale-110">
                <Star className={cn("h-9 w-9", (hoverStar || overall) >= n ? "fill-amber-400 text-amber-400" : "text-slate-300 dark:text-slate-600")} />
              </button>
            ))}
          </div>
          <p className="h-4 text-xs font-semibold text-amber-600">{["", "Poor", "Below average", "Average", "Good", "Excellent"][hoverStar || overall]}</p>
        </div>

        {/* Living */}
        <Section
          title="Living here"
          icon={<Sparkles className="h-4 w-4" />}
          hint={`${livingDone}/${LIVING_QUESTIONS.length}`}
          badge={
            <span className={cn("ml-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold", earnsCredits ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300" : "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300")}>
              <Gift className="h-3 w-3" /> {earnsCredits ? "Credits unlocked" : `${MIN_LIVING - livingDone} more for 100 credits`}
            </span>
          }
        >
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {LIVING_QUESTIONS.map((q) => (
              <Row key={q.id} q={q} value={answers[q.id]} onPick={(v) => set("answers", { ...answers, [q.id]: v })} />
            ))}
          </div>
        </Section>

        {/* Legal */}
        <div className="mt-4 rounded-2xl border border-indigo-100 bg-indigo-50/50 p-3 sm:p-4 dark:border-indigo-900/60 dark:bg-indigo-950/20">
          <div className="flex items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-sm font-bold text-indigo-900 dark:text-indigo-200">📜 Legal & approvals <span className="text-xs font-medium text-indigo-500">(optional)</span></p>
            {!legalOpen && (
              <button type="button" onClick={() => setShowLegal(true)} className="text-xs font-bold text-indigo-600 hover:underline">
                I know about this →
              </button>
            )}
          </div>
          {legalOpen ? (
            <div className="mt-1 divide-y divide-indigo-100 dark:divide-indigo-900/50">
              {LEGAL_QUESTIONS.map((q) => (
                <Row key={q.id} q={q} value={answers[q.id]} onPick={(v) => set("answers", { ...answers, [q.id]: v })} />
              ))}
            </div>
          ) : (
            <p className="mt-1 text-xs text-indigo-700/80 dark:text-indigo-300/80">Is the colony approved? Proper registry? Bank loans? Buyers really want to know.</p>
          )}
        </div>

        {/* Best for + recommend */}
        <div className="mt-4 space-y-3">
          <div>
            <p className="mb-2 text-sm font-bold text-slate-800 dark:text-slate-100">👨‍👩‍👧 Best for <span className="text-xs font-medium text-slate-400">(up to 2)</span></p>
            <div className="flex flex-wrap gap-2">
              {BEST_FOR.map((b) => (
                <Chip
                  key={b}
                  tone="neutral"
                  active={bestFor.includes(b)}
                  onClick={() => set("bestFor", bestFor.includes(b) ? bestFor.filter((x) => x !== b) : bestFor.length < 2 ? [...bestFor, b] : [bestFor[1], b])}
                >
                  {b}
                </Chip>
              ))}
            </div>
          </div>
          <div data-missing={tried && !recommend} className={cn("rounded-2xl p-3", tried && !recommend && "ring-2 ring-rose-300")}>
            <p className="mb-2 text-sm font-bold text-slate-800 dark:text-slate-100">👍 Would you recommend living here? <Req /></p>
            <div className="grid grid-cols-3 gap-2">
              {RECOMMEND.map((r) => (
                <button
                  key={r.value}
                  type="button"
                  onClick={() => set("recommend", r.value)}
                  className={cn(
                    "rounded-2xl border-2 py-3 text-sm font-bold transition active:scale-95",
                    recommend === r.value ? cn(TONE[r.tone].on, "shadow-lg") : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200",
                  )}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Note */}
        <div className="mt-4">
          <label htmlFor="lr-note" className="mb-1.5 block text-sm font-bold text-slate-800 dark:text-slate-100">
            Anything a new resident should know? <span className="text-xs font-medium text-slate-400">(optional)</span>
          </label>
          <textarea
            id="lr-note"
            rows={3}
            maxLength={NOTE_MAX}
            value={note}
            onChange={(e) => set("note", e.target.value)}
            placeholder="e.g. Main road floods in July, but inner lanes are fine. Good evening market near the temple."
            className={cn(
              "w-full resize-none rounded-2xl border bg-slate-50 p-3 text-sm outline-none transition focus:bg-white focus:ring-2 dark:bg-slate-950",
              noteError ? "border-rose-400 focus:ring-rose-200" : "border-slate-200 focus:border-rose-400 focus:ring-rose-100 dark:border-slate-700",
            )}
          />
          <div className="mt-1 flex justify-between text-[11px]">
            <span className="text-rose-600">{noteError}</span>
            <span className="text-slate-400">{note.length}/{NOTE_MAX}</span>
          </div>
        </div>

        <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
          <span className="font-semibold text-rose-600">*</span> Required. Everything else is optional; answer at least {MIN_LIVING} &ldquo;Living here&rdquo; rows to earn 100 credits.{" "}
          Credits are given for honest reviews, positive or negative, after a quick check. One rewarded review per locality.
        </p>
      </div>

      {/* Sticky submit */}
      <div className="fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 rounded-t-2xl border-t border-slate-200 bg-white/95 px-3 pb-3 pt-3 shadow-[0_-8px_24px_rgba(0,0,0,0.08)] backdrop-blur lg:static lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none dark:border-slate-800 dark:bg-slate-950/95 lg:dark:bg-transparent">
        <div className="mx-auto max-w-2xl">
          <div className="mb-2 flex items-center justify-between text-[11px] font-semibold text-slate-500">
            <span className="truncate">{locality ? `📍 ${locality.name}${city ? `, ${city.name}` : ""}` : "Pick your area to start"}</span>
            {savedAt ? (
              <span className="inline-flex shrink-0 items-center gap-1 text-emerald-600">
                <CloudCheck className="h-3.5 w-3.5" /> Draft saved
              </span>
            ) : null}
          </div>
          <div className="flex items-center gap-3">
            <ScoreRing score={score} progress={progress} />
            <button
              type="button"
              onClick={() => void submit()}
              disabled={submitting}
              className={cn(
                "flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl text-base font-black text-white shadow-lg transition active:scale-[0.98]",
                ready ? "bg-gradient-to-r from-rose-600 to-orange-500 shadow-rose-500/30" : "bg-rose-50 text-rose-700 shadow-none ring-1 ring-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:ring-rose-900",
              )}
            >
              {submitting ? <Loader2 className="h-5 w-5 animate-spin" /> : <Gift className="h-5 w-5" />}
              {!ready ? `${nextStep} · ${progress}%` : earnsCredits ? "Submit & get 100 credits" : "Submit review"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- pieces

/** Red asterisk for required answers. */
function Req() {
  return (
    <span className="ml-0.5 font-bold text-rose-600" aria-label="required" title="Required">
      *
    </span>
  );
}

/** Live area score (out of 10) inside a ring that fills with form progress. */
function ScoreRing({ score, progress }: { score: number | null; progress: number }) {
  const r = 20;
  const c = 2 * Math.PI * r;
  const color = score == null ? "#cbd5e1" : score >= 7 ? "#10b981" : score >= 4.5 ? "#f59e0b" : "#f43f5e";
  return (
    <div className="relative flex h-12 w-12 shrink-0 items-center justify-center" title="Your score for this area">
      <svg width="48" height="48" viewBox="0 0 48 48" className="-rotate-90">
        <circle cx="24" cy="24" r={r} fill="none" stroke="currentColor" strokeWidth="4" className="text-slate-200 dark:text-slate-800" />
        <circle cx="24" cy="24" r={r} fill="none" stroke={color} strokeWidth="4" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c - (progress / 100) * c} className="transition-all duration-500" />
      </svg>
      <span className="absolute text-sm font-black text-slate-900 dark:text-white">{score == null ? "–" : score.toFixed(1)}</span>
    </div>
  );
}

function Section({ title, icon, hint, missing, required, badge, children }: { title: string; icon: React.ReactNode; hint?: string; missing?: boolean; required?: boolean; badge?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section data-missing={missing} className={cn("rounded-2xl", missing && "ring-2 ring-rose-300 ring-offset-4 dark:ring-offset-slate-900")}>
      <div className="mb-2 flex items-center justify-between">
        <h2 className="flex items-center gap-1.5 text-sm font-bold text-slate-800 dark:text-slate-100">
          <span className="text-rose-500">{icon}</span> {title}
          {required && <Req />}
          {badge}
        </h2>
        {hint && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-500 dark:bg-slate-800">{hint}</span>}
      </div>
      {children}
    </section>
  );
}

function Row({ q, value, onPick }: { q: Question; value?: string; onPick: (v: string) => void }) {
  return (
    <div className="flex flex-col gap-1.5 py-2.5 sm:flex-row sm:items-center sm:gap-3">
      <p className="flex w-44 shrink-0 items-center gap-2 text-[13px] font-semibold text-slate-700 dark:text-slate-200">
        <span className="text-base">{q.icon}</span>
        {q.label}
        {value && <Check className="h-3.5 w-3.5 text-emerald-500" />}
      </p>
      <div className="flex flex-wrap gap-1.5">
        {q.options.map((opt) => (
          <Chip key={opt.value} active={value === opt.value} tone={opt.tone} onClick={() => onPick(opt.value)}>
            {opt.label}
          </Chip>
        ))}
      </div>
    </div>
  );
}

function Chip({ active, tone, onClick, children }: { active: boolean; tone: Option["tone"] | "neutral"; onClick: () => void; children: React.ReactNode }) {
  const on = tone === "neutral" ? "border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-slate-900" : cn(TONE[tone].on, "shadow-md");
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all active:scale-95",
        active ? on : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300",
      )}
    >
      {tone !== "neutral" && !active && <span className={cn("h-1.5 w-1.5 rounded-full", TONE[tone].dot)} />}
      {children}
    </button>
  );
}

function ThankYou({ locality, city, overall, answers, recommend }: { locality: string; city: string; overall: number; answers: Record<string, string>; recommend: string }) {
  const good = LIVING_QUESTIONS.filter((q) => q.options.find((o) => o.value === answers[q.id])?.tone === "good");
  const shareText = `I rated ${locality}, ${city}: ${overall}/5 ⭐. ${good.length ? `Good: ${good.map((q) => q.label.toLowerCase()).join(", ")}.` : ""} How is your area? Rate it on Awasio`;
  return (
    <div className="space-y-4 text-center">
      <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-emerald-400 to-emerald-600 text-white shadow-xl shadow-emerald-500/30">
        <Check className="h-10 w-10" strokeWidth={3} />
      </div>
      <h1 className="text-2xl font-black text-slate-950 sm:text-3xl dark:text-white">Thanks for rating {locality}!</h1>
      <p className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-4 py-1.5 text-sm font-bold text-amber-700 ring-1 ring-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:ring-amber-800">
        <Gift className="h-4 w-4" /> +100 credits after a quick check
      </p>
      <div className="mx-auto max-w-sm rounded-3xl bg-gradient-to-br from-rose-600 to-orange-500 p-5 text-left text-white shadow-xl">
        <p className="text-xs font-semibold uppercase tracking-wider opacity-80">My area on Awasio</p>
        <p className="mt-1 text-xl font-black">{locality}, {city}</p>
        <p className="mt-1 text-3xl font-black">{"★".repeat(overall)}<span className="opacity-30">{"★".repeat(5 - overall)}</span></p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {good.slice(0, 4).map((q) => (
            <span key={q.id} className="rounded-full bg-white/20 px-2.5 py-1 text-xs font-bold">{q.icon} {q.label}</span>
          ))}
        </div>
        <p className="mt-3 text-sm font-semibold">{recommend === "YES" ? "😊 I recommend living here" : recommend === "MAYBE" ? "😐 Good, with some issues" : "😞 I wouldn't recommend it"}</p>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
        <a
          href={`https://wa.me/?text=${encodeURIComponent(`${shareText} https://awasio.com/rate-your-area`)}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-6 font-bold text-white shadow-lg hover:bg-emerald-700"
        >
          <Share2 className="h-4 w-4" /> Share on WhatsApp
        </a>
        <button type="button" onClick={() => window.location.reload()} className="h-12 rounded-2xl border border-slate-300 px-6 font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200">
          Rate another area
        </button>
      </div>
      <p className="text-xs text-slate-400">Preview: reviews are not saved yet.</p>
    </div>
  );
}
