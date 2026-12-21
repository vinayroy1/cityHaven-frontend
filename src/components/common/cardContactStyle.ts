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

// Card footer pair, used on every listing card (search results, homepage rails, directories): View Contact + WhatsApp
// side by side, equal width, identical size. Icons are fixed (shrink-0) and labels never wrap, so every card reads alike.
// The row is a size container: when it is narrower than 18rem (two buttons under ~140px: homepage rails, a flatmate card's right column)
// the pair steps down one size (12px text, 14px icon, tighter padding) instead of the label touching the edges.
const ACTION =
  "relative z-20 inline-flex h-10 min-w-0 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-2 text-[13px] font-semibold text-white shadow-xs transition active:scale-[0.98] disabled:opacity-60 @max-[18rem]:gap-1 @max-[18rem]:px-1.5 @max-[18rem]:text-xs";

export const CARD_ACTION = {
  row: "@container relative z-10 flex w-full items-center gap-2",
  call: `${ACTION} bg-rose-600 hover:bg-rose-700 dark:bg-rose-600 dark:hover:bg-rose-700`,
  whatsapp: `${ACTION} bg-gradient-to-b from-[#1fb75c] to-[#13924a] hover:from-[#1aa653] hover:to-[#0f7f3f]`,
  icon: "h-4 w-4 shrink-0 @max-[18rem]:h-3.5 @max-[18rem]:w-3.5",
} as const;

export const CARD_WHATSAPP_LABEL = "WhatsApp";
