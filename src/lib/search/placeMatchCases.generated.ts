// GENERATED from awasio-backend/src/lib/search/placeMatchCases.ts. Do not edit by hand:
// change the backend file, then run `npm run shared:sync` in awasio-backend.
// shared-sha256: c5bde22a3047b44f539942bdec51cbad131a6b37e863518898a18d18d8b2fff2

/**
 * Shared test cases for placeMatch.ts, run by the backend and the frontend test suites.
 * Found a search that gives the wrong place (or none)? Add a line here, then fix placeMatch.ts until
 * both suites pass. Copied to the frontend by `npm run shared:sync`.
 */

/** `query` must find `name` (or must NOT, when match is false). */
export const PLACE_MATCH_CASES: readonly { query: string; name: string; match: boolean }[] = [
  // exact and partial
  { query: "Hyderabad", name: "Hyderabad", match: true },
  { query: "hyd", name: "Hyderabad", match: true },
  { query: "mumbai", name: "Navi Mumbai", match: true },
  { query: "sector 43", name: "Sector 43", match: true },
  { query: "dlf", name: "DLF Phase 2", match: true },
  { query: "são", name: "Sao Paulo", match: true },
  // half-typed with a typo
  { query: "hydra", name: "Hyderabad", match: true },
  { query: "hydera", name: "Hyderabad", match: true },
  { query: "luckno", name: "Lucknow", match: true },
  { query: "kolkat", name: "Kolkata", match: true },
  { query: "ahmdab", name: "Ahmedabad", match: true },
  { query: "mumabi", name: "Navi Mumbai", match: true },
  // whole-name typos
  { query: "hydrabad", name: "Hyderabad", match: true },
  { query: "gurgoan", name: "Gurgaon", match: true },
  { query: "chandigarth", name: "Chandigarh", match: true },
  { query: "koramangla", name: "Koramangala", match: true },
  { query: "whitefeild", name: "Whitefield", match: true },
  // old and other names
  { query: "bangalore", name: "Bengaluru", match: true },
  { query: "banglore", name: "Bengaluru", match: true },
  { query: "bombay", name: "Mumbai", match: true },
  { query: "calcutta", name: "Kolkata", match: true },
  { query: "madras", name: "Chennai", match: true },
  { query: "gurgaon", name: "Gurugram", match: true },
  { query: "gurugram", name: "Gurgaon", match: true },
  { query: "poona", name: "Pune", match: true },
  { query: "baroda", name: "Vadodara", match: true },
  { query: "trivandrum", name: "Thiruvananthapuram", match: true },
  { query: "allahabad", name: "Prayagraj", match: true },
  { query: "vizag", name: "Visakhapatnam", match: true },
  { query: "nyc", name: "New York City", match: true },
  // must NOT match
  { query: "hydra", name: "Bhadra", match: false },
  { query: "hydra", name: "Delhi", match: false },
  { query: "pune", name: "Kanpur", match: false },
  { query: "hy", name: "Bhadra", match: false },
  { query: "noida", name: "Nadia", match: false },
  { query: "delhi", name: "Dehri", match: false },
];

/** Typing `query` into a list of `names` must put `first` at the top. */
export const PLACE_RANK_CASES: readonly { query: string; names: string[]; first: string }[] = [
  { query: "hydra", names: ["Bhadra", "Hydra Colony Road", "Hyderabad"], first: "Hydra Colony Road" },
  { query: "hydra", names: ["Bhadra", "Hyderabad", "Haridwar"], first: "Hyderabad" },
  { query: "pune", names: ["Kanpur", "Singampuneri", "Pune"], first: "Pune" },
  { query: "mumbai", names: ["Navi Mumbai", "Mumbai"], first: "Mumbai" },
  { query: "bangalore", names: ["Bangalpur", "Bengaluru"], first: "Bengaluru" },
  { query: "noi", names: ["Greater Noida", "Noida"], first: "Noida" },
  { query: "gurgaon", names: ["Gurgaon Road", "Gurugram"], first: "Gurugram" },
];
