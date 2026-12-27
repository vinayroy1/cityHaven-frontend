"use client";
import { saveErrorMessage, useListingFunnel } from "@/lib/listingFunnel";
import { requestListingSignup } from "@/lib/quickSignup";
import { isStagedUrl } from "@/lib/deferredUpload";
import { projectDetailPath } from "@/app/new-projects/lib/projectUrls";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  Compass,
  FileCheck2,
  HelpCircle,
  Image as ImageIcon,
  IndianRupee,
  Layers,
  MapPin,
  PhoneCall,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { AlertTriangle } from "lucide-react";
import { cn } from "@/components/ui/utils";
import { missingRing } from "@/components/propertyListing/showMissing";
import { HeaderNav } from "@/app/homePage/components/HeaderNav";
import indiaCitiesData from "@/data/india-cities-by-state.json";
import { COUNTRY_LIST, getCountry, getCountryProfile } from "@/config/countries";
import { getSelectedCountry } from "@/lib/country/countryStore";
import { currencySymbol, formatMoneyShort } from "@/lib/money";
import { SearchableSelect } from "@/components/propertyListing/SearchableSelect";
import { NumberInput } from "@/components/ui/number-input";
import { fetchAwasioSuggestions } from "@/lib/awasioSuggestions";
import type { CreateProjectInput, ProjectConfiguration, ProjectStatus } from "@/types/project.types";
import { useCreateProjectMutation } from "@/features/projects/api";
import { LocalitySearchDropdown } from "./components/LocalitySearchDropdown";
import { ProjectMediaUpload, type UploadedBrochure } from "./components/ProjectMediaUpload";
import { CDN_ASSETS } from "@/config/cdn";
import { BackButton } from "@/components/common/BackButton";
import { PageBreadcrumbs } from "@/components/common/PageBreadcrumbs";
import { registerBackHandler } from "@/lib/navigation/backNavigation";
import { useBrowserDraft } from "@/lib/hooks/useBrowserDraft";
import { getAuthToken } from "@/lib/auth/assistedSession";
import { LISTING_SEO } from "@/constants/listingSeo";
import { prefillCountryCode, type ListingPlacePrefill } from "@/lib/listingPlacePrefill";



const PROJECT_DRAFT_KEY = "awasio.projectDraft.v1";

type Gap = { id: string; msg: string };
const GapsCtx = React.createContext<Map<string, string>>(new Map());

/** A field box: red outline and a note under it while it is a shown gap. */
function Box({ id, className, children }: { id: string; className?: string; children: React.ReactNode }) {
  const msg = React.useContext(GapsCtx).get(id);
  return (
    <div className={cn(className, "rounded-xl", msg && missingRing)} data-field-error={msg ? "true" : undefined}>
      {children}
      {msg && (
        <p className="mt-1.5 flex items-center gap-1 text-sm font-semibold text-rose-600 dark:text-rose-400" role="alert">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden /> {msg}
        </p>
      )}
    </div>
  );
}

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

const POSSESSION_PRESETS = [
  "Ready to Move",
  "December 2025",
  "December 2026",
  "Mid 2027",
  "December 2028",
];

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

const BHK_OPTIONS = ["1 RK", "1 BHK", "2 BHK", "2.5 BHK", "3 BHK", "3.5 BHK", "4 BHK", "Penthouse", "Duplex", "Villa"];

/** The new-project listing form; the page around it adds the search copy and footer. */
const PROJECT_FUNNEL_STEPS = ["Project & location", "Configurations & media"];

