/**
 * Fit page titles and descriptions to what Google shows (about 60 / 155 characters).
 * Pages pass candidates from richest to plainest; the first that fits wins.
 */
export const TITLE_MAX = 60;
export const DESCRIPTION_MAX = 155;
const BRAND = " | Awasio";

const clip = (s: string, max: number) => {
  if (s.length <= max) return s;
  const cut = s.slice(0, max - 1);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), max * 0.6)).replace(/[\s,:;|-]+$/, "")}…`;
};

/** First candidate that fits with " | Awasio", else the first that fits without it, else the last one clipped. */
export function fitTitle(candidates: string[]): string {
  const list = candidates.map((c) => c.replace(/\s+/g, " ").trim()).filter(Boolean);
  const branded = list.find((c) => c.length + BRAND.length <= TITLE_MAX);
  if (branded) return branded + BRAND;
  return list.find((c) => c.length <= TITLE_MAX) ?? clip(list[list.length - 1] ?? "", TITLE_MAX);
}

/** The first sentence always, then each further sentence that still fits, in order. */
export function fitDescription(sentences: Array<string | false | null | undefined>): string {
  const list = sentences.filter((s): s is string => !!s && !!s.trim()).map((s) => s.replace(/\s+/g, " ").trim());
  let out = clip(list[0] ?? "", DESCRIPTION_MAX);
  for (const s of list.slice(1)) if (out.length + 1 + s.length <= DESCRIPTION_MAX) out += ` ${s}`;
  return out;
}

// Project pages use these names.
export { fitTitle as fitProjectTitle, fitDescription as fitProjectDescription };
