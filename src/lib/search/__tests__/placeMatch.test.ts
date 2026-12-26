// Same cases as awasio-backend/src/lib/search/placeMatch.test.ts: both repos must agree.
import { editDistance, matchPlaces, placeMatches } from "../placeMatch.generated";
import { PLACE_MATCH_CASES, PLACE_RANK_CASES } from "../placeMatchCases.generated";

describe("shared place matcher", () => {
  it.each(PLACE_MATCH_CASES)('"$query" vs $name → $match', ({ query, name, match }) => {
    expect(placeMatches(query, name)).toBe(match);
  });

  it.each(PLACE_RANK_CASES)('"$query" puts $first first', ({ query, names, first }) => {
    expect(matchPlaces(query, names, (n) => n)[0]).toBe(first);
  });

  it("counts a swap of two letters as one edit", () => {
    expect(editDistance("gurgoan", "gurgaon")).toBe(1);
  });
});