export default function PostProjectClient({ prefill }: { prefill?: ListingPlacePrefill } = {}) {
  const router = useRouter();
  const [createProject, { isLoading: isPublishing }] = useCreateProjectMutation();
  // 2 pages: 1 = identity & location + sales contact, 2 = configurations & price + amenities & media (publish).
  const [currentStep, setCurrentStep] = useState<1 | 2>(1);
  const [triedPages, setTriedPages] = useState<(1 | 2)[]>([]);
  const funnel = useListingFunnel("project", { steps: PROJECT_FUNNEL_STEPS, stepIndex: currentStep - 1 });
  /** Which form sections (the old 4 steps) the current page shows. */
  const showSection = (n: 1 | 2 | 3 | 4) => (currentStep === 1 ? n === 1 || n === 4 : n === 2 || n === 3);

  // Intercept back presses in Expo WebView or browser to decrement wizard step
  useEffect(() => {
    if (currentStep <= 1) return;
    const unregister = registerBackHandler(() => {
      setCurrentStep(1);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return true; // handled
    });
    return unregister;
  }, [currentStep]);

  // Step 1: Project Identity & Location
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
  const [status, setStatus] = useState<ProjectStatus>("UNDER_CONSTRUCTION");
  const [possessionDate, setPossessionDate] = useState("");
  // City / locality pages start the project in that place.
  const [selectedState, setSelectedState] = useState(prefill?.state ?? "");
  const [city, setCity] = useState(prefill?.city ?? "");
  const [locality, setLocality] = useState(prefill?.locality ?? "");
  const [isCustomLocality, setIsCustomLocality] = useState(false);
  const [dynamicLocalities, setDynamicLocalities] = useState<string[]>([]);
  const [siteAddress, setSiteAddress] = useState("");
  const [landmark, setLandmark] = useState("");
  const [pincode, setPincode] = useState(prefill?.pincode ?? "");
  const [latitude, setLatitude] = useState<number | undefined>(prefill?.lat);
  const [longitude, setLongitude] = useState<number | undefined>(prefill?.lng);
  const [totalLandArea, setTotalLandArea] = useState("");
  const [totalTowers, setTotalTowers] = useState<number | undefined>(undefined);
  const [totalUnits, setTotalUnits] = useState<number | undefined>(undefined);

  // States list from JSON
  const statesList = useMemo(() => {
    if (!fullCityData) return country.regions ?? [];
    return (indiaCitiesData.states || []).map((s) => s.state).sort();
  }, [fullCityData, country.regions]);

  // Filtered Cities list based on selected state
  const citiesList = useMemo(() => {
    if (!fullCityData) return country.popularCities;
    if (!selectedState) {
      return Array.from(
        new Set(
          (indiaCitiesData.states || [])
            .flatMap((s) => s.cities)
            .filter(Boolean)
        )
      ).sort();
    }
    const match = (indiaCitiesData.states || []).find((s) => s.state === selectedState);
    return match ? [...match.cities].sort() : [];
  }, [selectedState, fullCityData, country.popularCities]);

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
    const match = (indiaCitiesData.states || []).find((s) => s.state === newState);
    if (match && match.cities.length > 0) {
      if (!match.cities.includes(city)) {
        setCity(match.cities[0]);
        setLocality("");
      }
    }
  };

  const handleCityChange = (newCity: string) => {
    setCity(newCity);
    setLocality("");
    // Auto-detect state if not set or mismatched
    const parentState = (indiaCitiesData.states || []).find((s) =>
      s.cities.some((c) => c.toLowerCase() === newCity.toLowerCase())
    );
    if (parentState) {
      setSelectedState(parentState.state);
    }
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

  // Step 2: Pricing & Configurations Matrix
  const [priceMin, setPriceMin] = useState<number | "">("");
  const [priceMax, setPriceMax] = useState<number | "">("");
  const [pricePerSqFt, setPricePerSqFt] = useState<number | "">("");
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

  // Step 3: Amenities & Media
  const [selectedAmenities, setSelectedAmenities] = useState<string[]>([]);
  const [images, setImages] = useState<string[]>([]);
  const [brochureUrl, setBrochureUrl] = useState("");
  const [brochureFile, setBrochureFile] = useState<UploadedBrochure | null>(null);

  // Step 4: Sales Office & Concierge Contact
  const [salesPhone, setSalesPhone] = useState("");
  const [salesEmail, setSalesEmail] = useState("");
  const [extraSalesPhones, setExtraSalesPhones] = useState<string[]>([]);
  const [siteVisitTimings, setSiteVisitTimings] = useState("");

  // Logged-out builders can fill the whole form: it's kept in the browser through login / signup
  // (also if an upload bounces them there) and restored when they come back. Same as /propertyListing.
  const { save: saveDraft, clear: clearDraft } = useBrowserDraft(
    PROJECT_DRAFT_KEY,
    { currentStep, name, developerName, reraId, countryCode, status, possessionDate, selectedState, city, locality, isCustomLocality, siteAddress, landmark, pincode, latitude, longitude, totalLandArea, totalTowers, totalUnits, priceMin, priceMax, pricePerSqFt, configurations, selectedAmenities, images, brochureUrl, brochureFile, salesPhone, extraSalesPhones, salesEmail, siteVisitTimings },
    {
      // Drafts from the old 4-step flow: contact (4) is on page 1 now, media (3) on page 2.
      currentStep: (v: number) => setCurrentStep(v === 2 || v === 3 ? 2 : 1),
      name: setName,
      developerName: setDeveloperName,
      reraId: setReraId,
      countryCode: setCountryCode,
      status: setStatus,
      possessionDate: setPossessionDate,
      // On a city / locality page a draft without an address keeps the page's place.
      selectedState: (v) => setSelectedState(prefill && !v ? prefill.state : v),
      city: (v) => setCity(prefill && !v ? prefill.city : v),
      locality: (v) => setLocality(prefill && !v ? prefill.locality ?? "" : v),
      isCustomLocality: setIsCustomLocality,
      siteAddress: setSiteAddress,
      landmark: setLandmark,
      pincode: (v) => setPincode(prefill && !v ? prefill.pincode ?? "" : v),
      latitude: (v) => setLatitude(prefill && v == null ? prefill.lat : v),
      longitude: (v) => setLongitude(prefill && v == null ? prefill.lng : v),
      totalLandArea: setTotalLandArea,
      totalTowers: setTotalTowers,
      totalUnits: setTotalUnits,
      priceMin: setPriceMin,
      priceMax: setPriceMax,
      pricePerSqFt: setPricePerSqFt,
      configurations: setConfigurations,
      selectedAmenities: setSelectedAmenities,
      images: setImages,
      brochureUrl: setBrochureUrl,
      brochureFile: setBrochureFile,
      salesPhone: setSalesPhone,
      salesEmail: setSalesEmail,
      extraSalesPhones: setExtraSalesPhones,
      siteVisitTimings: setSiteVisitTimings,
    },
  );

  function addConfiguration() {
    const newCfg: ProjectConfiguration = {
      id: `cfg-${Date.now()}`,
      bhkType: "3 BHK",
      carpetArea: 1200,
      superBuiltUpArea: 1600,
      bathrooms: 2,
      balconies: 2,
      priceMin: 8500000,
      priceMax: 9500000,
      isAvailable: true,
    };
    setConfigurations([...configurations, newCfg]);
  }

  function removeConfiguration(id: string | number) {
    if (configurations.length <= 1) {
      toast.error("At least one BHK configuration is required");
      return;
    }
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

  /** Every gap on a page at once, so the user sees them all instead of one toast per Continue. */
  function pageGaps(page: 1 | 2): Gap[] {
    const g: Gap[] = [];
    if (page === 1) {
      if (!name.trim()) g.push({ id: "name", msg: "Enter the project name" });
      if (!developerName.trim()) g.push({ id: "developer", msg: "Enter the developer / builder name" });
      if (country.hasRera && !reraId.trim()) g.push({ id: "rera", msg: "Enter the RERA registration number" });
      if (!possessionDate.trim()) g.push({ id: "possession", msg: "Enter possession (e.g. December 2026 or Ready)" });
      if (!city.trim()) g.push({ id: "city", msg: "Select a city" });
      if (!locality.trim()) g.push({ id: "locality", msg: "Enter the locality or sector" });
      if (place.postalRequired && !pincode.trim()) g.push({ id: "pincode", msg: `Enter the project ${place.postalLabel.toLowerCase()}` });
      if (!salesPhone.trim()) g.push({ id: "phone", msg: "Enter the sales desk phone number" });
      if (extraSalesPhones.some((p) => p.trim() && p.replace(/\D/g, "").length < 8)) g.push({ id: "extra", msg: "Each extra sales number needs at least 8 digits" });
    } else {
      if (configurations.length === 0) g.push({ id: "configs", msg: "Add at least one configuration" });
      else if (configurations.some((item) => item.carpetArea <= 0 || item.bathrooms <= 0 || item.priceMin <= 0))
        g.push({ id: "configs", msg: "Enter carpet area, bathrooms and price for every configuration" });
      if (images.length === 0) g.push({ id: "photos", msg: "Upload at least one project photo or render" });
      else if (images.some((url) => !url.startsWith("http") && !isStagedUrl(url))) g.push({ id: "photos", msg: "Wait for all project photos to finish uploading" });
      else if (brochureFile && !brochureFile.uploadedToR2) g.push({ id: "photos", msg: "Retry the brochure upload before publishing" });
    }
    return g;
  }

  /** Mark the gaps, toast the count and scroll to the first. Returns true when the page is complete. */
  function checkPage(page: 1 | 2) {
    const g = pageGaps(page);
    setTriedPages((t) => (t.includes(page) ? t : [...t, page]));
    if (!g.length) return true;
    toast.error(g.length === 1 ? g[0].msg : `${g.length} things to fix: ${g[0].msg}…`);
    setTimeout(() => document.querySelector('[data-field-error="true"]')?.scrollIntoView({ behavior: "smooth", block: "center" }), 80);
    return false;
  }

  function handleNext() {
    if (currentStep === 1) {
      if (!checkPage(1)) return;
      setCurrentStep(2);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  async function handleSubmit() {
    // Re-check page 1 (e.g. a restored draft), then page 2; every gap is marked at once.
    if (pageGaps(1).length) {
      setCurrentStep(1);
      checkPage(1);
      return;
    }
    if (!checkPage(2)) return;
    if (!getAuthToken()) {
      saveDraft();
      // Sign up in the popup here, then publish (login page only if the popup can't open).
      if (await requestListingSignup("your project", `/login?redirect=${encodeURIComponent("/post-project")}`)) void handleSubmit();
      return;
    }

    // Auto-calculate headline min & max if not explicitly set
    const calculatedMin =
      Number(priceMin) || Math.min(...configurations.map((c) => Number(c.priceMin) || 0));
    const calculatedMax =
      Number(priceMax) || Math.max(...configurations.map((c) => Number(c.priceMax || c.priceMin) || 0));

    const newProject: CreateProjectInput = {
      name,
      developerName,
      reraId: reraId.trim() || undefined,
      countryCode: country.code,
      stateName: selectedState || undefined,
      status,
      possessionDate,
      priceMin: calculatedMin,
      priceMax: calculatedMax,
      pricePerSqFt: Number(pricePerSqFt) || undefined,
      city,
      locality,
      siteAddress: siteAddress || `${locality}, ${city}`,
      landmark,
      pincode,
      latitude,
      longitude,
      totalLandArea: totalLandArea || undefined,
      totalTowers: totalTowers ? Number(totalTowers) : undefined,
      totalUnits: totalUnits ? Number(totalUnits) : undefined,
      configurations,
      amenities: selectedAmenities,
      highlights: [],
      images,
      brochureUrl: brochureFile?.url || brochureUrl,
      salesPhone,
      salesPhones: extraSalesPhones.map((p) => p.trim()).filter(Boolean),
      salesEmail,
      siteVisitTimings,
    };

    try {
      const created = await createProject(newProject).unwrap();
      clearDraft();
      funnel.published(created.id);
      toast.success("Project submitted successfully.");
      router.push(created.slug ? projectDetailPath(created) : `/new-projects/${created.id}`);
    } catch (err) {
      // The shared API layer displays the backend validation/authentication error.
      funnel.publishError(saveErrorMessage(err, "Could not submit the project."));
    }
  }

  const gapMap = new Map(triedPages.flatMap((pg) => pageGaps(pg)).map((g) => [g.id, g.msg] as [string, string]));

  return (
    <GapsCtx.Provider value={gapMap}>
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 flex flex-col transition-colors duration-150">
      <HeaderNav />

      <main data-listing-form className="flex-1 bg-gradient-to-b from-slate-100/70 via-slate-50 to-white dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 py-8 px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-6xl">
          {/* Top Bar */}
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div>
              <div className="mb-2 flex flex-wrap items-center gap-3">
                <BackButton fallbackHref="/new-projects" label="Back to New Projects" variant="ghost" />
                <PageBreadcrumbs
                  items={[{ label: "New Projects", href: "/new-projects" }, { label: "Post Developer Project" }]}
                  renderJsonLd={true}
                />
              </div>
              <h1 className="text-2xl sm:text-3xl font-black text-slate-950 dark:text-white">
                {LISTING_SEO.project.h1}
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                {LISTING_SEO.project.intro}
              </p>
            </div>

            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs font-bold text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-400">
              <ShieldCheck className="h-4 w-4" />
              <span>Direct Builder Desk • Zero Individual Unit Repetition</span>
            </div>
          </div>

          {/* Stepper Header */}
          <div className="mb-8 grid grid-cols-2 gap-2">
            {[
              { num: 1, title: "1. Project, location & contact", icon: MapPin },
              { num: 2, title: "2. Prices, photos & publish", icon: Layers },
            ].map((step) => {
              const active = currentStep === step.num;
              const completed = currentStep > step.num;
              const Icon = step.icon;
              return (
                <button
                  key={step.num}
                  type="button"
                  onClick={() => completed && setCurrentStep(step.num as 1 | 2)}
                  className={`flex items-center gap-2.5 rounded-2xl p-3 text-left transition ${
                    active
                      ? "bg-rose-600 text-white shadow-md shadow-rose-200 dark:shadow-none"
                      : completed
                      ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                      : "bg-white text-slate-400 border border-slate-200 dark:bg-slate-900 dark:border-slate-800"
                  }`}
                >
                  <div
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl font-bold text-xs ${
                      active
                        ? "bg-white/20 text-white"
                        : completed
                        ? "bg-emerald-200 text-emerald-900 dark:bg-emerald-800 dark:text-emerald-100"
                        : "bg-slate-100 text-slate-500 dark:bg-slate-800"
                    }`}
                  >
                    {completed ? <CheckCircle2 className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
                  </div>
                  <span className="text-xs font-bold truncate">{step.title}</span>
                </button>
              );
            })}
          </div>

          {/* Main Form Content + Live Search Card Preview */}
          <div className="grid gap-8 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                {/* STEP 1: PROJECT, LOCATION & SALES CONTACT */}
                {showSection(1) && (
                  <div className="space-y-8">
                    <div>
                      <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400 font-bold text-xs uppercase tracking-wider">
                        <Building2 className="h-4 w-4" />
                        <span>Step 1 of 2</span>
                      </div>
                      <h2 className="mt-1 text-xl font-black text-slate-950 dark:text-white">
                        Project, location &amp; contact
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        The basics buyers see first. Prices and brochure come on the next step. Keep at least 1 project photo ready: it is needed to publish.
                      </p>
                    </div>

                    {/* Project details */}
                    <section className="space-y-4">
                      <h3 className="text-sm font-black text-slate-900 dark:text-white">Project details</h3>
                      <div className="grid gap-4 sm:grid-cols-2">
                        <Box id="name">
                          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">Project Name *</label>
                          <input
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="e.g. Godrej Woods"
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-rose-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                          />
                        </Box>
                        <Box id="developer">
                          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">Developer / Builder *</label>
                          <input
                            type="text"
                            value={developerName}
                            onChange={(e) => setDeveloperName(e.target.value)}
                            placeholder="e.g. Godrej Properties"
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-rose-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                          />
                        </Box>
                        <Box id="rera">
                          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                            {country.hasRera ? "RERA Registration Number *" : "Registration / Permit Number (optional)"}
                          </label>
                          <div className="relative">
                            <input
                              type="text"
                              value={reraId}
                              onChange={(e) => setReraId(e.target.value)}
                              placeholder={country.hasRera ? "e.g. UPRERAPRJ704730" : "e.g. regulator permit number"}
                              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-rose-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white pr-9"
                            />
                            <FileCheck2 className="absolute right-3 top-3 h-4 w-4 text-emerald-600" />
                          </div>
                        </Box>
                        <div>
                          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">Construction Status *</label>
                          <SearchableSelect
                            value={status}
                            onChange={(v) => v && setStatus(v as ProjectStatus)}
                            clearable={false}
                            triggerClassName="h-11"
                            options={[
                              { value: "NEW_LAUNCH", label: "Newly Launched / Pre-Launch" },
                              { value: "UNDER_CONSTRUCTION", label: "Under Construction" },
                              { value: "READY_TO_MOVE", label: "Ready to Move (OC Received)" },
                            ]}
                          />
                        </div>
                      </div>

                      <Box id="possession">
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">Possession *</label>
                        <input
                          type="text"
                          value={possessionDate}
                          onChange={(e) => setPossessionDate(e.target.value)}
                          placeholder="e.g. December 2026 or Ready"
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-rose-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                        />
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {POSSESSION_PRESETS.map((preset) => (
                            <button
                              key={preset}
                              type="button"
                              onClick={() => setPossessionDate(preset)}
                              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                                possessionDate === preset
                                  ? "bg-emerald-600 text-white shadow-sm"
                                  : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
                              }`}
                            >
                              {preset}
                            </button>
                          ))}
                        </div>
                      </Box>

                      <div className="grid gap-4 grid-cols-3">
                        <div>
                          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">Land area</label>
                          <input
                            type="text"
                            value={totalLandArea}
                            onChange={(e) => setTotalLandArea(e.target.value)}
                            placeholder="e.g. 11.5 Acres"
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-rose-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">Towers</label>
                          <NumberInput
                            value={totalTowers}
                            onValueChange={(n) => setTotalTowers(n ?? undefined)}
                            min={0}
                            placeholder="e.g. 6"
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-rose-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">Units</label>
                          <NumberInput
                            value={totalUnits}
                            onValueChange={(n) => setTotalUnits(n ?? undefined)}
                            min={0}
                            placeholder="e.g. 480"
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-rose-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                          />
                        </div>
                      </div>
                    </section>

                    {/* Location */}
                    <section className="space-y-4 border-t border-slate-100 pt-6 dark:border-slate-800">
                      <h3 className="text-sm font-black text-slate-900 dark:text-white">Location</h3>
                      <div className="grid gap-4 sm:grid-cols-3">
                        <div>
                          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">Country *</label>
                          <SearchableSelect
                            value={countryCode}
                            onChange={handleCountryChange}
                            options={COUNTRY_LIST.map((c) => ({ value: c.code, label: `${c.flag} ${c.name}`, badge: c.currency }))}
                            placeholder="Select country..."
                            searchPlaceholder="Search country..."
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">{country.regionLabel}{place.closedLists ? " *" : ""}</label>
                          <SearchableSelect
                            value={selectedState}
                            onChange={(v) => v !== "__CUSTOM__" && handleStateChange(v)}
                            options={statesList}
                            allowCustom={!place.closedLists}
                            customLabel={`+ Use typed ${country.regionLabel.toLowerCase()}`}
                            onCustomSelect={handleStateChange}
                            placeholder={`Select ${country.regionLabel.toLowerCase()}...`}
                            searchPlaceholder={`Search ${country.regionLabel}...`}
                          />
                        </div>
                        <Box id="city">
                          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">City *</label>
                          <SearchableSelect
                            value={city}
                            onChange={(v) => v !== "__CUSTOM__" && handleCityChange(v)}
                            options={citiesList}
                            allowCustom={!place.closedLists}
                            customLabel="+ Use typed city"
                            onCustomSelect={handleCityChange}
                            placeholder="Select city..."
                            searchPlaceholder="Search City..."
                          />
                        </Box>
                      </div>

                      <div className="grid gap-4 sm:grid-cols-3">
                        <Box id="locality" className="sm:col-span-2">
                          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">Locality / Sector *</label>
                          <LocalitySearchDropdown
                            value={locality}
                            onChange={handleLocalityChange}
                            city={city}
                            popularLocalities={localityOptions}
                            placeholder="e.g. Sector 43, Whitefield"
                          />
                        </Box>
                        <Box id="pincode">
                          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">{country.postalLabel}{place.postalRequired ? " *" : ""}</label>
                          <input
                            type="text"
                            inputMode={place.postalNumeric ? "numeric" : undefined}
                            maxLength={place.postalMaxLength}
                            value={pincode}
                            onChange={(e) => setPincode(place.postalNumeric ? e.target.value.replace(/\D/g, "") : e.target.value.toUpperCase())}
                            placeholder={place.postalExample ? `e.g. ${place.postalExample}` : place.postalRequired ? "" : "optional"}
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-rose-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                          />
                        </Box>
                      </div>

                      <div className="grid gap-4 sm:grid-cols-3">
                        <div className="sm:col-span-2">
                          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">Site address</label>
                          <input
                            type="text"
                            value={siteAddress}
                            onChange={(e) => setSiteAddress(e.target.value)}
                            placeholder="e.g. Plot GH-01, Sector 43"
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-rose-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">Landmark</label>
                          <input
                            type="text"
                            value={landmark}
                            onChange={(e) => setLandmark(e.target.value)}
                            placeholder="e.g. Near Golf Course Metro"
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-rose-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                          />
                        </div>
                      </div>
                    </section>
                  </div>
                )}

                {/* STEP 2: PRICING & CONFIGURATIONS MATRIX */}
                {showSection(2) && (
                  <div className="space-y-6">
                    <div>
                      <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400 font-bold text-xs uppercase tracking-wider">
                        <Layers className="h-4 w-4" />
                        <span>Step 2 of 2</span>
                      </div>
                      <h2 className="mt-1 text-xl font-black text-slate-950 dark:text-white">
                        Pricing & Configurations Matrix
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Add the different unit types (1 BHK, 2 BHK, 3 BHK) offered in your project.
                      </p>
                    </div>

                    {/* Headline Price & Rate */}
                    <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/50">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-3">
                        Project Headline Pricing
                      </h3>
                      <div className="grid gap-4 sm:grid-cols-3">
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                            Starting Price ({cur})
                          </label>
                          <input
                            type="number"
                            value={priceMin}
                            onChange={(e) => setPriceMin(e.target.value ? Number(e.target.value) : "")}
                            placeholder="e.g. 6500000"
                            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold dark:border-slate-700 dark:bg-slate-900"
                          />
                          <span className="text-[10px] text-slate-500">{formatMoney(priceMin)}</span>
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                            Max Price ({cur})
                          </label>
                          <input
                            type="number"
                            value={priceMax}
                            onChange={(e) => setPriceMax(e.target.value ? Number(e.target.value) : "")}
                            placeholder="e.g. 15000000"
                            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold dark:border-slate-700 dark:bg-slate-900"
                          />
                          <span className="text-[10px] text-slate-500">{formatMoney(priceMax)}</span>
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                            Base Rate ({cur} / sq.ft)
                          </label>
                          <input
                            type="number"
                            value={pricePerSqFt}
                            onChange={(e) => setPricePerSqFt(e.target.value ? Number(e.target.value) : "")}
                            placeholder="e.g. 8500"
                            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold dark:border-slate-700 dark:bg-slate-900"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Configurations Matrix Table */}
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                          Unit Configurations Offered ({configurations.length})
                        </h3>
                        <button
                          type="button"
                          onClick={addConfiguration}
                          className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>Add Unit Type</span>
                        </button>
                      </div>

                      <Box id="configs" className="space-y-3">
                        {configurations.map((cfg, idx) => (
                          <div
                            key={cfg.id}
                            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/60"
                          >
                            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800 mb-3">
                              <span className="text-xs font-bold text-rose-600 dark:text-rose-400">
                                Configuration #{idx + 1}
                              </span>
                              <button
                                type="button"
                                onClick={() => removeConfiguration(cfg.id)}
                                className="text-xs text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
                                title="Remove"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>

                            <div className="grid gap-3 sm:grid-cols-4">
                              <div>
                                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                                  Unit Type
                                </label>
                                <SearchableSelect
                                  value={cfg.bhkType}
                                  onChange={(v) => v && updateConfig(cfg.id, "bhkType", v)}
                                  options={BHK_OPTIONS}
                                  clearable={false}
                                />
                              </div>

                              <div>
                                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                                  Carpet Area (sq.ft)
                                </label>
                                <input
                                  type="number"
                                  value={cfg.carpetArea || ""}
                                  onChange={(e) => updateConfig(cfg.id, "carpetArea", Number(e.target.value))}
                                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800"
                                />
                              </div>

                              <div>
                                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                                  Starting Price ({cur})
                                </label>
                                <input
                                  type="number"
                                  value={cfg.priceMin || ""}
                                  onChange={(e) => updateConfig(cfg.id, "priceMin", Number(e.target.value))}
                                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800"
                                />
                                <span className="text-[10px] text-slate-500 font-medium">
                                  {formatMoney(cfg.priceMin)}
                                </span>
                              </div>

                              <div>
                                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                                  Bathrooms / Balconies
                                </label>
                                <div className="grid grid-cols-2 gap-1.5">
                                  <input
                                    type="number"
                                    value={cfg.bathrooms || ""}
                                    onChange={(e) => updateConfig(cfg.id, "bathrooms", Number(e.target.value))}
                                    placeholder="Baths"
                                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800"
                                  />
                                  <input
                                    type="number"
                                    value={cfg.balconies ?? ""}
                                    onChange={(e) => updateConfig(cfg.id, "balconies", e.target.value === "" ? undefined : Number(e.target.value))}
                                    placeholder="Balc"
                                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800"
                                  />
                                </div>
                              </div>
                            </div>
                          </div>
                        ))}
                      </Box>
                    </div>
                  </div>
                )}

                {/* STEP 3: AMENITIES & MEDIA */}
                {showSection(3) && (
                  <div className="mt-8 space-y-6 border-t border-slate-100 pt-8 dark:border-slate-800">
                    <div>
                      <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400 font-bold text-xs uppercase tracking-wider">
                        <Sparkles className="h-4 w-4" />
                        <span>Photos & brochure</span>
                      </div>
                      <h2 className="mt-1 text-xl font-black text-slate-950 dark:text-white">
                        Society Amenities & Visual Media
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Highlight your township’s signature features, layout plan, and brochure.
                      </p>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                        Select Project Amenities ({selectedAmenities.length} selected)
                      </label>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                        {AVAILABLE_AMENITIES.map((amenity) => {
                          const checked = selectedAmenities.includes(amenity);
                          return (
                            <button
                              key={amenity}
                              type="button"
                              onClick={() => toggleAmenity(amenity)}
                              className={`flex items-center gap-2 rounded-xl p-2.5 text-left text-xs font-semibold transition border ${
                                checked
                                  ? "border-emerald-600 bg-emerald-50 text-emerald-800 dark:border-emerald-500 dark:bg-emerald-950/40 dark:text-emerald-300"
                                  : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-800 dark:text-slate-300"
                              }`}
                            >
                              <div
                                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                                  checked
                                    ? "border-emerald-600 bg-emerald-600 text-white"
                                    : "border-slate-300 bg-white dark:border-slate-700 dark:bg-slate-900"
                                }`}
                              >
                                {checked && <CheckCircle2 className="h-3 w-3" />}
                              </div>
                              <span className="truncate">{amenity}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <Box id="photos">
                    <ProjectMediaUpload
                      images={images}
                      onImagesChange={setImages}
                      brochureUrl={brochureUrl}
                      onBrochureChange={(b) => {
                        setBrochureFile(b);
                        setBrochureUrl(b?.url || "");
                      }}
                    />
                    </Box>
                  </div>
                )}

                {/* STEP 1 (cont.): SALES CONTACT */}
                {showSection(4) && (
                  <section className="mt-6 space-y-4 border-t border-slate-100 pt-6 dark:border-slate-800">
                    <div>
                      <h3 className="flex items-center gap-1.5 text-sm font-black text-slate-900 dark:text-white">
                        <PhoneCall className="h-4 w-4 text-rose-600" /> Sales contact
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Buyer enquiries come straight to these.</p>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <Box id="phone">
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                          Official Sales Helpline / WhatsApp *
                        </label>
                        <input
                          type="text"
                          value={salesPhone}
                          onChange={(e) => setSalesPhone(e.target.value)}
                          placeholder={`${country.phoneCode}-${"X".repeat(country.phoneDigits)}`}
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-rose-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                        />
                      </Box>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                          Official Sales Desk Email *
                        </label>
                        <input
                          type="email"
                          value={salesEmail}
                          onChange={(e) => setSalesEmail(e.target.value)}
                          placeholder="sales@developer.com"
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-rose-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                        />
                      </div>
                    </div>

                    {/* Extra sales numbers (site office, NRI desk, channel partner ...): up to 5 */}
                    <Box id="extra">
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                        More Sales Numbers <span className="font-medium text-slate-400">(optional, up to 5)</span>
                      </label>
                      <div className="space-y-2">
                        {extraSalesPhones.map((p, i) => (
                          <div key={i} className="flex items-center gap-2">
                            <input
                              type="tel"
                              value={p}
                              onChange={(e) => setExtraSalesPhones((list) => list.map((v, j) => (j === i ? e.target.value : v)))}
                              placeholder={`${country.phoneCode}-${"X".repeat(country.phoneDigits)}`}
                              aria-label={`Extra sales number ${i + 1}`}
                              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-rose-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                            />
                            <button
                              type="button"
                              onClick={() => setExtraSalesPhones((list) => list.filter((_, j) => j !== i))}
                              aria-label={`Remove extra sales number ${i + 1}`}
                              className="shrink-0 rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-bold text-slate-600 hover:border-rose-300 hover:text-rose-600 dark:border-slate-700 dark:text-slate-300"
                            >
                              Remove
                            </button>
                          </div>
                        ))}
                        {extraSalesPhones.length < 5 && (
                          <button
                            type="button"
                            onClick={() => setExtraSalesPhones((list) => [...list, ""])}
                            className="text-xs font-bold text-rose-600 hover:text-rose-700 dark:text-rose-400"
                          >
                            + Add another sales number
                          </button>
                        )}
                      </div>
                    </Box>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                        Site Visit Office Timings
                      </label>
                      <input
                        type="text"
                        value={siteVisitTimings}
                        onChange={(e) => setSiteVisitTimings(e.target.value)}
                        placeholder="e.g. 9:30 AM – 6:30 PM (Mon – Sun)"
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-rose-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                      />
                    </div>

                  </section>
                )}

                {/* Form Buttons */}
                <div aria-hidden className="h-20 sm:hidden" />
                <div className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-end border-t border-slate-200 bg-white/95 px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 backdrop-blur dark:border-slate-800 dark:bg-slate-950/95 sm:static sm:z-auto sm:mt-8 sm:justify-between sm:border-slate-100 sm:bg-transparent sm:px-0 sm:pb-0 sm:pt-5 sm:backdrop-blur-none dark:sm:bg-transparent [&>button:last-child]:max-sm:flex-1">
                  {currentStep > 1 ? (
                    <button
                      type="button"
                      onClick={() => setCurrentStep(1)}
                      className="hidden sm:inline-block rounded-full border border-slate-200 px-5 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      Back
                    </button>
                  ) : <div />}

                  {currentStep < 2 ? (
                    <button
                      type="button"
                      onClick={handleNext}
                      className="rounded-full bg-rose-600 px-6 py-2.5 text-xs font-bold text-white shadow-md shadow-rose-200 transition hover:bg-rose-700 dark:shadow-none"
                    >
                      Save & Continue
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleSubmit}
                      disabled={isPublishing}
                      className="rounded-full bg-emerald-600 px-7 py-2.5 text-xs font-bold text-white shadow-md shadow-emerald-200 transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60 dark:shadow-none"
                    >
                      {isPublishing ? "Publishing…" : "Publish Project to Portal"}
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Right Column: Live Search Card Preview */}
            <div className="lg:col-span-4">
              <div className="sticky top-24 space-y-4">
                <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 mb-3">
                    <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                      Live Search Preview
                    </span>
                    <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-600 dark:bg-rose-950 dark:text-rose-400">
                      Card Preview
                    </span>
                  </div>

                  {/* Simulated Project Card */}
                  <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-950">
                    <div className="relative h-36 w-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <img
                        src={images[0] || CDN_ASSETS.placeholderWebp}
                        alt="Project"
                        className="h-full w-full object-cover"
                      />
                      <div className="absolute top-2.5 left-2.5">
                        <span className="inline-flex items-center gap-1 rounded-full bg-white/90 backdrop-blur-md px-2 py-0.5 text-[10px] font-bold text-emerald-700 shadow-sm">
                          <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                          <span>RERA Verified</span>
                        </span>
                      </div>
                      <div className="absolute bottom-2.5 right-2.5">
                        <span className="rounded-lg bg-slate-950/80 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur-sm">
                          {status.replace(/_/g, " ")}
                        </span>
                      </div>
                    </div>

                    <div className="p-4 space-y-2">
                      <div className="text-[11px] font-bold text-slate-400 truncate">
                        By {developerName || "Developer Name"}
                      </div>
                      <h4 className="text-base font-black text-slate-950 dark:text-white truncate">
                        {name || "Project Name"}
                      </h4>
                      <div className="flex items-center gap-1.5 text-xs text-slate-500">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span className="truncate">{locality ? `${locality}, ${city}` : city}</span>
                      </div>

                      <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                        <div className="text-xs font-bold text-slate-950 dark:text-white">
                          {priceMin ? `${formatMoney(priceMin)} Onwards` : "Price on Request"}
                        </div>
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {configurations.map((c) => (
                            <span
                              key={c.id}
                              className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                            >
                              {c.bhkType}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  <p className="mt-3 text-[11px] text-slate-400 text-center">
                    This card automatically appears on the <strong>New Projects</strong> search page.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

    </div>
    </GapsCtx.Provider>
  );
}
