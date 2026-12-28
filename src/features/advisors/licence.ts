import { getCountry } from "@/config/countries";

/**
 * How an advisor's own answer to "are you registered?" reads in their country. RERA is Indian: elsewhere the
 * same saved answer means a licence from the local authority. Advisors with no country are Indian.
 */
export const advisorLicence = (countryCode?: string | null) =>
  getCountry(countryCode || "IN").hasRera
    ? { rera: true, tag: "RERA registered", number: "RERA", adjective: "a RERA registered", keyword: "RERA agent" }
    : { rera: false, tag: "Licensed agent", number: "Licence no.", adjective: "a licensed", keyword: "licensed agent" };
