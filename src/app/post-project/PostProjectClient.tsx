"use client";
import { CountryClosedNotice, closedIn } from "@/components/country/CountryClosedNotice";
import { saveErrorMessage, useListingFunnel } from "@/lib/listingFunnel";
import { needsAccountToPost } from "@/lib/quickSignup";
import { listingPosted, signUpToPost, useWaitingListing } from "@/lib/waitingListing";
import { isStagedUrl } from "@/lib/deferredUpload";
import { projectDetailPath } from "@/app/new-projects/lib/projectUrls";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { AlertTriangle } from "lucide-react";
import { cn } from "@/components/ui/utils";
import { missingRing } from "@/components/propertyListing/showMissing";
import { fieldLabel, helpText, inputBase } from "@/components/propertyListing/theme";
import { StepEndCard, useInView } from "@/components/listingEngine/StepEndCard";
import { HeaderNav } from "@/app/homePage/components/HeaderNav";
import { ALL_INDIA_CITIES, INDIA_STATES, stateForCity } from "./indiaCities";
import { COUNTRY_LIST, getCountry, getCountryProfile } from "@/config/countries";
import { homeType } from "@/app/new-projects/lib/projectWords";
import { getSelectedCountry } from "@/lib/country/countryStore";
import { currencySymbol, formatMoney as formatMoneyFull, formatMoneyShort, formatNumber } from "@/lib/money";
import { SearchableSelect } from "@/components/propertyListing/SearchableSelect";
import { NumberInput } from "@/components/ui/number-input";
import { fetchAwasioSuggestions } from "@/lib/awasioSuggestions";
import type { CreateProjectInput, ProjectConfiguration, ProjectStatus } from "@/types/project.types";
import { useCreateProjectMutation } from "@/features/projects/api";
import { LocalitySearchDropdown } from "./components/LocalitySearchDropdown";
import { ProjectMediaUpload, type UploadedBrochure } from "./components/ProjectMediaUpload";
import { BackButton } from "@/components/common/BackButton";
import { PageBreadcrumbs } from "@/components/common/PageBreadcrumbs";
import { PLOT_TYPES, PLOT_UNITS, defaultPlotUnit, isPlotType, plotAreaToSqft, type PlotUnit, type ProjectKind } from "@/lib/projects/plots";
import { useBrowserDraft } from "@/lib/hooks/useBrowserDraft";
import { getAuthToken } from "@/lib/auth/assistedSession";
import { accountMobile } from "@/lib/auth/storedUser";
import { LISTING_SEO } from "@/constants/listingSeo";
import { prefillCountryCode, type ListingPlacePrefill } from "@/lib/listingPlacePrefill";



const PROJECT_DRAFT_KEY = "awasio.projectDraft.v1";

type Gap = { id: string; msg: string };
const GapsCtx = React.createContext<Map<string, string>>(new Map());

/** One labelled field: red outline and a note under it while it is a shown gap. */
function Field({ id, label, required, hint, className, children }: { id: string; label?: string; required?: boolean; hint?: React.ReactNode; className?: string; children: React.ReactNode }) {
  const msg = React.useContext(GapsCtx).get(id);
  return (
    <div className={cn("min-w-0 rounded-xl", className, msg && missingRing)} data-field-error={msg ? "true" : undefined}>
      {label && (
        <label htmlFor={`project-${id}`} className={cn(fieldLabel, "mb-1.5 block")}>
          {label}
          {required ? <span className="text-rose-600"> *</span> : <span className="font-normal text-slate-400"> (optional)</span>}
        </label>
      )}
      {children}
      {msg ? (
        <p className="mt-1.5 flex items-center gap-1 text-sm font-semibold text-rose-600 dark:text-rose-400" role="alert">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden /> {msg}
        </p>
      ) : hint ? (
        <p className={cn(helpText, "mt-1")}>{hint}</p>
      ) : null}
    </div>
  );
}

