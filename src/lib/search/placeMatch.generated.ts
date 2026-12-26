// GENERATED from awasio-backend/src/lib/search/placeMatch.ts. Do not edit by hand:
// change the backend file, then run `npm run shared:sync` in awasio-backend.
// shared-sha256: 353aaa11518f518d5949a0486f0dd6af405c633a4c7cd9f0946a60acf3bceda0

/**
 * The one place-name matcher for every city / locality / area search in Awasio, backend and frontend.
 *
 * Master copy: awasio-backend/src/lib/search/placeMatch.ts. The frontend gets an exact copy
 * (src/lib/search/placeMatch.generated.ts) from `npm run shared:sync` in awasio-backend; its build
 * fails if that copy is edited by hand. Test cases live in placeMatchCases.ts (copied the same way)
 * and run in both repos, so a fix here is a fix everywhere.
 *
 * What it matches, best first:
 *   exact name → name starts with the text → a later word starts with it → name contains it
 *   → a typo in the whole name ("gurgoan" → Gurgaon) → a typo in a half-typed name ("hydra" → Hyderabad).
 * Old and other names ("bangalore" → Bengaluru, "bombay" → Mumbai) match like the real name, ranked just after it.
 *
 * Typo rules, kept strict so results stay sensible: at least 4 letters typed, the first letter must
 * match, 1 letter off for 4–6 letters typed, 2 letters off for 7 or more.
 *
 * Pure TypeScript with no imports, so it runs unchanged in Node and in the browser.
 */

/** Groups of names for the same place. Any name in a group finds the others. Lowercase, plain letters. */
export const PLACE_ALIAS_GROUPS: readonly (readonly string[])[] = [
  ["bengaluru", "bangalore", "banglore"],
  ["mumbai", "bombay"],
  ["kolkata", "calcutta"],
  ["chennai", "madras"],
  ["gurugram", "gurgaon"],
  ["pune", "poona"],
  ["vadodara", "baroda"],
  ["kochi", "cochin"],
  ["mysuru", "mysore"],
  ["mangaluru", "mangalore"],
  ["thiruvananthapuram", "trivandrum"],
  ["kozhikode", "calicut"],
  ["thrissur", "trichur"],
  ["tiruchirappalli", "trichy", "tiruchirapalli"],
  ["varanasi", "banaras", "benares", "kashi"],
  ["prayagraj", "allahabad"],
  ["puducherry", "pondicherry"],
  ["visakhapatnam", "vizag", "vishakhapatnam"],
  ["belagavi", "belgaum"],
  ["hubballi", "hubli"],
  ["kalaburagi", "gulbarga"],
  ["shivamogga", "shimoga"],
  ["vijayawada", "bezawada"],
  ["kanpur", "cawnpore"],
  ["delhi", "new delhi"],
  ["new york city", "new york", "nyc"],
  ["washington", "washington dc"],
  ["ho chi minh city", "saigon"],
  ["yangon", "rangoon"],
  ["kathmandu", "ktm"],
];

/** Lowercase, accents stripped, anything but letters and digits turned into single spaces. */
export function normalizePlace(s: string | null | undefined): string {
  if (!s) return "";
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Edit distance counting insert, delete, substitute and swapping two neighbouring letters as one edit each. */
export function editDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (!m) return n;
  if (!n) return m;
  let prev2: number[] = [];
  let prev: number[] = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur: number[] = [i];
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
      cur.push(v);
    }
    prev2 = prev;
    prev = cur;
  }
  return prev[n];
}

const aliasIndex: Map<string, string[]> = (() => {
  const m = new Map<string, string[]>();
  for (const group of PLACE_ALIAS_GROUPS) {
    const names = group.map(normalizePlace);
    for (const n of names) m.set(n, names.filter((x) => x !== n));
  }
  return m;
})();

/** Other names for a place ("Bengaluru" → ["bangalore", "banglore"]). Normalized. */
export function placeAliases(name: string): string[] {
  return aliasIndex.get(normalizePlace(name)) ?? [];
}

/** Rank of one normalized name against one normalized query; lower is better, null is no match. */
function rankOne(q: string, qFlat: string, name: string): number | null {
  if (!name) return null;
  const flat = name.replace(/ /g, "");
  if (name === q || flat === qFlat) return 0;
  if (name.startsWith(q) || flat.startsWith(qFlat)) return 10;
  const words = name.split(" ");
  if (words.slice(1).some((w) => w.startsWith(q) || (qFlat.length > 1 && w.startsWith(qFlat)))) return 20;
  if (name.includes(q) || flat.includes(qFlat)) return 30;

  if (qFlat.length < 4) return null;
  const allowed = qFlat.length >= 7 ? 2 : 1;
  let best: number | null = null;
  const consider = (r: number) => {
    if (best === null || r < best) best = r;
  };
  // Typo in the whole name, or in any whole word of it.
  for (const w of [flat, ...(words.length > 1 ? words : [])]) {
    if (w[0] !== qFlat[0] || Math.abs(w.length - qFlat.length) > allowed) continue;
    const d = editDistance(qFlat, w);
    if (d <= allowed) consider(40 + d * 10);
  }
  // Typo in a half-typed name: compare with the start of the name (and of each word).
  for (const w of [flat, ...words.slice(1)]) {
    if (w[0] !== qFlat[0]) continue;
    for (let len = Math.max(2, qFlat.length - 1); len <= Math.min(w.length, qFlat.length + 2); len++) {
      const d = editDistance(qFlat, w.slice(0, len));
      if (d <= allowed) consider(45 + d * 10);
    }
  }
  return best;
}

/**
 * How well `query` matches the place `name` (plus any `otherNames`, e.g. a district or a stored alias).
 * Lower is better: 0 exact, 10 starts with, 20 a later word starts with, 30 contains, 40–65 typo.
 * An old/other name scores one more than the real name would. null when it doesn't match.
 */
export function placeMatchRank(query: string, name: string, otherNames: readonly string[] = []): number | null {
  const q = normalizePlace(query);
  if (!q) return null;
  const qFlat = q.replace(/ /g, "");
  const n = normalizePlace(name);
  let best = rankOne(q, qFlat, n);
  const alts = [...placeAliases(n), ...otherNames.map(normalizePlace)];
  for (const a of alts) {
    const r = rankOne(q, qFlat, a);
    if (r !== null && (best === null || r + 1 < best)) best = r + 1;
  }
  return best;
}

/** True when `query` matches `name` at all (exact, partial, old name or typo). */
export function placeMatches(query: string, name: string, otherNames?: readonly string[]): boolean {
  return placeMatchRank(query, name, otherNames) !== null;
}

/**
 * Filters and sorts a list by how well each item's name matches `query`. Ties keep the list's own
 * order, so pass it popular-first. An empty query returns the list unchanged.
 */
export function matchPlaces<T>(
  query: string,
  items: readonly T[],
  getName: (item: T) => string | readonly string[],
  limit?: number,
): T[] {
  if (!normalizePlace(query)) return limit ? items.slice(0, limit) : items.slice();
  const scored: { item: T; rank: number; i: number }[] = [];
  items.forEach((item, i) => {
    const names = getName(item);
    const [main, ...rest] = typeof names === "string" ? [names] : names;
    const rank = placeMatchRank(query, main ?? "", rest);
    if (rank !== null) scored.push({ item, rank, i });
  });
  scored.sort((a, b) => a.rank - b.rank || a.i - b.i);
  const out = scored.map((s) => s.item);
  return limit ? out.slice(0, limit) : out;
}
