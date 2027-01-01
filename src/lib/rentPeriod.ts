/** Rent is saved per month, or for the year (UAE) with priceType ANNUALLY. */
export const YEARLY_RENT = "ANNUALLY";

type Rent = { listingType?: string | null; priceType?: string | null };

export const isYearlyRent = (item?: Rent | null) =>
  item?.listingType?.toUpperCase() === "RENT" && item.priceType === YEARLY_RENT;

/** "AED 60,000" -> "AED 60,000/year" for a yearly rent; any other price stays as it is. */
export const withYearlyRent = (price: string, item?: Rent | null) => (price && isYearlyRent(item) ? `${price}/year` : price);
