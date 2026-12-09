import React from "react";

export type SkeletonVariant = "grid" | "form" | "pricing" | "dashboard" | "search";

const bar = "rounded bg-slate-200 dark:bg-slate-800 animate-pulse";
const soft = "rounded bg-slate-100 dark:bg-slate-800/60 animate-pulse";
const card = "rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900";

function GridBody() {
  return (
    <>
      <div className="flex flex-wrap gap-2">
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="h-9 w-28 rounded-full bg-slate-200 dark:bg-slate-800 animate-pulse" />
        ))}
      </div>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} className={`${card} overflow-hidden`}>
            <div className="h-44 w-full bg-slate-200 dark:bg-slate-800 animate-pulse" />
            <div className="space-y-2 p-4">
              <div className={`h-5 w-3/4 ${bar}`} />
              <div className={`h-3 w-1/2 ${soft}`} />
              <div className={`h-4 w-1/3 ${bar}`} />
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

function FormBody() {
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_420px] lg:items-start">
      <div className="space-y-4">
        <div className={`h-6 w-32 ${soft}`} />
        <div className={`h-4 w-full ${soft}`} />
        <div className={`h-4 w-5/6 ${soft}`} />
        <div className="grid grid-cols-2 gap-3 pt-2 sm:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className={`h-20 ${card} animate-pulse`} />
          ))}
        </div>
      </div>
      <div className={`${card} space-y-4 p-6`}>
        <div className={`h-6 w-48 ${bar}`} />
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-11 w-full rounded-xl bg-slate-100 dark:bg-slate-800/60 animate-pulse" />
        ))}
        <div className="h-12 w-full rounded-xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
      </div>
    </div>
  );
}

function PricingBody() {
  return (
    <div className="grid gap-5 md:grid-cols-3">
      {[1, 2, 3].map((i) => (
        <div key={i} className={`${card} space-y-4 p-6`}>
          <div className={`h-5 w-24 ${bar}`} />
          <div className={`h-9 w-32 ${bar}`} />
          {[1, 2, 3, 4, 5].map((j) => (
            <div key={j} className={`h-3 w-full ${soft}`} />
          ))}
          <div className="h-11 w-full rounded-xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
        </div>
      ))}
    </div>
  );
}

function DashboardBody() {
  return (
    <>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className={`${card} space-y-2 p-4`}>
            <div className={`h-3 w-20 ${soft}`} />
            <div className={`h-7 w-16 ${bar}`} />
          </div>
        ))}
      </div>
      <div className={`${card} space-y-3 p-5`}>
        <div className={`h-5 w-40 ${bar}`} />
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="flex items-center gap-3">
            <div className="h-12 w-12 shrink-0 rounded-xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
            <div className="flex-1 space-y-2">
              <div className={`h-4 w-2/3 ${bar}`} />
              <div className={`h-3 w-1/3 ${soft}`} />
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

/** Search hero (title + search box) over a grey results grid: new projects, buy/rent, flatmates. */
function SearchLayout() {
  return (
    <div className="min-h-full bg-slate-50 dark:bg-slate-950">
      <div className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/60">
        <div className="mx-auto max-w-7xl px-3 py-3 sm:px-6 sm:py-7 lg:px-8">
          <div className={`mb-3 h-3 w-40 ${soft}`} />
          <div className={`h-6 w-64 max-w-full rounded-lg sm:h-9 sm:w-96 ${bar}`} />
          <div className={`mt-2 hidden h-4 w-[28rem] max-w-full sm:block ${soft}`} />
          <div className="mt-2.5 flex flex-col gap-2 rounded-2xl border border-slate-200/90 bg-white p-2 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:mt-5">
            <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-2 md:grid-cols-[auto_minmax(12rem,1fr)_auto]">
              <div className="h-10 w-28 rounded-xl bg-slate-100 dark:bg-slate-800/60 animate-pulse" />
              <div className="h-10 w-full rounded-xl bg-slate-100 dark:bg-slate-800/60 animate-pulse" />
              <div className="hidden h-10 w-28 rounded-xl bg-slate-200 dark:bg-slate-800 animate-pulse md:block" />
            </div>
            <div className="grid grid-cols-2 gap-2 md:hidden">
              <div className="h-10 rounded-xl bg-slate-100 dark:bg-slate-800/60 animate-pulse" />
              <div className="h-10 rounded-xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
            </div>
          </div>
        </div>
      </div>
      <div className="mx-auto max-w-7xl px-3 py-3 sm:px-6 sm:py-6 lg:px-8">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 xl:gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className={`${card} overflow-hidden`}>
              <div className="h-44 w-full bg-slate-200 dark:bg-slate-800 animate-pulse" />
              <div className="space-y-2 p-4">
                <div className={`h-5 w-3/4 ${bar}`} />
                <div className={`h-3 w-1/2 ${soft}`} />
                <div className={`h-4 w-1/3 ${bar}`} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const bodies: Record<Exclude<SkeletonVariant, "search">, () => React.ReactElement> = {
  grid: GridBody,
  form: FormBody,
  pricing: PricingBody,
  dashboard: DashboardBody,
};

/** Title + body placeholder, without the header. */
export function SkeletonContent({ variant = "grid" }: { variant?: SkeletonVariant }) {
  if (variant === "search") return <SearchLayout />;
  const Body = bodies[variant];
  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 lg:py-8">
      <div className="space-y-2">
        <div className={`h-8 w-72 max-w-full rounded-lg ${bar}`} />
        <div className={`h-4 w-96 max-w-full ${soft}`} />
      </div>
      <Body />
    </div>
  );
}

/** Pick the skeleton that best matches a destination path. */
export function skeletonVariantForPath(path: string): SkeletonVariant {
  if (path.startsWith("/dashboard")) return "dashboard";
  if (path.startsWith("/pricing")) return "pricing";
  // Listing pages with a search hero. Project detail pages (/new-projects/<slug>) keep the grid.
  if (path === "/new-projects" || /^\/(buy|rent|pg|commercial|plot|flatmates?|search)(\/|$)/.test(path)) return "search";
  if (path.startsWith("/post-") || path.startsWith("/list-") || path.startsWith("/rent-out-") || path.startsWith("/sell-property")) return "form";
  return "grid";
}