/** A numbered card of the one-page form (same look as the stay form). */
function Section({ n, title, hint, children }: { n: number; title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6 dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-4 flex items-start gap-3">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-900 text-sm font-black text-white dark:bg-white dark:text-slate-900">{n}</span>
        <div className="min-w-0">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">{title}</h2>
          {hint && <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">{hint}</p>}
        </div>
      </div>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

const chipCls = (on: boolean) =>
  cn(
    "min-h-9 rounded-full border px-3.5 py-1.5 text-sm font-medium transition",
    on
      ? "border-emerald-600 bg-emerald-600 text-white"
      : "border-slate-200 bg-white text-slate-700 hover:border-emerald-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200",
  );

const POPULAR_CITY_LOCALITIES: Record<string, string[]> = {
  noida: [
    "Sector 43",
    "Sector 62",
    "Sector 150",
    "Sector 137",
    "Sector 18",
    "Sector 75",
    "Noida Extension (Greater Noida West)",
    "Sector 128 (Wish Town)",
    "Sector 93A (Expressway)",
    "Sector 78",
    "Sector 104",
  ],
  gurugram: [
    "Golf Course Extension Road",
    "Sector 63",
    "Sector 63A",
    "DLF Phase 5",
    "Golf Course Road",
    "Sector 57",
    "Sohna Road",
    "Dwarka Expressway (Sector 102-109)",
    "Sector 79 (New Gurugram)",
    "Cyber City",
  ],
  delhi: [
    "Dwarka",
    "Vasant Kunj",
    "Chhatarpur",
    "Greater Kailash",
    "Saket",
    "Rohini",
    "Janakpuri",
    "Nehru Place",
    "Jasola",
  ],
  "new delhi": [
    "Connaught Place",
    "Chhatarpur",
    "Dwarka",
    "Vasant Kunj",
    "Saket",
    "Greater Kailash",
    "Jasola",
  ],
  bengaluru: [
    "Whitefield",
    "HSR Layout",
    "Koramangala",
    "Indiranagar",
    "Bellandur",
    "Sarjapur Road",
    "Electronic City",
    "Panathur (Outer Ring Road)",
    "Kadugodi",
    "Hebbal",
    "Yelahanka",
  ],
  "mumbai mmr": [
    "Titwala East (Kalyan Region)",
    "Ghodbunder Road, Thane West",
    "Kolshet Road, Thane",
    "Bandra West",
    "Andheri West",
    "Powai",
    "Worli",
    "Kalyan West",
    "Dombivli East",
  ],
  thane: [
    "Ghodbunder Road",
    "Kolshet Road",
    "Majiwada",
    "Vartak Nagar",
    "Naupada",
    "Hiranandani Estate",
    "Kasarvadavali",
  ],
  pune: [
    "Hinjewadi",
    "Baner",
    "Wakad",
    "Kharadi",
    "Kothrud",
    "Viman Nagar",
    "Hadapsar",
    "Bavdhan",
  ],
  hyderabad: [
    "Gachibowli",
    "Hitec City",
    "Kondapur",
    "Madhapur",
    "Kokapet",
    "Financial District",
    "Jubilee Hills",
    "Tellapur",
  ],
};

const KIND_OPTIONS: { value: ProjectKind; label: string }[] = [
  { value: "HOMES", label: "Flats / homes" },
  { value: "PLOTS", label: "Plots" },
  { value: "BOTH", label: "Homes and plots" },
];

const READY = "Ready to Move";
const READY_PLOTS = "Ready for Possession";
const STATUS_OPTIONS: { value: ProjectStatus; label: string }[] = [
  { value: "NEW_LAUNCH", label: "New launch" },
  { value: "UNDER_CONSTRUCTION", label: "Under construction" },
  { value: "READY_TO_MOVE", label: "Ready to move" },
];

// Same stages, in words that fit land.
const PLOT_STATUS_LABEL: Partial<Record<ProjectStatus, string>> = { UNDER_CONSTRUCTION: "Under development", READY_TO_MOVE: "Ready for possession" };

/** The next five June / December hand-over dates after `now`, so the shortcuts never go out of date. */
export function possessionPresets(now: Date): string[] {
  const out: string[] = [];
  for (let y = now.getFullYear(); out.length < 5; y += 1) {
    for (const [m, label] of [[5, "June"], [11, "December"]] as const) {
      if (out.length < 5 && (y > now.getFullYear() || m > now.getMonth())) out.push(`${label} ${y}`);
    }
  }
  return out;
}
const noopSubscribe = () => () => {};
// Read in the browser only: the page itself is built ahead of time.
const thisMonth = () => new Date().toISOString().slice(0, 7);

const newConfiguration = (bhkType: string): ProjectConfiguration => ({
  id: `cfg-${Date.now()}`,
  bhkType,
  carpetArea: 0,
  bathrooms: 0,
  priceMin: 0,
  isAvailable: true,
});

const AVAILABLE_AMENITIES = [
  "Grand Clubhouse",
  "Swimming Pool & Kids Pool",
  "Fully Equipped Gymnasium",
  "EV Charging Stations",
  "24/7 Gated Security & CCTV",
  "Jogging & Cycling Track",
  "Children’s Adventure Play Area",
  "Badminton & Tennis Courts",
  "100% Power Backup",
  "Rainwater Harvesting System",
  "Landscaped Podium Gardens",
  "Yoga & Meditation Deck",
  "Indoor Games Room",
  "Co-Working Lounge",
  "High-Speed Elevators",
  "Senior Citizen Sit-out Pavilion",
];

const PLOT_AMENITIES = [
  "Gated Entry",
  "24/7 Gated Security & CCTV",
  "Boundary Wall",
  "Wide Internal Roads",
  "Street Lights",
  "Electricity Connection",
  "Water Supply",
  "Sewage & Drainage",
  "Parks & Green Areas",
  "Children’s Adventure Play Area",
  "Grand Clubhouse",
  "Jogging & Cycling Track",
  "Rainwater Harvesting System",
  "Corner Plots",
  "Park-Facing Plots",
];
const AMENITIES: Record<ProjectKind, string[]> = {
  HOMES: AVAILABLE_AMENITIES,
  PLOTS: PLOT_AMENITIES,
  BOTH: [...new Set([...AVAILABLE_AMENITIES, ...PLOT_AMENITIES])],
};

const BHK_OPTIONS = ["1 RK", "1 BHK", "2 BHK", "2.5 BHK", "3 BHK", "3.5 BHK", "4 BHK", "Penthouse", "Duplex", "Villa"];

/** The new-project listing form, on one page; the page around it adds the search copy and footer. */
export default function PostProjectClient({ prefill }: { prefill?: ListingPlacePrefill } = {}) {
  const router = useRouter();
  const [createProject, { isLoading: isPublishing }] = useCreateProjectMutation();
  // Set by a Publish with gaps; from then on every missing field stays marked until it is fixed.
  const [tried, setTried] = useState(false);
  const [endRef, endInView] = useInView();
  const funnel = useListingFunnel("project");
  const month = React.useSyncExternalStore(noopSubscribe, thisMonth, () => "");
  const presets = useMemo(() => (month ? possessionPresets(new Date(`${month}-15T12:00:00`)) : []), [month]);

  const [name, setName] = useState("");
  const [developerName, setDeveloperName] = useState("");
  const [reraId, setReraId] = useState("");
  // Starts on the portal country; India keeps its states/cities list and RERA, others use their own regions.
  const [countryCode, setCountryCode] = useState<string>(() => (prefill ? prefillCountryCode(prefill) : getSelectedCountry()));
  const country = getCountry(countryCode);
  // What differs by country (city data, fixed lists, postal rules) comes from the registry.
  const place = getCountryProfile(country.code).address;
  const fullCityData = place.cityData === "full";
  const cur = currencySymbol(country.code);
  const [kind, setKind] = useState<ProjectKind>("HOMES");
  // Unit the plot sizes are typed in; until picked, sq.yd in India and sq.ft elsewhere.
  const [pickedUnit, setPickedUnit] = useState<PlotUnit | "">("");
  const [status, setStatus] = useState<ProjectStatus>("UNDER_CONSTRUCTION");
  const [possessionDate, setPossessionDate] = useState("");
  // City / locality pages start the project in that place.
  const [selectedState, setSelectedState] = useState(prefill?.state ?? "");
  const [city, setCity] = useState(prefill?.city ?? "");
  const [locality, setLocality] = useState(prefill?.locality ?? "");
  const [dynamicLocalities, setDynamicLocalities] = useState<string[]>([]);
  const [siteAddress, setSiteAddress] = useState("");
  const [pincode, setPincode] = useState(prefill?.pincode ?? "");
  const [latitude, setLatitude] = useState<number | undefined>(prefill?.lat);
  const [longitude, setLongitude] = useState<number | undefined>(prefill?.lng);
  const [totalLandArea, setTotalLandArea] = useState("");
  const [totalTowers, setTotalTowers] = useState<number | undefined>(undefined);
  const [totalUnits, setTotalUnits] = useState<number | undefined>(undefined);

  // States list from JSON
  const statesList = useMemo(() => {
    if (!fullCityData) return country.regions ?? [];
    return INDIA_STATES.map((s) => s.state).sort();
  }, [fullCityData, country.regions]);

  // Every city, whatever the state: the city is asked first and fills the state.
  const citiesList = fullCityData ? ALL_INDIA_CITIES : country.popularCities;

  const handleCountryChange = (code: string) => {
    if (code === countryCode) return;
    setCountryCode(code);
    setSelectedState("");
    setCity("");
    setLocality("");
    setPincode("");
  };

  // Combined localities list (dynamic suggestions from API + known popular sectors)
  const localityOptions = useMemo(() => {
    const cityKey = city.toLowerCase().trim();
    const staticList = POPULAR_CITY_LOCALITIES[cityKey] || [];
    const combined = Array.from(new Set([...dynamicLocalities, ...staticList]));
    return combined;
  }, [city, dynamicLocalities]);

  // Fetch dynamic localities when city changes
  useEffect(() => {
    if (!city) {
      setDynamicLocalities([]);
      return;
    }

    let isMounted = true;
    const fetchCityLocalities = async () => {
      try {
        const res = await fetchAwasioSuggestions(city, { limit: 15, types: ["LOCALITY"] });
        if (isMounted && res.data) {
          const locs = res.data.map((item) => item.title || item.displayText).filter(Boolean);
          setDynamicLocalities(locs);
        }
      } catch (err) {
        // Silently use static fallbacks
      }
    };

    fetchCityLocalities();
    return () => {
      isMounted = false;
    };
  }, [city]);

  const handleStateChange = (newState: string) => {
    setSelectedState(newState);
    // The city must belong to the new state; the builder picks it (never guessed for them).
    const match = INDIA_STATES.find((s) => s.state === newState);
    if (match && city && !match.cities.includes(city)) {
      setCity("");
      setLocality("");
    }
  };

  const handleCityChange = (newCity: string) => {
    setCity(newCity);
    setLocality("");
    // Fill in the state when only one has this city. Same name in several (Aurangabad): keep the chosen
    // state if it fits, else ask.
    if (fullCityData) setSelectedState(stateForCity(newCity, selectedState));
  };

  const handleLocalityChange = (
    newLocality: string,
    meta?: { pincode?: string; lat?: number; lng?: number }
  ) => {
    setLocality(newLocality);
    setLatitude(meta?.lat);
    setLongitude(meta?.lng);
    if (meta?.pincode && !pincode) {
      setPincode(meta.pincode);
    }
  };

  // Homes and prices
  const [configurations, setConfigurations] = useState<ProjectConfiguration[]>([
    {
      id: "cfg-1",
      bhkType: "2 BHK",
      carpetArea: 0,
      bathrooms: 0,
      priceMin: 0,
      isAvailable: true,
    },
  ]);

  const [selectedAmenities, setSelectedAmenities] = useState<string[]>([]);
  const [images, setImages] = useState<string[]>([]);
  const [brochureUrl, setBrochureUrl] = useState("");
  const [brochureFile, setBrochureFile] = useState<UploadedBrochure | null>(null);

  const [salesPhone, setSalesPhone] = useState("");
  const [salesEmail, setSalesEmail] = useState("");
  const [extraSalesPhones, setExtraSalesPhones] = useState<string[]>([]);

  // Logged-out builders can fill the whole form: it's kept in the browser through login / signup
  // (also if an upload bounces them there) and restored when they come back. Same as /propertyListing.
  const draft = { name, kind, pickedUnit, developerName, reraId, countryCode, status, possessionDate, selectedState, city, locality, siteAddress, pincode, latitude, longitude, totalLandArea, totalTowers, totalUnits, configurations, selectedAmenities, images, brochureUrl, brochureFile, salesPhone, extraSalesPhones, salesEmail };
  const draftSetters: { [K in keyof typeof draft]: (v: (typeof draft)[K]) => void } = {
      name: setName,
      kind: (v) => setKind(v || "HOMES"),
      pickedUnit: (v) => setPickedUnit(v || ""),
      developerName: setDeveloperName,
      reraId: setReraId,
      countryCode: setCountryCode,
      status: setStatus,
      possessionDate: setPossessionDate,
      // On a city / locality page a draft without an address keeps the page's place.
      selectedState: (v) => setSelectedState(prefill && !v ? prefill.state : v),
      city: (v) => {
        const c = prefill && !v ? prefill.city : v;
        setCity(c);
        // Older drafts could hold a wrong state (Noida under Chandigarh): put it right.
        setSelectedState((st) => (INDIA_STATES.some((x) => x.state === st) ? stateForCity(c, st) : st));
      },
      locality: (v) => setLocality(prefill && !v ? prefill.locality ?? "" : v),
      siteAddress: setSiteAddress,
      pincode: (v) => setPincode(prefill && !v ? prefill.pincode ?? "" : v),
      latitude: (v) => setLatitude(prefill && v == null ? prefill.lat : v),
      longitude: (v) => setLongitude(prefill && v == null ? prefill.lng : v),
      totalLandArea: setTotalLandArea,
      totalTowers: setTotalTowers,
      totalUnits: setTotalUnits,
      configurations: setConfigurations,
      selectedAmenities: setSelectedAmenities,
      images: setImages,
      brochureUrl: setBrochureUrl,
      brochureFile: setBrochureFile,
      salesPhone: setSalesPhone,
      salesEmail: setSalesEmail,
      extraSalesPhones: setExtraSalesPhones,
  };
  const { save: saveDraft, clear: clearDraft } = useBrowserDraft(PROJECT_DRAFT_KEY, draft, draftSetters);

  // Only what fits the chosen kind counts; the rest is kept, so switching back loses nothing.
  const rows = configurations.filter((c) => kind === "BOTH" || isPlotType(c.bhkType) === (kind === "PLOTS"));
  const plotUnit: PlotUnit = pickedUnit || defaultPlotUnit(country.code);
  const unitLabel = PLOT_UNITS.find((u) => u.value === plotUnit)!.label;
  const statusOptions = kind === "PLOTS" ? STATUS_OPTIONS.map((o) => ({ ...o, label: PLOT_STATUS_LABEL[o.value] ?? o.label })) : STATUS_OPTIONS;
  // "2 Bed" outside India; the saved value stays "2 BHK", which search uses.
  const typeOptions = (kind === "PLOTS" ? PLOT_TYPES : kind === "HOMES" ? BHK_OPTIONS : [...BHK_OPTIONS, ...PLOT_TYPES]).map((t) => ({ value: t, label: homeType(t, country.code) }));

  function changeKind(next: ProjectKind) {
    setKind(next);
    // At least one row to fill for each thing being sold.
    const hasPlot = configurations.some((c) => isPlotType(c.bhkType));
    const hasHome = configurations.some((c) => !isPlotType(c.bhkType));
    if (next !== "HOMES" && !hasPlot) setConfigurations([...configurations, newConfiguration(PLOT_TYPES[0])]);
    else if (next !== "PLOTS" && !hasHome) setConfigurations([...configurations, newConfiguration("2 BHK")]);
  }

  function addPlot() {
    // Usually another size of the same kind of plot.
    const last = configurations.filter((c) => isPlotType(c.bhkType)).pop();
    setConfigurations([...configurations, newConfiguration(last?.bhkType ?? PLOT_TYPES[0])]);
  }

  function addConfiguration() {
    // The next usual size not listed yet, with nothing filled in.
    const used = new Set(configurations.map((c) => c.bhkType));
    const next = ["2 BHK", "3 BHK", "4 BHK", "1 BHK"].find((b) => !used.has(b)) ?? "2 BHK";
    setConfigurations([...configurations, newConfiguration(next)]);
  }

  function removeConfiguration(id: string | number) {
    if (rows.length <= 1) return;
    setConfigurations(configurations.filter((c) => c.id !== id));
  }

  function updateConfig(id: string | number, field: keyof ProjectConfiguration, val: unknown) {
    setConfigurations(
      configurations.map((c) => {
        if (c.id === id) {
          return { ...c, [field]: val };
        }
        return c;
      })
    );
  }

  function toggleAmenity(amenity: string) {
    if (selectedAmenities.includes(amenity)) {
      setSelectedAmenities(selectedAmenities.filter((a) => a !== amenity));
    } else {
      setSelectedAmenities([...selectedAmenities, amenity]);
    }
  }

  function formatMoney(num?: number | string) {
    return formatMoneyShort(Number(num) || 0, country.code);
  }

  /** Everything still missing, all at once, so nobody finds out one field per tap. */
  function findGaps(): Gap[] {
    const g: Gap[] = [];
    if (name.trim().length < 2) g.push({ id: "name", msg: "Enter the project name" });
    if (developerName.trim().length < 2) g.push({ id: "developer", msg: "Enter the developer / builder name" });
    // Optional, but the page shows it as the RERA number: "NA" or "applied" must not end up there.
    if (reraId.trim() && !/\d/.test(reraId)) g.push({ id: "rera", msg: "Enter the full registration number, or leave this empty" });
    if (status !== "READY_TO_MOVE" && !possessionDate.trim()) g.push({ id: "possession", msg: "Pick or type the possession date" });
    if (!city.trim()) g.push({ id: "city", msg: "Select a city" });
    if (fullCityData && city.trim() && !selectedState) g.push({ id: "state", msg: `Select the ${country.regionLabel.toLowerCase()} for ${city}` });
    if (locality.trim().length < 2) g.push({ id: "locality", msg: "Enter the locality or sector" });
    if (place.postalRequired && !pincode.trim()) g.push({ id: "pincode", msg: `Enter the project ${place.postalLabel.toLowerCase()}` });
    const incomplete = rows.filter((c) => !(c.carpetArea > 0 && c.priceMin > 0 && (isPlotType(c.bhkType) || (c.bathrooms ?? 0) > 0)));
    if (incomplete.length)
      g.push({
        id: "configs",
        msg: incomplete.every((c) => isPlotType(c.bhkType)) ? "Enter the size and price of every plot type" : `Enter ${country.hasRera ? "carpet" : "indoor"} area, bathrooms and price for every home type`,
      });
    // "Homes and plots" needs one of each, or buyers would see it as only one of them.
    else if (kind === "BOTH" && rows.every((c) => isPlotType(c.bhkType))) g.push({ id: "configs", msg: "Add a home type, or choose Plots at the top" });
    else if (kind === "BOTH" && !rows.some((c) => isPlotType(c.bhkType))) g.push({ id: "configs", msg: "Add a plot size, or choose Flats / homes at the top" });
    if (images.length === 0) g.push({ id: "photos", msg: kind === "PLOTS" ? "Add at least 1 site photo or layout plan" : "Add at least 1 project photo or render" });
    else if (images.some((url) => !url.startsWith("http") && !isStagedUrl(url))) g.push({ id: "photos", msg: "Wait for the photos to finish loading" });
    else if (brochureFile && !brochureFile.uploadedToR2) g.push({ id: "photos", msg: "Wait for the brochure to finish loading, or add it again" });
    // Empty = the account's own number (logged out: the one given in the signup popup).
    if (salesPhone.trim() ? salesPhone.replace(/\D/g, "").length < 8 : getAuthToken() && !accountMobile())
      g.push({ id: "phone", msg: "Enter the sales phone number" });
    if (salesEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(salesEmail.trim())) g.push({ id: "email", msg: "Check the email address" });
    if (extraSalesPhones.some((p) => p.trim() && p.replace(/\D/g, "").length < 8)) g.push({ id: "extra", msg: "Each extra sales number needs at least 8 digits" });
    return g;
  }

  // The picked country has no new projects (country registry `features`): a notice, and no Publish button.
  const closed = closedIn("projects", countryCode);

  async function handleSubmit() {
    if (closed) return;
    const missing = findGaps();
    if (missing.length) {
      setTried(true);
      toast.error(missing.length === 1 ? missing[0].msg : `${missing.length} things to fix: ${missing[0].msg}…`);
      setTimeout(() => document.querySelector('[data-field-error="true"]')?.scrollIntoView({ behavior: "smooth", block: "center" }), 80);
      return;
    }
    if (needsAccountToPost()) {
      saveDraft();
      // Sign up in the popup here, then publish (login page only if the popup can't open).
      const ok = await signUpToPost("project", draft, {
        what: "your project",
        fallbackHref: `/login?redirect=${encodeURIComponent("/post-project")}`,
        prefill: { mobile: salesPhone.trim() || undefined, email: salesEmail.trim() || undefined, country: country.code },
      });
      if (ok) void handleSubmit();
      return;
    }

    // The project's price range comes from its homes and plots.
    const prices = rows.map((c) => Number(c.priceMin) || 0);

    const newProject: CreateProjectInput = {
      name,
      developerName,
      reraId: reraId.trim() || undefined,
      countryCode: country.code,
      stateName: selectedState || undefined,
      status,
      possessionDate: status !== "READY_TO_MOVE" ? possessionDate.trim() : kind === "PLOTS" ? READY_PLOTS : READY,
      priceMin: Math.min(...prices),
      priceMax: Math.max(...prices),
      city,
      locality,
      siteAddress: siteAddress || `${locality}, ${city}`,
      pincode,
      latitude,
      longitude,
      totalLandArea: totalLandArea || undefined,
      totalTowers: totalTowers && kind !== "PLOTS" ? Number(totalTowers) : undefined,
      totalUnits: totalUnits ? Number(totalUnits) : undefined,
      // Only what the form shows: older drafts can hold sizes and prices the builder never typed.
      configurations: rows.map(({ id, bhkType, carpetArea, bathrooms, priceMin }) =>
        isPlotType(bhkType)
          ? { id, bhkType, carpetArea: plotAreaToSqft(carpetArea, plotUnit), priceMin, isAvailable: true }
          : { id, bhkType, carpetArea, bathrooms, priceMin, isAvailable: true },
      ),
      amenities: selectedAmenities.filter((a) => AMENITIES[kind].includes(a)),
      highlights: [],
      images,
      brochureUrl: brochureFile?.url || brochureUrl,
      salesPhone: salesPhone.trim() || accountMobile(),
      salesPhones: extraSalesPhones.map((p) => p.trim()).filter(Boolean),
      salesEmail: salesEmail.trim(),
    };

    try {
      const created = await createProject(newProject).unwrap();
      clearDraft();
      listingPosted();
      funnel.published(created.id);
      toast.success("Project submitted successfully.");
      router.push(created.slug ? projectDetailPath(created) : `/new-projects/${created.id}`);
    } catch (err) {
      // The shared API layer displays the backend validation/authentication error.
      funnel.publishError(saveErrorMessage(err, "Could not submit the project."));
    }
  }

  // Signed up but left before entering the email code: the form comes back and is posted.
  const [mediaKey, setMediaKey] = useState(0);
  useWaitingListing("project", {
    enabled: true,
    values: draft,
    restore: (v) => {
      for (const k of Object.keys(draftSetters) as (keyof typeof draft)[]) {
        if (v[k] !== undefined) (draftSetters[k] as (x: unknown) => void)(v[k]);
      }
      setMediaKey((n) => n + 1); // the photo box reads its photos when it opens
    },
    post: () => void handleSubmit(),
  });

  const gapMap = new Map(tried ? findGaps().map((g) => [g.id, g.msg] as [string, string]) : []);

  return (
    <GapsCtx.Provider value={gapMap}>
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <HeaderNav />

      <main data-listing-form className="flex-1 px-3 py-4 sm:px-6 sm:py-8">
        <div className="mx-auto max-w-3xl space-y-4">
          <div>
            <div className="mb-3 flex flex-wrap items-center gap-3">
              <BackButton fallbackHref="/new-projects" label="Back" variant="ghost" />
              <PageBreadcrumbs
                items={[{ label: "New Projects", href: "/new-projects" }, { label: "Post Developer Project" }]}
                renderJsonLd={true}
              />
            </div>
            <div className="rounded-3xl bg-gradient-to-br from-rose-600 to-amber-500 p-5 text-white sm:p-6">
              <h1 className="text-2xl font-black sm:text-3xl">{LISTING_SEO.project.h1}</h1>
              <p className="mt-1 text-sm text-white/90">{LISTING_SEO.project.intro}</p>
              <p className="mt-3 text-sm font-semibold">Keep ready: prices and at least 1 project photo{country.hasRera ? ", plus the RERA number if you have it" : ""}.</p>
            </div>
          </div>

          <Section n={1} title="About the project">
            <Field id="kind" label="What are you selling?" required>
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="What are you selling?">
                {KIND_OPTIONS.map((o) => (
                  <button key={o.value} type="button" role="radio" aria-checked={kind === o.value} onClick={() => changeKind(o.value)} className={chipCls(kind === o.value)}>
                    {o.label}
                  </button>
                ))}
              </div>
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="name" label="Project name" required>
                <input id="project-name" type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Godrej Woods" className={inputBase} />
              </Field>
              <Field id="developer" label="Developer / builder" required>
                <input id="project-developer" type="text" value={developerName} onChange={(e) => setDeveloperName(e.target.value)} placeholder="e.g. Godrej Properties" className={inputBase} />
              </Field>
            </div>
            <Field id="rera" label={country.hasRera ? "RERA registration number" : "Registration / permit number"} hint={country.hasRera ? "Buyers trust projects with a RERA number. Leave it empty if the project has none." : undefined}>
              <input
                id="project-rera"
                type="text"
                value={reraId}
                onChange={(e) => setReraId(e.target.value)}
                placeholder={country.hasRera ? "e.g. UPRERAPRJ704730" : "e.g. regulator permit number"}
                className={inputBase}
              />
            </Field>
            <Field id="status" label={kind === "PLOTS" ? "Project status" : "Construction status"} required>
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Project status">
                {statusOptions.map((o) => (
                  <button key={o.value} type="button" role="radio" aria-checked={status === o.value} onClick={() => setStatus(o.value)} className={chipCls(status === o.value)}>
                    {o.label}
                  </button>
                ))}
              </div>
            </Field>
            {status !== "READY_TO_MOVE" && (
              <Field id="possession" label="Possession" required>
                <input id="project-possession" type="text" value={possessionDate} onChange={(e) => setPossessionDate(e.target.value)} placeholder="e.g. March 2028" className={inputBase} />
                <div className="mt-2 flex flex-wrap gap-2">
                  {presets.map((p) => (
                    <button key={p} type="button" aria-pressed={possessionDate === p} onClick={() => setPossessionDate(p)} className={chipCls(possessionDate === p)}>
                      {p}
                    </button>
                  ))}
                </div>
              </Field>
            )}
          </Section>

          <Section n={2} title="Where is it?" hint="Buyers search by city and area.">
            <CountryClosedNotice feature="projects" countryCode={countryCode} className="mb-4" />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="country" label="Country" required>
                <SearchableSelect
                  value={countryCode}
                  onChange={handleCountryChange}
                  options={COUNTRY_LIST.map((c) => ({ value: c.code, label: `${c.flag} ${c.name}`, badge: c.currency }))}
                  placeholder="Select country"
                  searchPlaceholder="Search country"
                  clearable={false}
                  triggerClassName="h-11"
                />
              </Field>
              <Field id="city" label="City" required>
                <SearchableSelect
                  value={city}
                  onChange={(v) => v !== "__CUSTOM__" && handleCityChange(v)}
                  options={citiesList}
                  allowCustom={!place.closedLists}
                  customLabel="+ Use typed city"
                  onCustomSelect={handleCityChange}
                  placeholder="Select city"
                  searchPlaceholder="Search city"
                  triggerClassName="h-11"
                />
              </Field>
              <Field id="state" label={country.regionLabel} required={fullCityData}>
                <SearchableSelect
                  value={selectedState}
                  onChange={(v) => v !== "__CUSTOM__" && handleStateChange(v)}
                  options={statesList}
                  allowCustom={!place.closedLists}
                  customLabel={`+ Use typed ${country.regionLabel.toLowerCase()}`}
                  onCustomSelect={handleStateChange}
                  placeholder={fullCityData ? "Filled in from the city" : `Select ${country.regionLabel.toLowerCase()}`}
                  searchPlaceholder={`Search ${country.regionLabel.toLowerCase()}`}
                  triggerClassName="h-11"
                />
              </Field>
              <Field id="locality" label="Locality / sector" required>
                <LocalitySearchDropdown value={locality} onChange={handleLocalityChange} city={city} popularLocalities={localityOptions} placeholder="e.g. Sector 43, Whitefield" />
              </Field>
              <Field id="pincode" label={country.postalLabel} required={place.postalRequired}>
                <input
                  id="project-pincode"
                  type="text"
                  inputMode={place.postalNumeric ? "numeric" : undefined}
                  maxLength={place.postalMaxLength}
                  value={pincode}
                  onChange={(e) => setPincode(place.postalNumeric ? e.target.value.replace(/\D/g, "") : e.target.value.toUpperCase())}
                  placeholder={place.postalExample ? `e.g. ${place.postalExample}` : ""}
                  className={inputBase}
                />
              </Field>
              <Field id="address" label="Site address">
                <input id="project-address" type="text" value={siteAddress} onChange={(e) => setSiteAddress(e.target.value)} placeholder="e.g. Plot GH-01, near the metro" className={inputBase} />
              </Field>
            </div>
          </Section>

          <Section n={3} title={kind === "PLOTS" ? "Plots and prices" : kind === "BOTH" ? "Homes, plots and prices" : "Homes and prices"} hint={`Add each ${kind === "PLOTS" ? "plot size" : kind === "BOTH" ? "home type and plot size" : "type of home"} you are selling. The project's price range is worked out from these.`}>
            {kind !== "HOMES" && (
              <Field id="unit" label="Plot sizes are in" required>
                <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Plot size unit">
                  {PLOT_UNITS.map((u) => (
                    <button key={u.value} type="button" role="radio" aria-checked={plotUnit === u.value} onClick={() => setPickedUnit(u.value)} className={chipCls(plotUnit === u.value)}>
                      {u.label}
                    </button>
                  ))}
                </div>
              </Field>
            )}
            <Field id="configs" className="space-y-3">
              {rows.map((cfg) => {
                const plot = isPlotType(cfg.bhkType);
                return (
                <div key={cfg.id} className="rounded-2xl border border-slate-200 p-3 sm:p-4 dark:border-slate-700">
                  <div className={cn("grid grid-cols-2 gap-3", plot ? "sm:grid-cols-3" : "sm:grid-cols-4")}>
                    <div className={cn("min-w-0", plot && "max-sm:col-span-2")}>
                      <p className={cn(fieldLabel, "mb-1.5")}>{kind === "BOTH" ? "Type" : plot ? "Plot type" : "Home type"}</p>
                      <SearchableSelect value={cfg.bhkType} onChange={(v) => v && updateConfig(cfg.id, "bhkType", v)} options={typeOptions} clearable={false} triggerClassName="h-11" />
                    </div>
                    <label className="min-w-0">
                      <span className={cn(fieldLabel, "mb-1.5 block")}>{plot ? `Plot size (${unitLabel})` : country.hasRera ? "Carpet (sq.ft)" : "Indoor (sq.ft)"}</span>
                      <NumberInput value={cfg.carpetArea || null} onValueChange={(n) => updateConfig(cfg.id, "carpetArea", n ?? 0)} min={0} integer={!plot} placeholder={!plot ? "e.g. 950" : plotUnit === "sqft" ? "e.g. 1800" : "e.g. 200"} className={inputBase} />
                      {plot && plotUnit !== "sqft" && cfg.carpetArea > 0 && <span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">{formatNumber(plotAreaToSqft(cfg.carpetArea, plotUnit), country.code)} sq.ft</span>}
                    </label>
                    {!plot && <label className="min-w-0">
                      <span className={cn(fieldLabel, "mb-1.5 block")}>Bathrooms</span>
                      <NumberInput value={cfg.bathrooms || null} onValueChange={(n) => updateConfig(cfg.id, "bathrooms", n ?? 0)} min={0} max={20} placeholder="e.g. 2" className={inputBase} />
                    </label>}
                    <label className="min-w-0">
                      <span className={cn(fieldLabel, "mb-1.5 block")}>{plot ? "Plot price from" : "Price from"} ({cur})</span>
                      <NumberInput value={cfg.priceMin || null} onValueChange={(n) => updateConfig(cfg.id, "priceMin", n ?? 0)} min={0} placeholder="e.g. 6500000" className={inputBase} />
                      {cfg.priceMin > 0 && <span className="mt-1 block text-xs font-semibold text-emerald-700 dark:text-emerald-400">{formatMoney(cfg.priceMin)}{plot && cfg.carpetArea > 0 ? ` · ${formatMoneyFull(cfg.priceMin / cfg.carpetArea, country.code)} / ${unitLabel}` : ""}</span>}
                    </label>
                  </div>
                  {rows.length > 1 && (
                    <button type="button" onClick={() => removeConfiguration(cfg.id)} className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-rose-600 dark:text-slate-400">
                      <Trash2 className="h-4 w-4" aria-hidden /> Remove {homeType(cfg.bhkType, country.code)}
                    </button>
                  )}
                </div>
                );
              })}
              <div className="flex flex-wrap gap-2">
              {kind !== "HOMES" && (
                <button
                  type="button"
                  onClick={addPlot}
                  className="inline-flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  <Plus className="h-4 w-4" aria-hidden /> Add another plot size
                </button>
              )}
              {kind !== "PLOTS" && <button
                type="button"
                onClick={addConfiguration}
                className="inline-flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <Plus className="h-4 w-4" aria-hidden /> Add another home type
              </button>}
              </div>
            </Field>
          </Section>

          <Section n={4} title="Photos and brochure" hint={`At least 1 ${kind === "PLOTS" ? "site photo or layout plan" : "photo or render"} is needed. The first one is the cover.`}>
            <Field id="photos">
              <ProjectMediaUpload
                key={mediaKey}
                images={images}
                onImagesChange={setImages}
                brochureUrl={brochureUrl}
                onBrochureChange={(b) => {
                  setBrochureFile(b);
                  setBrochureUrl(b?.url || "");
                }}
              />
            </Field>
          </Section>

          <Section n={5} title="Sales contact" hint="Optional. Leave it empty to get enquiries on your own number.">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="phone" label="Sales phone / WhatsApp">
                <input id="project-phone" type="tel" value={salesPhone} onChange={(e) => setSalesPhone(e.target.value)} placeholder={`${country.phoneCode} ${"X".repeat(country.phoneDigits)}`} className={inputBase} />
              </Field>
              <Field id="email" label="Sales email">
                <input id="project-email" type="email" value={salesEmail} onChange={(e) => setSalesEmail(e.target.value)} placeholder="sales@developer.com" className={inputBase} />
              </Field>
            </div>
            {/* Site office, NRI desk, channel partner ...: up to 5 */}
            <Field id="extra" className="space-y-2">
              {extraSalesPhones.map((p, i) => (
                <div key={i} className="flex items-center gap-2">
                  <input
                    type="tel"
                    value={p}
                    onChange={(e) => setExtraSalesPhones((list) => list.map((v, j) => (j === i ? e.target.value : v)))}
                    placeholder={`${country.phoneCode} ${"X".repeat(country.phoneDigits)}`}
                    aria-label={`Extra sales number ${i + 1}`}
                    className={inputBase}
                  />
                  <button
                    type="button"
                    onClick={() => setExtraSalesPhones((list) => list.filter((_, j) => j !== i))}
                    aria-label={`Remove extra sales number ${i + 1}`}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden />
                  </button>
                </div>
              ))}
              {extraSalesPhones.length < 5 && (
                <button type="button" onClick={() => setExtraSalesPhones((list) => [...list, ""])} className="text-sm font-bold text-rose-600 hover:text-rose-700 dark:text-rose-400">
                  + Add another sales number
                </button>
              )}
            </Field>
          </Section>

          <Section n={6} title="More details" hint="Optional. Complete projects get more enquiries.">
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              <Field id="land" label="Land area" className="max-sm:col-span-2">
                <input id="project-land" type="text" value={totalLandArea} onChange={(e) => setTotalLandArea(e.target.value)} placeholder="e.g. 11.5 acres" className={inputBase} />
              </Field>
              {kind !== "PLOTS" && <Field id="towers" label="Towers">
                <NumberInput id="project-towers" value={totalTowers} onValueChange={(n) => setTotalTowers(n ?? undefined)} min={0} placeholder="e.g. 6" className={inputBase} />
              </Field>}
              <Field id="units" label={kind === "PLOTS" ? "Number of plots" : kind === "BOTH" ? "Homes and plots" : "Homes"}>
                <NumberInput id="project-units" value={totalUnits} onValueChange={(n) => setTotalUnits(n ?? undefined)} min={0} placeholder="e.g. 480" className={inputBase} />
              </Field>
            </div>
            <Field id="amenities" label="Amenities">
              <div className="flex flex-wrap gap-2">
                {AMENITIES[kind].map((a) => {
                  const on = selectedAmenities.includes(a);
                  return (
                    <button key={a} type="button" aria-pressed={on} onClick={() => toggleAmenity(a)} className={chipCls(on)}>
                      {a}
                    </button>
                  );
                })}
              </div>
            </Field>
          </Section>

          {!closed && (
            <StepEndCard
              innerRef={endRef}
              step={1}
              total={1}
              isLast
              title="All set? Publish your project"
              hint="Anything missing is marked in red."
              primary={{ label: isPublishing ? "Publishing…" : "Publish project", onClick: () => void handleSubmit(), busy: isPublishing }}
            />
          )}
        </div>
      </main>

      {/* Phones: the button stays at the bottom until the card above is on screen. */}
      {!closed && (
        <>
          <div aria-hidden className="h-20 sm:hidden" />
          <div
            aria-hidden={endInView}
            className={cn(
              "fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 backdrop-blur transition-transform duration-200 sm:hidden dark:border-slate-800 dark:bg-slate-950/95",
              endInView && "pointer-events-none translate-y-full",
            )}
          >
            <button
              type="button"
              onClick={() => void handleSubmit()}
              disabled={isPublishing}
              tabIndex={endInView ? -1 : undefined}
              className="h-11 w-full rounded-xl bg-rose-600 text-sm font-bold text-white shadow-xs hover:bg-rose-700 disabled:opacity-60"
            >
              {isPublishing ? "Publishing…" : "Publish project"}
            </button>
          </div>
        </>
      )}
    </div>
    </GapsCtx.Provider>
  );
}
