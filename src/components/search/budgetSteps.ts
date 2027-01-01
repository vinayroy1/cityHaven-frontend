import { getCountry, type CountryCode } from "@/config/countries";
import type { IntentKey } from "./searchQuery";

/** Price filter steps. "COMMERCIAL_RENT" is commercial by the month; the rest are the search tabs. */
type StepList = IntentKey | "COMMERCIAL_RENT";

const L = 100_000;
const CR = 10_000_000;

/** India; also Nepal and Bangladesh, whose prices are of the same size and counted in lakh / crore. */
const LAKH_STEPS: Record<StepList, number[]> = {
  BUY: [10 * L, 20 * L, 30 * L, 50 * L, 75 * L, 1 * CR, 1.5 * CR, 2 * CR, 3 * CR, 5 * CR, 10 * CR],
  RENT: [5_000, 10_000, 15_000, 20_000, 25_000, 30_000, 40_000, 50_000, 75_000, 1 * L],
  PG: [3_000, 5_000, 7_000, 10_000, 12_000, 15_000, 20_000, 25_000],
  FLATMATE: [3_000, 5_000, 7_000, 10_000, 15_000, 20_000, 25_000, 35_000, 50_000, 75_000, 100_000],
  COMMERCIAL: [25 * L, 50 * L, 1 * CR, 2 * CR, 5 * CR, 10 * CR, 25 * CR, 50 * CR],
  COMMERCIAL_RENT: [5_000, 10_000, 20_000, 30_000, 50_000, 75_000, 100_000, 150_000, 200_000, 300_000, 500_000, 1_000_000],
  PLOT: [10 * L, 25 * L, 50 * L, 1 * CR, 2 * CR, 5 * CR, 10 * CR, 20 * CR],
};

/** Every other country: UK-sized prices, multiplied by the country's scale below. */
const ROOM = [200, 300, 400, 500, 600, 800, 1_000, 1_200, 1_600, 2_000, 3_000];
const BASE_STEPS: Record<StepList, number[]> = {
  BUY: [100_000, 150_000, 200_000, 300_000, 400_000, 500_000, 750_000, 1_000_000, 1_500_000, 2_000_000, 3_000_000, 5_000_000],
  RENT: [500, 750, 1_000, 1_250, 1_500, 2_000, 2_500, 3_000, 4_000, 5_000, 7_500, 10_000],
  PG: ROOM,
  FLATMATE: ROOM,
  COMMERCIAL: [100_000, 200_000, 400_000, 600_000, 1_000_000, 2_000_000, 5_000_000, 10_000_000, 20_000_000],
  COMMERCIAL_RENT: [500, 1_000, 2_000, 3_000, 5_000, 7_500, 10_000, 20_000, 30_000, 50_000],
  PLOT: [20_000, 50_000, 100_000, 200_000, 400_000, 1_000_000, 2_000_000, 5_000_000],
};

type Scale = { sale: number; rent: number; room: number };
const ONE: Scale = { sale: 1, rent: 1, room: 1 };
const GULF_DINAR: Scale = { sale: 0.5, rent: 0.2, room: 0.1 };

/** How large home prices, rents and room rents are against the base. A new country must be added here. */
const SCALE: Record<CountryCode, Scale | "lakh"> = {
  IN: "lakh",
  NP: "lakh",
  BD: "lakh",
  LK: { sale: 100, rent: 40, room: 40 },
  GB: ONE,
  IE: ONE,
  US: ONE,
  CA: ONE,
  MY: ONE,
  AU: { sale: 2, rent: 1, room: 1 },
  NZ: { sale: 2, rent: 1, room: 1 },
  SG: { sale: 2, rent: 1, room: 1 },
  CH: { sale: 2, rent: 1, room: 1 },
  AE: { sale: 2, rent: 4, room: 2 },
  QA: { sale: 2, rent: 4, room: 2 },
  SA: { sale: 2, rent: 2, room: 2 },
  KW: GULF_DINAR,
  OM: GULF_DINAR,
  BH: GULF_DINAR,
};

const SCALE_OF: Record<StepList, keyof Scale> = {
  BUY: "sale",
  PLOT: "sale",
  COMMERCIAL: "sale",
  RENT: "rent",
  COMMERCIAL_RENT: "rent",
  PG: "room",
  FLATMATE: "room",
};

/** The choices of the price filter, in the country's own money. */
export function budgetSteps(list: StepList, country: string): number[] {
  const scale = SCALE[getCountry(country).code];
  if (scale === "lakh") return LAKH_STEPS[list];
  return BASE_STEPS[list].map((v) => Math.round(v * scale[SCALE_OF[list]]));
}

/** "Homes under …" / "Rentals under …" on the home page: always one of the filter's own steps. */
export function affordableLimit(intent: "BUY" | "RENT", country: string): number {
  const scale = SCALE[getCountry(country).code];
  if (scale === "lakh") return intent === "RENT" ? 50_000 : 1 * CR;
  return Math.round(intent === "RENT" ? 1_500 * scale.rent : 500_000 * scale.sale);
}
