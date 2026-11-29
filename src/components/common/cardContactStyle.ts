// One look for "View Contact" on listing cards (homepage rails: properties, interiors, builders,
// flatmates), so every section's button matches. Same colour, corners, weight, icon and label;
// `full` fills a card's button row, `compact` fits tight footers.

const BASE =
  "relative z-20 inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-rose-600 font-semibold text-white shadow-xs transition hover:bg-rose-700 active:scale-[0.98] disabled:opacity-60 dark:bg-rose-600 dark:hover:bg-rose-700";

export const CARD_CONTACT_BUTTON = {
  full: `${BASE} h-10 w-full px-3 text-sm`,
  compact: `${BASE} h-8 px-3 text-xs`,
} as const;

export const CARD_CONTACT_LABEL = "View Contact";
