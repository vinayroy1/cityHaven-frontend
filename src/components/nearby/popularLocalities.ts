/**
 * Example localities per country for the home page "Know the neighbourhood" card (first 4) and the
 * /nearby page (all). Written as guide paths, not names: a name search can land in another country
 * ("Lakeside, Pokhara" found Daly City, USA). Every country needs an entry (see the test); a path the
 * backend doesn't know is skipped.
 */
import { fetchNearbyData } from "./NearbyPlaces";
import { flattenGroups } from "./LocalityGuide";
import type { ExplorerItem } from "./nearbyCategories";

export const POPULAR_LOCALITIES: Record<string, string[]> = {
  IN: ["bengaluru/koramangala", "mumbai/andheri-west", "hyderabad/gachibowli", "pune/hinjewadi", "new-delhi/saket", "mumbai/powai", "bengaluru/indiranagar", "noida/sector-62"],
  AE: ["ae/dubai/dubai-marina", "ae/dubai/downtown-dubai", "ae/dubai/business-bay", "ae/abu-dhabi/al-reem-island", "ae/dubai/deira", "ae/dubai/al-barsha", "ae/sharjah/al-majaz", "ae/abu-dhabi/al-khalidiyah"],
  SA: ["sa/riyadh/al-malazz", "sa/riyadh/al-wurud", "sa/jeddah/al-hamra", "sa/jeddah/al-rawdah", "sa/jeddah/al-balad", "sa/jeddah/al-salamah"],
  QA: ["qa/doha/west-bay", "qa/doha/al-sadd", "qa/doha/mushaireb", "qa/lusail/porto-arabia", "qa/doha/najma", "qa/doha/old-airport"],
  KW: ["kw/kuwait-city/salmiya", "kw/kuwait-city/hawally", "kw/kuwait-city/sharq", "kw/kuwait-city/mirqab", "kw/kuwait-city/rumaithiya", "kw/kuwait-city/dasman"],
  OM: ["om/bawshar/al-khuwair", "om/bawshar/madinat-as-sultan-qaboos", "om/bawshar/al-ghubrah-north", "om/seeb/al-mouj", "om/bawshar/al-azaiba-north", "om/seeb/al-khoudh"],
  BH: ["bh/manama/al-juffair", "bh/manama/al-hoora", "bh/manama/al-qudaibiya", "bh/manama/al-salmaniya"],
  NP: ["np/kathmandu/thamel", "np/lalitpur/jhamsikhel", "np/kathmandu/baneshwar", "np/lalitpur/pulchowk", "np/kathmandu/baluwatar", "np/lalitpur/jawalakhel", "np/lalitpur/patan-durbar-square"],
  BD: ["bd/dhaka/gulshan-2", "bd/dhaka/dhanmondi", "bd/dhaka/banani", "bd/tongi/uttara", "bd/chattogram/agrabad"],
  LK: ["lk/colombo/kollupitiya", "lk/nugegoda/bambalapitiya", "lk/dehiwala/wellawatte", "lk/pilimatalawa/peradeniya", "lk/colombo/cinnamon-gardens", "lk/colombo/fort"],
  GB: ["uk/london/westminster", "uk/manchester/northern-quarter", "uk/birmingham/edgbaston", "uk/london/king-s-cross", "uk/london/mayfair", "uk/manchester/didsbury", "uk/birmingham/digbeth", "uk/london/covent-garden"],
  US: ["us/new-york-city/soho", "us/chicago/lincoln-park", "us/san-francisco/mission-bay", "us/los-angeles/hollywood", "us/brooklyn/park-slope", "us/houston/midtown", "us/manhattan/midtown", "us/chicago/hyde-park"],
  CA: ["ca/toronto/yorkville", "ca/vancouver/yaletown", "ca/montreal/griffintown", "ca/calgary/beltline", "ca/toronto/liberty-village", "ca/vancouver/kitsilano", "ca/toronto/the-annex", "ca/vancouver/gastown"],
  AU: ["au/sydney/surry-hills", "au/melbourne/south-yarra", "au/brisbane/fortitude-valley", "au/perth/subiaco", "au/sydney/parramatta", "au/melbourne/fitzroy", "au/sydney/newtown", "au/melbourne/st-kilda"],
  NZ: ["nz/auckland/ponsonby", "nz/wellington/te-aro", "nz/auckland/britomart", "nz/wellington/thorndon", "nz/auckland/grey-lynn", "nz/wellington/kelburn"],
  IE: ["ie/dublin/ballsbridge", "ie/dublin/rathmines", "ie/dublin/smithfield", "ie/cork/douglas", "ie/dublin/ranelagh", "ie/dublin/drumcondra"],
  MY: ["my/kuala-lumpur/bukit-bintang", "my/kuala-lumpur/mont-kiara", "my/kuala-lumpur/bangsar", "my/petaling-jaya/mutiara-damansara", "my/kuala-lumpur/brickfields", "my/petaling-jaya/section-14"],
  SG: ["sg/singapore/orchard", "sg/singapore/tampines", "sg/singapore/novena", "sg/singapore/toa-payoh", "sg/singapore/bugis", "sg/singapore/bedok"],
  CH: ["ch/zurich/oerlikon", "ch/zurich/seefeld", "ch/geneva/eaux-vives", "ch/basel/gundeldingen", "ch/zurich/wiedikon", "ch/geneva/plainpalais"],
};

export type PopularLocality = { name: string; city: string; slug: string; items: ExplorerItem[] };

/** A country's example localities with their landmarks; empty for a country without any (never India's). */
export async function loadPopularLocalities(countryCode: string, limit?: number): Promise<PopularLocality[]> {
  const res = await Promise.all(
    (POPULAR_LOCALITIES[countryCode] ?? []).slice(0, limit).map(async (path) => {
      const cut = path.lastIndexOf("/");
      const d = await fetchNearbyData({ cityKey: path.slice(0, cut), localityKey: path.slice(cut + 1) });
      if (!d?.locality?.name || !d.groups) return null;
      return { name: d.locality.name, city: d.locality.cityName ?? "", slug: d.locality.path ?? path, items: flattenGroups(d.groups) };
    }),
  );
  return res.filter((x): x is PopularLocality => x !== null);
}
