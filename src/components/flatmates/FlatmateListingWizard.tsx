"use client";
import { isPhotoUploadMessage, reportPhotoError, saveErrorMessage, useListingFunnel } from "@/lib/listingFunnel";
import { stageUpload } from "@/lib/deferredUpload";
import { imagesOnly } from "@/lib/media/imageOnly";
import { requestListingSignup, isCreditGateError } from "@/lib/quickSignup";
import { flatmatePath } from "@/features/flatmates/paths";

import { getAuthToken } from "@/lib/auth/assistedSession";
import React, { useState } from "react";
import { missingRing } from "@/components/propertyListing/showMissing";
import { cn } from "@/components/ui/utils";
import { useBrowserDraft } from "@/lib/hooks/useBrowserDraft";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Home,
  Search,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  Sparkles,
  MapPin,
  IndianRupee,
  BedDouble,
  Building,
  Upload,
  X,
  HeartHandshake,
  Loader2,
  Calendar,
  Utensils,
  PawPrint,
  Cigarette,
  Wine,
  Moon,
  Laptop,
  Check,
  ShieldCheck,
  Info,
  Phone,
  Mail,
  Lock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { APP_CONFIG } from "@/constants/app-config";
import { PropertyListingCitySelector, type CitySelection } from "@/components/propertyListing/PropertyListingCitySelector";
import { PropertyListingLocalitySelector, type LocalitySelection } from "@/components/propertyListing/PropertyListingLocalitySelector";
import { useCreateFlatmateListingMutation, useGetFlatmateProfileQuery } from "@/features/flatmates/api";
import { useGetPresignedUploadUrlMutation } from "@/features/propertyListing/api";
import { useMeQuery } from "@/features/auth/api";
import { getStoredUserContact } from "@/lib/auth/storedUser";
import type { FlatmateListingMode, FlatmateListingInput } from "@/types/flatmate.types";
import { useLocalityLandmarks } from "@/components/nearby/NearbyLandmarksCompact";
import { registerBackHandler } from "@/lib/navigation/backNavigation";
import { SeekerAvatarPlaceholder } from "./SeekerAvatarPlaceholder";
import { COUNTRY_LIST, getCountry, type CountryCode, isDefaultCountry, getCountryProfile } from "@/config/countries";
import { ListingContactCard, checkListingContact, loadListingContact, saveListingContact, type ListingContactErrors } from "@/components/propertyListing/ListingContactCard";
import { getSelectedCountry } from "@/lib/country/countryStore";
import { SearchableSelect } from "@/components/propertyListing/SearchableSelect";
import { gateImageForUpload } from "@/lib/utils/imageCompression";
import { prefillCountryCode, type ListingPlacePrefill } from "@/lib/listingPlacePrefill";
import { CreditCostNote } from "@/components/billing/CreditCostNote";
import { StepEndCard, useInView } from "@/components/listingEngine/StepEndCard";

const ROOM_TYPES = ["Private Room", "Shared Room (Twin)", "Shared Room (3+)", "Whole Flat"];
const BHK_OPTIONS = [1, 2, 3, 4, 5];
const FURNISHING_OPTIONS = ["Fully Furnished", "Semi-Furnished", "Unfurnished"];
const AMENITY_OPTIONS = [
  "High Speed WiFi",
  "Air Conditioner",
  "Attached Bathroom",
  "Power Backup",
  "Washing Machine",
  "Refrigerator",
  "Daily Cook / Maid",
  "Covered Parking",
  "Gym Access",
  "Balcony View",
  "Swimming Pool",
  "Gated Security",
];
const GENDER_OPTIONS = ["Any Gender", "Female Only", "Male Only"];
const OCCUPATION_OPTIONS = ["Working Professional", "Student", "Freelancer / Remote"];
const DIET_OPTIONS = ["Any Diet", "Pure Vegetarian", "Vegetarian & Eggetarian", "Non-Vegetarian", "Vegan"];
const WORK_MODE_OPTIONS = ["Remote / WFH", "Hybrid", "In-Office"];
const SLEEP_SCHEDULE_OPTIONS = ["Flexible", "Early Bird", "Night Owl"];

const fl = "text-sm font-semibold text-slate-800 dark:text-slate-200";

/** One choice from a few: grey track, the chosen option raised in white. */
function Segmented<T extends string | number>({ options, value, onChange, render, cols }: { options: readonly T[]; value: T; onChange: (v: T) => void; render?: (v: T) => React.ReactNode; cols: string }) {
  return (
    <div role="radiogroup" className={`grid gap-1 rounded-2xl bg-slate-100 p-1 dark:bg-slate-800 ${cols}`}>
      {options.map((o) => {
        const on = o === value;
        return (
          <button
            key={String(o)}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o)}
            className={`flex min-h-10 min-w-0 items-center justify-center rounded-xl px-2 py-1.5 text-center text-sm font-semibold leading-tight transition ${
              on ? "bg-white text-emerald-700 shadow-sm ring-1 ring-emerald-500 dark:bg-slate-950 dark:text-emerald-400 dark:ring-emerald-700" : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
            }`}
          >
            {render ? render(o) : o}
          </button>
        );
      })}
    </div>
  );
}

/** A pill that toggles; shows a tick when on. */
function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`inline-flex h-10 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition ${
        on ? "border-emerald-600 bg-emerald-50 text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300" : "border-slate-200 bg-white text-slate-700 hover:border-emerald-300 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
      }`}
    >
      {on && <Check className="h-4 w-4" />}
      {children}
    </button>
  );
}

const FLATMATE_DRAFT_KEY = "awasio.flatmateDraft.v1";

/** Intent -> Location & budget -> Room & lifestyle -> Preview & publish. */
// One page: listing type, location, price, room details and about you, then Publish.
const LAST_STEP = 1;
const FLATMATE_FUNNEL_STEPS = ["Listing & Location", "Details & Publish"];

export function FlatmateListingWizard({
  onSaved,
  prefill,
}: {
  /** When set (staff-assisted mode), called after posting instead of navigating away. */
  onSaved?: (saved: { id?: number; slug: string; title?: string }) => void;
  /** City / locality page: the room's city and area start as this place. */
  prefill?: ListingPlacePrefill;
} = {}) {
  const router = useRouter();
  // Logged-out visitors can fill the whole form (saved in the browser); login is asked only to upload
  // photos or post. Account queries are skipped until then, so they don't bounce the visitor to /login.
  const [loggedIn] = useState(() => typeof window !== "undefined" && !!getAuthToken());
  const { data: meData } = useMeQuery(undefined, { skip: !loggedIn });
  const { data: flatmateProfile } = useGetFlatmateProfileQuery(undefined, { skip: !loggedIn });
  const [createListing, { isLoading: isSubmitting }] = useCreateFlatmateListingMutation();
  const [getPresignedUploadUrl] = useGetPresignedUploadUrlMutation();

  const [step, setStep] = useState(1);
  // Set when Next is pressed with gaps on step 1: missing fields stay marked until filled.
  const [step1Tried, setStep1Tried] = useState(false);
  const [endRef, endInView] = useInView();
  // Funnel tracking (public posts only; staff-assisted posts pass onSaved).
  const askContact = !loggedIn && !onSaved;
  const [contactErrors, setContactErrors] = useState<ListingContactErrors>({});
  const sentContactRef = React.useRef("");
  const funnel = useListingFunnel("flatmate", { steps: FLATMATE_FUNNEL_STEPS, stepIndex: step - 1, disabled: Boolean(onSaved) });

  // Intercept back presses in Expo WebView or browser to decrement wizard step
  React.useEffect(() => {
    if (step <= 1) return;
    const unregister = registerBackHandler(() => {
      setStep((s) => Math.max(1, s - 1));
      window.scrollTo({ top: 0, behavior: "smooth" });
      return true; // handled
    });
    return unregister;
  }, [step]);

  // Form state
  const [mode, setMode] = useState<FlatmateListingMode>("HAVE_ROOM");
  const [cityName, setCityName] = useState(prefill?.city ?? "Bengaluru");
  const [stateName, setStateName] = useState(prefill?.state ?? "Karnataka");
  // Country of the room; starts at the portal country (header switcher), changeable below.
  const [countryCode, setCountryCode] = useState(prefill ? prefillCountryCode(prefill) : "IN");
  const country = getCountry(countryCode);
  const sym = country.currencySymbol;
  const changeCountry = (code: string) => {
    const next = getCountry(code || "IN");
    if (next.code === countryCode) return;
    setCountryCode(next.code);
    // Flatmates opens on Bengaluru in the default country, the capital elsewhere.
    const home = isDefaultCountry(next.code);
    setCityName(home ? "Bengaluru" : next.defaultCity);
    setStateName(home ? "Karnataka" : "");
    setLocality("");
    setPreferredLocalities([]);
  };
  React.useEffect(() => {
    if (prefill) return; // the page's place decides the country
    const portal = getSelectedCountry();
    if (!isDefaultCountry(portal)) changeCountry(portal);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [locality, setLocality] = useState(prefill?.locality ?? "");
  const [preferredLocalities, setPreferredLocalities] = useState<string[]>([]);
  // Owners offering a room get nearby landmarks for their flat's locality (saved server-side on submit).
  // Not shown in the form (it distracted posters); the lookup still runs so the landmarks get synced.
  useLocalityLandmarks(preferredLocalities[0] || locality, cityName, mode === "HAVE_ROOM");

  // Room details
  const [bhk, setBhk] = useState<number>(2);
  const [roomType, setRoomType] = useState<string>("Private Room");
  const [furnishing, setFurnishing] = useState<string>("Fully Furnished");
  const [rent, setRent] = useState<string>("15000");
  const [deposit, setDeposit] = useState<string>("30000");
  const [budgetMin, setBudgetMin] = useState<string>("10000");
  const [budgetMax, setBudgetMax] = useState<string>("20000");
  const [maintenance, setMaintenance] = useState<string>("1500");
  const [availableFrom, setAvailableFrom] = useState<string>(
    new Date(Date.now() + 86400000 * 3).toISOString().split("T")[0]
  );
  const [minimumStayMonths, setMinimumStayMonths] = useState<string>("6");
  const [amenities, setAmenities] = useState<string[]>([
    "High Speed WiFi",
    "Air Conditioner",
    "Attached Bathroom",
    "Washing Machine",
  ]);

  // Lifestyle & compatibility preferences
  const [preferredGenders, setPreferredGenders] = useState<string[]>(["Any Gender"]);
  const [preferredOccupations, setPreferredOccupations] = useState<string[]>([]);
  const [preferredDiet, setPreferredDiet] = useState<string>("Any Diet");
  const [smokingAllowed, setSmokingAllowed] = useState<boolean>(false);
  const [drinkingAllowed, setDrinkingAllowed] = useState<boolean>(true);
  const [petsAllowed, setPetsAllowed] = useState<boolean>(true);
  const [cleanlinessLevel, setCleanlinessLevel] = useState<number>(4);
  const [sleepSchedule, setSleepSchedule] = useState<string>("Flexible");
  const [workMode, setWorkMode] = useState<string>("Hybrid");

  // Profile and photos
  const [displayName, setDisplayName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [birthYear, setBirthYear] = useState("");
  const [gender, setGender] = useState("");
  const [occupation, setOccupation] = useState("");
  const [companyOrCollege, setCompanyOrCollege] = useState("");
  const [bio, setBio] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [isUploadingPhotos, setIsUploadingPhotos] = useState(false);
  const [hideProfilePhoto, setHideProfilePhoto] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");

  const existingProfilePhoto = flatmateProfile?.profilePhoto || meData?.profileImage || null;

  // Autofill logged-in user profile details, phone and email
  React.useEffect(() => {
    const storedUser = getStoredUserContact();
    const typed = loggedIn ? null : loadListingContact();

    setDisplayName((prev) => {
      if (prev) return prev;
      return flatmateProfile?.displayName || meData?.name || storedUser?.name || typed?.name || "";
    });

    setPhone((prev) => {
      if (prev) return prev;
      return meData?.mobileNumber || storedUser?.mobileNumber || typed?.mobile || "";
    });

    setEmail((prev) => {
      if (prev) return prev;
      return meData?.email || storedUser?.email || typed?.email || "";
    });

    if (flatmateProfile) {
      if (flatmateProfile.gender) setGender((prev) => prev || flatmateProfile.gender || "");
      if (flatmateProfile.birthYear) setBirthYear((prev) => prev || String(flatmateProfile.birthYear));
      if (flatmateProfile.occupation) setOccupation((prev) => prev || flatmateProfile.occupation || "");
      if (flatmateProfile.companyOrCollege) setCompanyOrCollege((prev) => prev || flatmateProfile.companyOrCollege || "");
      if (flatmateProfile.bio) setBio((prev) => prev || flatmateProfile.bio || "");
      if (flatmateProfile.cleanlinessLevel) setCleanlinessLevel((prev) => prev || flatmateProfile.cleanlinessLevel || 4);
      if (flatmateProfile.workMode) setWorkMode((prev) => prev || flatmateProfile.workMode || "Hybrid");
      if (flatmateProfile.sleepSchedule) setSleepSchedule((prev) => prev || flatmateProfile.sleepSchedule || "Flexible");
      if (flatmateProfile.diet) setPreferredDiet((prev) => (prev === "Any Diet" ? flatmateProfile.diet || "Any Diet" : prev));
    }

    const userPhoto = flatmateProfile?.profilePhoto || meData?.profileImage || null;
    if (userPhoto && mode !== "HAVE_ROOM" && !hideProfilePhoto) {
      setPhotos((prev) => (prev.length === 0 ? [userPhoto] : prev));
    }
    // Room listings show room photos only: drop the profile picture a seeker listing put in.
    if (userPhoto && mode === "HAVE_ROOM") {
      setPhotos((prev) => (prev.includes(userPhoto) ? prev.filter((x) => x !== userPhoto) : prev));
    }
  }, [meData, flatmateProfile, mode, hideProfilePhoto, loggedIn]);

  // ---- Draft kept in the browser across the login round-trip (same pattern as /propertyListing) ----
  const draft = { mode, cityName, stateName, countryCode, locality, preferredLocalities, bhk, roomType, furnishing, rent, deposit, budgetMin, budgetMax, maintenance, availableFrom, minimumStayMonths, amenities, preferredGenders, preferredOccupations, preferredDiet, smokingAllowed, drinkingAllowed, petsAllowed, cleanlinessLevel, sleepSchedule, workMode, displayName, phone, email, birthYear, gender, occupation, companyOrCollege, bio, photos, hideProfilePhoto, title, description };
  const draftSetters: { [K in keyof typeof draft]: (v: (typeof draft)[K]) => void } = {
      mode: setMode,
      // On a city / locality page a draft without an address keeps the page's place.
      cityName: (v) => setCityName(prefill && !v ? prefill.city : v),
      stateName: (v) => setStateName(prefill && !v ? prefill.state : v),
      countryCode: setCountryCode,
      locality: (v) => setLocality(prefill && !v ? prefill.locality ?? "" : v),
      preferredLocalities: setPreferredLocalities,
      bhk: setBhk,
      roomType: setRoomType,
      furnishing: setFurnishing,
      rent: setRent,
      deposit: setDeposit,
      budgetMin: setBudgetMin,
      budgetMax: setBudgetMax,
      maintenance: setMaintenance,
      availableFrom: setAvailableFrom,
      minimumStayMonths: setMinimumStayMonths,
      amenities: setAmenities,
      preferredGenders: setPreferredGenders,
      preferredOccupations: setPreferredOccupations,
      preferredDiet: setPreferredDiet,
      smokingAllowed: setSmokingAllowed,
      drinkingAllowed: setDrinkingAllowed,
      petsAllowed: setPetsAllowed,
      cleanlinessLevel: setCleanlinessLevel,
      sleepSchedule: setSleepSchedule,
      workMode: setWorkMode,
      displayName: setDisplayName,
      phone: setPhone,
      email: setEmail,
      birthYear: setBirthYear,
      gender: setGender,
      occupation: setOccupation,
      companyOrCollege: setCompanyOrCollege,
      bio: setBio,
      photos: setPhotos,
      hideProfilePhoto: setHideProfilePhoto,
      title: setTitle,
      description: setDescription,
  };
  const { save: saveDraft, clear: clearDraft } = useBrowserDraft(
    FLATMATE_DRAFT_KEY,
    { ...draft, step },
    // Drafts from the old 4-step flow: steps 1–2 are now step 1, steps 3–4 are step 2.
    { ...draftSetters, step: (v: number) => setStep(Math.min(Math.max(1, Math.ceil((Number(v) || 1) / 2)), LAST_STEP)) },
    !onSaved, // staff-assisted mode: no browser draft
  );

  /**
   * Not logged in: keep the draft and open the signup popup here; `onSignedIn` carries on afterwards
   * (login page, coming back to this step, only if the popup can't open).
   */
  const redirectToLoginIfNeeded = (_why: string, onSignedIn?: () => void) => {
    if (getAuthToken()) return false;
    saveDraft();
    void requestListingSignup("your listing", `/login?redirect=${encodeURIComponent("/flatmates/post")}`, {
      name: displayName.trim() || undefined,
      mobile: phone || undefined,
      email: email.trim() || undefined,
      country: country.code as CountryCode,
    }).then((ok) => {
      if (ok) onSignedIn?.();
    });
    return true;
  };

  // Toggle helpers
  const toggleAmenity = (item: string) => {
    setAmenities((prev) =>
      prev.includes(item) ? prev.filter((a) => a !== item) : [...prev, item]
    );
  };

  const removePhoto = (idx: number) => {
    setPhotos((prev) => prev.filter((_, i) => i !== idx));
  };

  const uploadPhotos = async (files: FileList | null) => {
    if (!files?.length) return;
    const maxAllowed = mode === "HAVE_ROOM" ? 8 : 1;
    const remainingSlots = Math.max(0, maxAllowed - photos.length);
    const selected = imagesOnly(files).slice(0, remainingSlots);
    if (!selected.length && files.length) return;
    if (!selected.length) {
      toast.info(mode === "HAVE_ROOM" ? "Maximum 8 photos allowed" : "Maximum 1 profile picture allowed");
      return;
    }
    if (selected.some((file) => !file.type.startsWith("image/") || file.size > 10 * 1024 * 1024)) {
      toast.error("Choose image files smaller than 10 MB each");
      return;
    }
    setIsUploadingPhotos(true);
    try {
      // Kept in the browser and uploaded when the listing is posted (lib/deferredUpload).
      const subFolder = mode === "HAVE_ROOM" ? "photos" : "profiles";
      const uploaded = selected.map((file) =>
        stageUpload(file, async () => {
          const up = await gateImageForUpload(file);
          const presigned = await getPresignedUploadUrl({ fileName: up.name, contentType: up.type, category: "flatmates", subFolder }).unwrap();
          const response = await fetch(presigned.uploadUrl, { method: "PUT", headers: { "Content-Type": up.type }, body: up });
          if (!response.ok) throw new Error(`Could not upload ${file.name}`);
          return presigned.publicUrl;
        }),
      );
      setPhotos((current) => [...current, ...uploaded].slice(0, maxAllowed));
      toast.success(
        mode === "HAVE_ROOM"
          ? `${uploaded.length} photo${uploaded.length === 1 ? "" : "s"} added`
          : "Profile photo added"
      );
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Photo upload failed";
      reportPhotoError(msg);
      toast.error(msg);
    } finally {
      setIsUploadingPhotos(false);
    }
  };

  // Smart title generation
  const computedTitle = () => {
    if (title.trim()) return title.trim();
    const loc = preferredLocalities[0] || locality || cityName;
    if (mode === "HAVE_ROOM") {
      return `${roomType} in ${bhk} BHK at ${loc} for rent`;
    }
    return `Looking for ${roomType || "Room"} near ${loc} (Budget: ${sym}${budgetMax || "20k"})`;
  };

  const step1Gaps = () => {
    const g: Array<{ id: string; label: string; msg: string }> = [];
    if (!cityName) g.push({ id: "city", label: "City", msg: "Please select a city" });
    if (preferredLocalities.length === 0 && !locality) g.push({ id: "localities", label: "Localities", msg: "Please select at least one preferred locality" });
    if (mode === "HAVE_ROOM" && !rent) g.push({ id: "rent", label: "Monthly rent", msg: "Please specify the monthly rent" });
    if (mode !== "HAVE_ROOM" && !budgetMax) g.push({ id: "budgetMax", label: "Max budget", msg: "Please specify your maximum budget" });
    return g;
  };
  const missing1 = new Set(step1Tried ? step1Gaps().map((g) => g.id) : []);
  /** Wrapper classes + id for a step-1 field: red outline while it is missing after a Next press. */
  const fieldBox = (id: string, base: string) => ({ id: `fm-field-${id}`, className: cn(base, "rounded-xl", missing1.has(id) && missingRing) });
  const missingNote = (id: string) =>
    missing1.has(id) ? (
      <p className="flex items-center gap-1 px-1 text-sm font-semibold text-rose-600 dark:text-rose-400">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden /> Required
      </p>
    ) : null;

  /** Required details (all on the one page now); false when something is missing. */
  const checkRequired = (): boolean => {
    {
      // Every gap at once: each missing field is outlined in red until it is filled.
      const gaps = step1Gaps();
      if (gaps.length) {
        setStep1Tried(true);
        toast.error(gaps.length === 1 ? gaps[0].msg : `Please fill ${gaps.length} required fields: ${gaps.map((g) => g.label).join(", ")}`);
        requestAnimationFrame(() => document.getElementById(`fm-field-${gaps[0].id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }));
        return false;
      }
      if (askContact) {
        const r = checkListingContact({ name: displayName, mobile: phone, email }, country.code as CountryCode);
        if (!("ok" in r)) {
          setContactErrors(r);
          document.getElementById("listing-contact")?.scrollIntoView({ behavior: "smooth", block: "center" });
          toast.error("Please add your name, mobile number and email.");
          return false;
        }
        const key = `${r.ok}|${email.trim().toLowerCase()}`;
        if (sentContactRef.current !== key) {
          sentContactRef.current = key;
          funnel.contact(r.ok, email.trim(), displayName.trim());
        }
      }
    }
    return true;
  };
  const handleNextStep = () => {
    if (!checkRequired()) return;
    setStep((s) => Math.min(s + 1, LAST_STEP));
  };

  const handleSubmit = async () => {
    if (!checkRequired()) return;
    const cleanPhone = phone.replace(/\D/g, "").slice(-10);
    if (phone && cleanPhone.length !== 10) {
      toast.error("Please enter a valid 10-digit mobile number");
      return;
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      toast.error("Please enter a valid email address");
      return;
    }
    if (redirectToLoginIfNeeded("post your listing", () => void handleSubmit())) return;
    try {
      const finalPhotos = hideProfilePhoto
        ? []
        : mode !== "HAVE_ROOM"
        ? (photos.length > 0 ? photos : (existingProfilePhoto ? [existingProfilePhoto] : []))
        : photos;

      const finalTitle = computedTitle();
      const primaryLoc = preferredLocalities[0] || locality.trim();
      const payload: FlatmateListingInput = {
        mode,
        title: finalTitle,
        description: description.trim() || undefined,
        countryCode: country.code,
        cityName,
        stateName: stateName || undefined,
        locality: primaryLoc || undefined,
        preferredLocalities: preferredLocalities.length
          ? preferredLocalities
          : primaryLoc
          ? [primaryLoc]
          : undefined,
        bhk: mode === "HAVE_ROOM" ? bhk : undefined,
        roomType,
        furnishing,
        rent: mode === "HAVE_ROOM" ? Number(rent) : undefined,
        deposit: mode === "HAVE_ROOM" && deposit ? Number(deposit) : undefined,
        budgetMin: mode !== "HAVE_ROOM" && budgetMin ? Number(budgetMin) : undefined,
        budgetMax: mode !== "HAVE_ROOM" && budgetMax ? Number(budgetMax) : undefined,
        maintenance: maintenance ? Number(maintenance) : undefined,
        availableFrom: availableFrom ? new Date(availableFrom).toISOString() : undefined,
        minimumStayMonths: minimumStayMonths ? Number(minimumStayMonths) : undefined,
        spotsAvailable: 1,
        amenities,
        photos: finalPhotos,
        preferredGenders,
        preferredOccupations,
        preferredDiet: preferredDiet !== "Any Diet" ? preferredDiet : undefined,
        smokingAllowed,
        drinkingAllowed,
        petsAllowed,
        phone: cleanPhone || undefined,
        mobileNumber: cleanPhone || undefined,
        email: email.trim() || undefined,
        contact: {
          name: displayName.trim() || undefined,
          mobileNumber: cleanPhone || undefined,
          email: email.trim() || undefined,
        },
        profile: {
          displayName: displayName || undefined,
          // A room listing's photos are of the room, never the poster's profile picture (profile left as is).
          profilePhoto: mode === "HAVE_ROOM" ? undefined : hideProfilePhoto ? null : (finalPhotos[0] || null),
          birthYear: birthYear ? Number(birthYear) : undefined,
          gender: gender || undefined,
          occupation: occupation || undefined,
          companyOrCollege: companyOrCollege || undefined,
          bio: bio || undefined,
          diet: preferredDiet,
          cleanlinessLevel,
          sleepSchedule,
          workMode,
          hasPets: petsAllowed,
        },
      };

      const res = await createListing(payload).unwrap();
      clearDraft();
      funnel.published((res as { id?: number })?.id);

      // Update local storage user if phone/email/name changed (not for staff-assisted posts)
      if (!onSaved && typeof window !== "undefined") {
        try {
          const raw = window.localStorage.getItem(APP_CONFIG.AUTH.USER_KEY);
          if (raw) {
            const userObj = JSON.parse(raw);
            if (displayName.trim()) userObj.name = displayName.trim();
            if (cleanPhone) userObj.mobileNumber = cleanPhone;
            if (email.trim()) userObj.email = email.trim();
            window.localStorage.setItem(APP_CONFIG.AUTH.USER_KEY, JSON.stringify(userObj));
          }
        } catch {
          // ignore localStorage sync error
        }
      }

      toast.success("Flatmate listing posted successfully!", {
        description: "Your listing is now live and room seekers can connect with you directly.",
      });
      if (onSaved) onSaved(res as { id?: number; slug: string; title?: string });
      else router.push(flatmatePath(res));
    } catch (err: any) {
      const msg = saveErrorMessage(err, "Failed to publish listing. Please check required fields.");
      funnel.publishError(msg);
      if (isCreditGateError((err as { data?: unknown })?.data)) return; // verify popup / buy-credits message already shown
      if (!isPhotoUploadMessage(msg)) toast.error(msg);
    }
  };

  return (
    <div data-listing-form className="mx-auto max-w-4xl py-1 sm:py-6">
      {/* Step Indicator: compact "Step x of 4" + bar on mobile, full stepper from sm */}
      {LAST_STEP > 1 && (() => {
        const STEP_LABELS = ["Listing & Location", "Details & Publish"];
        return (
          <div className="mb-5 rounded-2xl sm:mb-8 border border-slate-200/80 bg-white/80 p-4 shadow-sm backdrop-blur dark:border-slate-800 dark:bg-slate-900/80">
            <div className="sm:hidden">
              {/* Mobile back lives here (app-style header), not next to Continue. */}
              <div className="flex items-center gap-2">
                {step > 1 && (
                  <button
                    type="button"
                    onClick={() => setStep((s) => s - 1)}
                    disabled={isSubmitting}
                    aria-label={`Back to ${STEP_LABELS[step - 2]}`}
                    className="-ml-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-slate-700 hover:bg-slate-100 active:scale-95 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <ArrowLeft className="h-5 w-5" />
                  </button>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-slate-900 dark:text-white">{STEP_LABELS[step - 1]}</p>
                  <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">Step {step} of {STEP_LABELS.length}</p>
                </div>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div className="h-full rounded-full bg-gradient-to-r from-rose-500 to-orange-400 transition-all duration-500" style={{ width: `${(step / STEP_LABELS.length) * 100}%` }} />
              </div>
            </div>
            <div className="hidden items-center justify-between sm:flex">
              {STEP_LABELS.map((label, i) => {
                const num = i + 1;
                const isActive = step === num;
                const isCompleted = step > num;
                return (
                  <div key={num} className="flex flex-1 items-center last:flex-none">
                    <div className="flex flex-col items-center">
                      <div
                        className={`flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold transition-all ${
                          isActive
                            ? "bg-gradient-to-br from-rose-500 to-orange-400 text-white shadow-lg shadow-rose-500/30 ring-4 ring-rose-100 dark:ring-rose-950"
                            : isCompleted
                            ? "bg-emerald-500 text-white"
                            : "bg-slate-100 text-slate-500 dark:bg-slate-800"
                        }`}
                      >
                        {isCompleted ? <Check className="h-4 w-4" /> : num}
                      </div>
                      <span className={`mt-1.5 whitespace-nowrap text-[11px] font-semibold ${isActive ? "text-rose-600 dark:text-rose-400" : "text-slate-500"}`}>
                        {label}
                      </span>
                    </div>
                    {num < STEP_LABELS.length && <div className={`mx-2 mb-5 h-1 flex-1 rounded-full ${step > num ? "bg-emerald-500" : "bg-slate-200 dark:bg-slate-800"}`} />}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}

      {/* Listing intent: two compact choices, no descriptions. */}
      {step === 1 && (
        <div className="mb-4 space-y-2.5">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">What are you looking to do?</h2>
          <div role="radiogroup" className="grid grid-cols-2 gap-2.5 sm:gap-3">
            {([
              { value: "HAVE_ROOM", icon: Home, title: "I have a room to share", ic: "from-emerald-400 to-teal-500" },
              { value: "NEED_ROOM", icon: Search, title: "I need a room / flat", ic: "from-rose-500 to-pink-500" },
            ] as const).map((o) => {
              const selected = mode === o.value;
              const Icon = o.icon;
              return (
                <button
                  key={o.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setMode(o.value)}
                  className={`flex min-w-0 items-center gap-2.5 rounded-2xl border-2 p-2.5 text-left transition sm:gap-3 sm:p-3 ${
                    selected
                      ? "border-emerald-600 bg-emerald-50/60 dark:bg-emerald-950/20"
                      : "border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900"
                  }`}
                >
                  <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${o.ic} text-white sm:h-10 sm:w-10`}>
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="min-w-0 flex-1 text-sm font-semibold leading-tight text-slate-900 sm:text-base dark:text-white">{o.title}</span>
                  {selected ? (
                    <CheckCircle2 className="h-5 w-5 shrink-0 fill-emerald-600 text-white" />
                  ) : (
                    <span className="block h-5 w-5 shrink-0 rounded-full border-2 border-slate-300 dark:border-slate-600" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* STEP 1 (cont.): Location & Budget, below the intent choice */}
      {step === 1 && (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300 rounded-3xl border border-slate-200/90 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="space-y-1">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              {mode === "HAVE_ROOM" ? "Where is your property located?" : "Where do you want to live?"}
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1fr)_minmax(0,1.4fr)]">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Country <span className="text-rose-500">*</span>
              </label>
              <SearchableSelect
                value={country.code}
                onChange={changeCountry}
                options={COUNTRY_LIST.map((c) => ({ value: c.code, label: `${c.flag} ${c.name}` }))}
                placeholder="Select Country"
                searchPlaceholder="Search Country..."
                emptyMessage="No matching country found"
              />
              {!isDefaultCountry(country.code) && (
                <p className="text-[11px] text-slate-500">Rent and budget will be in {country.currency} ({sym}).</p>
              )}
            </div>

            <div {...fieldBox("city", "space-y-1.5")}>
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                City <span className="text-rose-500">*</span>
              </label>
              <PropertyListingCitySelector
                value={cityName}
                selectedState={stateName}
                countryCode={country.code}
                onChange={(city: CitySelection) => {
                  setCityName(city.name);
                  if (city.state) setStateName(city.state);
                  setLocality("");
                  setPreferredLocalities([]);
                }}
                placeholder={getCountryProfile(country.code).address.cityData === "full" ? "Select city (e.g. Bengaluru, Mumbai, Delhi)" : `Select city (e.g. ${country.popularCities.slice(0, 3).join(", ")})`}
                hasError={missing1.has("city")}
              />
              {missingNote("city")}
            </div>

            <div {...fieldBox("localities", "min-w-0 space-y-1.5 sm:col-span-2 lg:col-span-1")}>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Preferred Localities / Areas <span className="text-rose-500">*</span>
              </label>
              <PropertyListingLocalitySelector
                cityName={cityName}
                selectedState={stateName}
                countryCode={country.code}
                multiple={true}
                values={preferredLocalities}
                maxSelections={5}
                onValuesChange={(locs) => {
                  setPreferredLocalities(locs);
                  setLocality(locs[0] || "");
                }}
                placeholder={
                  preferredLocalities.length >= 5
                    ? "Maximum 5 localities selected"
                    : preferredLocalities.length > 0
                    ? "Add another preferred locality..."
                    : "Search & select up to 5 preferred localities"
                }
                hasError={missing1.has("localities")}
              />
              {missingNote("localities")}
            </div>
          </div>


          {/* Pricing fields */}
          <div className="border-t border-slate-100 dark:border-slate-800 pt-5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {mode === "HAVE_ROOM" ? "Rent & Security Deposit" : "Your Monthly Budget Range"}
            </h3>

            {mode === "HAVE_ROOM" ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div {...fieldBox("rent", "space-y-1.5")}>
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Monthly Rent ({sym}) <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <IndianRupee className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
                    <Input
                      type="number"
                      value={rent}
                      onChange={(e) => setRent(e.target.value)}
                      placeholder="15000"
                      className="pl-9 rounded-2xl"
                    />
                  </div>
                  {missingNote("rent")}
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Security Deposit ({sym})
                  </label>
                  <div className="relative">
                    <IndianRupee className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
                    <Input
                      type="number"
                      value={deposit}
                      onChange={(e) => setDeposit(e.target.value)}
                      placeholder="30000"
                      className="pl-9 rounded-2xl"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Maintenance / Bills ({sym}/mo)
                  </label>
                  <div className="relative">
                    <IndianRupee className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
                    <Input
                      type="number"
                      value={maintenance}
                      onChange={(e) => setMaintenance(e.target.value)}
                      placeholder="1500"
                      className="pl-9 rounded-2xl"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Min Budget ({sym})
                  </label>
                  <div className="relative">
                    <IndianRupee className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
                    <Input
                      type="number"
                      value={budgetMin}
                      onChange={(e) => setBudgetMin(e.target.value)}
                      placeholder="8000"
                      className="pl-9 rounded-2xl"
                    />
                  </div>
                </div>

                <div {...fieldBox("budgetMax", "space-y-1.5")}>
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Max Budget ({sym}) <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <IndianRupee className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
                    <Input
                      type="number"
                      value={budgetMax}
                      onChange={(e) => setBudgetMax(e.target.value)}
                      placeholder="20000"
                      className="pl-9 rounded-2xl"
                    />
                  </div>
                  {missingNote("budgetMax")}
                </div>
              </div>
            )}
          </div>

        </div>
      )}

      {/* STEP 2: Room & Property Details */}
      {step === 1 && (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300 rounded-3xl border border-slate-200/90 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="space-y-1">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              {mode === "HAVE_ROOM" ? "Room & Property Details" : "Room Preferences & Timeline"}
            </h2>
          </div>

          {/* Room type selection */}
          <div className="space-y-2">
            <p className={fl}>Room type</p>
            <Segmented options={ROOM_TYPES} value={roomType} onChange={setRoomType} cols="grid-cols-2 sm:grid-cols-4" />
          </div>

          {mode === "HAVE_ROOM" && (
            <div className="space-y-2">
              <p className={fl}>Flat size</p>
              <Segmented options={BHK_OPTIONS} value={bhk} onChange={setBhk} render={(v) => `${v} BHK`} cols="grid-cols-5" />
            </div>
          )}

          <div className="space-y-2">
            <p className={fl}>Furnishing</p>
            <Segmented options={FURNISHING_OPTIONS} value={furnishing} onChange={setFurnishing} cols="grid-cols-3" />
          </div>

          {/* Available From & Minimum Stay */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <p className={fl}>Available from</p>
              <div className="relative">
                <Calendar className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
                <Input
                  type="date"
                  value={availableFrom}
                  onChange={(e) => setAvailableFrom(e.target.value)}
                  className="h-11 pl-9 rounded-xl"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <p className={fl}>Minimum stay</p>
              <Segmented options={["1", "3", "6", "11", "12"]} value={minimumStayMonths} onChange={setMinimumStayMonths} render={(v) => (v === "1" ? "1 mo" : `${v} mo`)} cols="grid-cols-5" />
            </div>
          </div>

          {/* Amenities checklist */}
          <div className="space-y-2 pt-1">
            <p className={fl}>{mode === "HAVE_ROOM" ? "Amenities included" : "Amenities you want"} <span className="font-normal text-slate-400">(optional)</span></p>
            <div className="flex flex-wrap gap-2">
              {AMENITY_OPTIONS.map((amenity) => (
                <Chip key={amenity} on={amenities.includes(amenity)} onClick={() => toggleAmenity(amenity)}>
                  {amenity}
                </Chip>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Photos, then the listing title and notes: right after the room details. */}
      {step === 1 && (
        <div
          className={`space-y-5 animate-in fade-in slide-in-from-bottom-2 duration-300 rounded-3xl p-6 ${
            mode === "HAVE_ROOM"
              ? "border-2 border-rose-200 bg-linear-to-br from-rose-50 via-white to-amber-50 shadow-md shadow-rose-100 dark:border-rose-900/60 dark:from-rose-950/30 dark:via-slate-900 dark:to-slate-900 dark:shadow-none"
              : "border border-slate-200/90 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900"
          }`}
        >
          <div>
            {mode === "HAVE_ROOM" && (
              <span className="mb-1.5 inline-flex items-center rounded-full bg-rose-600 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-white">
                Most important · {photos.length}/8 added
              </span>
            )}
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              {mode === "HAVE_ROOM" ? "Room photos & listing title" : "Profile photo & listing title"}
            </h2>
            {mode === "HAVE_ROOM" && (
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Rooms with clear photos get far more enquiries.</p>
            )}
          </div>
            {/* Photos */}
            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between">
                <label className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  {mode === "HAVE_ROOM" ? "Room & Flat Photos" : "Your Profile Picture (Optional)"}
                </label>
                {mode !== "HAVE_ROOM" && (
                  <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                    Optional
                  </span>
                )}
              </div>

              {mode !== "HAVE_ROOM" ? (
                /* ======================================================== */
                /* ROOM SEEKER / BUDDY-UP PROFILE IMAGE FLOW               */
                /* ======================================================== */
                <div className="space-y-3.5">
                  {(photos[0] || existingProfilePhoto) ? (
                    <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/70 space-y-3.5 shadow-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                          Profile Picture for Listing
                        </span>
                        {!hideProfilePhoto && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" /> Auto-detected from Profile
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-4">
                        {hideProfilePhoto ? (
                          <div className="relative w-20 h-24 rounded-2xl overflow-hidden border-2 border-dashed border-rose-300 bg-rose-50/60 dark:border-rose-800 dark:bg-rose-950/40 flex items-center justify-center shrink-0 shadow-inner">
                            <SeekerAvatarPlaceholder
                              displayName={displayName || "Room Seeker"}
                              gender={gender}
                              mode={mode}
                            />
                          </div>
                        ) : (
                          <div className="relative w-20 h-20 rounded-full overflow-hidden border-2 border-rose-500 shadow-md shrink-0 bg-slate-200 dark:bg-slate-800">
                            <img
                              src={photos[0] || existingProfilePhoto!}
                              alt={displayName || "Profile photo"}
                              className="w-full h-full object-cover"
                            />
                          </div>
                        )}

                        <div className="space-y-1 flex-1 min-w-0">
                          <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {hideProfilePhoto
                              ? "Illustrated Persona Mode Active"
                              : (displayName || "Your Account Photo")}
                          </p>
                          <p className="text-[13px] text-slate-500 dark:text-slate-400 leading-snug">
                            {hideProfilePhoto
                              ? "Your real photo will be hidden. Your listing will showcase an eye-catching illustrated character persona."
                              : "This photo will appear on your seeker card and public profile for interested roommates."}
                          </p>

                          {!hideProfilePhoto && (
                            <div className="flex items-center gap-2.5 pt-1">
                              <label className="cursor-pointer text-[11px] font-bold text-rose-600 hover:text-rose-700 hover:underline">
                                <span>Change photo</span>
                                <input
                                  type="file"
                                  accept="image/jpeg,image/png,image/webp"
                                  className="sr-only"
                                  onChange={(e) => void uploadPhotos(e.target.files)}
                                />
                              </label>
                              <span className="text-slate-300 dark:text-slate-700">•</span>
                              <button
                                type="button"
                                onClick={() => {
                                  setPhotos([]);
                                  setHideProfilePhoto(true);
                                }}
                                className="text-[11px] font-medium text-slate-500 hover:text-rose-600 transition"
                              >
                                Remove photo
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Checkbox: Don't show profile photo in listing */}
                      <label className="flex items-start gap-3 p-3 rounded-xl border border-slate-200/90 bg-white dark:border-slate-800 dark:bg-slate-900 cursor-pointer select-none transition hover:border-rose-300 dark:hover:border-rose-900/60 shadow-xs">
                        <input
                          type="checkbox"
                          checked={hideProfilePhoto}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setHideProfilePhoto(checked);
                            if (checked) {
                              setPhotos([]);
                            } else if (existingProfilePhoto) {
                              setPhotos([existingProfilePhoto]);
                            }
                          }}
                          className="mt-0.5 w-4 h-4 rounded text-rose-600 focus:ring-rose-500 border-slate-300 dark:border-slate-700"
                        />
                        <div className="text-xs space-y-0.5">
                          <span className="font-bold text-slate-900 dark:text-slate-100 block">
                            Don&apos;t show profile image in listing
                          </span>
                          <span className="text-[13px] text-slate-500 dark:text-slate-400 block leading-tight">
                            Check this to keep your photo private and display a modern illustrated avatar on your card instead.
                          </span>
                        </div>
                      </label>
                    </div>
                  ) : (
                    /* User has no photo yet */
                    <div className="space-y-3">
                      <div className="flex items-start gap-2.5 rounded-xl bg-sky-50/80 p-3 text-xs text-sky-900 dark:bg-sky-950/40 dark:text-sky-300 border border-sky-200 dark:border-sky-900/40">
                        <Info className="w-4 h-4 mt-0.5 shrink-0 text-sky-600 dark:text-sky-400" />
                        <span>
                          <strong>Searching for a room?</strong> Flat photos are not required. You can optionally upload your profile photo, or skip and we&apos;ll automatically assign an illustrated character avatar.
                        </span>
                      </div>

                      <label className={`flex min-h-24 cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-4 py-5 text-center transition hover:border-rose-400 hover:bg-rose-50/40 dark:border-slate-700 dark:bg-slate-800/50 ${isUploadingPhotos ? "pointer-events-none opacity-70" : ""}`}>
                        {isUploadingPhotos ? (
                          <Loader2 className="mb-2 h-6 w-6 animate-spin text-rose-500" />
                        ) : (
                          <Upload className="mb-2 h-6 w-6 text-rose-500" />
                        )}
                        <span className="text-sm font-bold text-slate-800 dark:text-slate-200">
                          {isUploadingPhotos ? "Uploading photo…" : "Upload profile picture (Optional)"}
                        </span>
                        <span className="mt-1 text-[13px] text-slate-500">
                          1 JPG, PNG or WebP image · 10 MB max · Completely optional
                        </span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="sr-only"
                          onChange={(e) => void uploadPhotos(e.target.files)}
                        />
                      </label>

                      <label className="flex items-start gap-3 p-3 rounded-xl border border-slate-200/90 bg-white dark:border-slate-800 dark:bg-slate-900 cursor-pointer select-none transition hover:border-rose-300 dark:hover:border-rose-900/60 shadow-xs">
                        <input
                          type="checkbox"
                          checked={hideProfilePhoto}
                          onChange={(e) => setHideProfilePhoto(e.target.checked)}
                          className="mt-0.5 w-4 h-4 rounded text-rose-600 focus:ring-rose-500 border-slate-300 dark:border-slate-700"
                        />
                        <div className="text-xs space-y-0.5">
                          <span className="font-bold text-slate-900 dark:text-slate-100 block">
                            Don&apos;t show profile image in listing
                          </span>
                          <span className="text-[13px] text-slate-500 dark:text-slate-400 block leading-tight">
                            Use an illustrated character persona avatar on your listing card.
                          </span>
                        </div>
                      </label>
                    </div>
                  )}
                </div>
              ) : (
                /* ======================================================== */
                /* HAVE_ROOM PROPERTY PHOTOS FLOW                           */
                /* ======================================================== */
                <div className="space-y-3">
                  <label className={`flex min-h-28 cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-rose-300 bg-white/80 px-4 py-5 text-center transition hover:border-rose-400 hover:bg-rose-50/60 dark:border-rose-800 dark:bg-slate-900/60 ${isUploadingPhotos ? "pointer-events-none opacity-70" : ""}`}>
                    {isUploadingPhotos ? (
                      <Loader2 className="mb-2 h-6 w-6 animate-spin text-rose-500" />
                    ) : (
                      <Upload className="mb-2 h-6 w-6 text-rose-500" />
                    )}
                    <span className="text-sm font-bold text-slate-800 dark:text-slate-200">
                      {isUploadingPhotos ? "Uploading photo…" : "Choose room or flat photos"}
                    </span>
                    <span className="mt-1 text-[13px] text-slate-500">
                      Up to 8 JPG, PNG or WebP images · 10 MB each
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      multiple
                      className="sr-only"
                      onChange={(e) => void uploadPhotos(e.target.files)}
                    />
                  </label>

                  {photos.length > 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                      {photos.map((url, idx) => (
                        <div
                          key={idx}
                          className="relative group rounded-2xl overflow-hidden h-28 border border-slate-200 dark:border-slate-800"
                        >
                          <img
                            src={url}
                            alt={`Room photo ${idx + 1}`}
                            className="w-full h-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() => removePhoto(idx)}
                            className="absolute top-1 right-1 p-1 rounded-full bg-slate-950/70 text-white opacity-0 group-hover:opacity-100 transition-opacity"
                            aria-label="Remove photo"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Custom title & description */}
            <div className="border-t border-slate-100 dark:border-slate-800 pt-4 space-y-3">
              <div className="space-y-1.5">
                <div className="flex justify-between items-center">
                  <label className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                    Listing Title
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setTitle(computedTitle());
                      toast.success("Reset to auto-generated title!");
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 hover:text-rose-700 hover:underline"
                  >
                    <Sparkles className="h-3 w-3" />
                    Auto-generate
                  </button>
                </div>
                <Textarea
                  value={title || computedTitle()}
                  onChange={(e) => setTitle(e.target.value)}
                  rows={2}
                  className="rounded-2xl font-medium text-sm resize-y min-h-[58px] leading-relaxed border-slate-200 dark:border-slate-700 focus-visible:ring-rose-500"
                  placeholder="e.g. Spacious Private Room with Balcony in 3 BHK Gated Society"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  Description / Additional Notes
                </label>
                <Textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Include any details about cook, maid, society rules, parking availability..."
                  rows={3}
                  className="rounded-2xl resize-none text-sm"
                />
              </div>
            </div>
        </div>
      )}

      {/* Lifestyle & roomie compatibility: on the same step as room details (2 steps in all). */}
      {step === 1 && (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300 rounded-3xl border border-slate-200/90 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="space-y-1">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              Flatmate preferences & lifestyle
            </h2>
          </div>

          <div className="space-y-2">
            <p className={fl}>Flatmate gender</p>
            <Segmented options={GENDER_OPTIONS} value={preferredGenders[0] ?? ""} onChange={(v) => setPreferredGenders([v])} cols="grid-cols-3" />
          </div>

          <div className="space-y-2">
            <p className={fl}>Flatmate occupation <span className="font-normal text-slate-400">(optional)</span></p>
            <div className="flex flex-wrap gap-2">
              {OCCUPATION_OPTIONS.map((option) => {
                const selected = preferredOccupations.includes(option);
                return (
                  <Chip key={option} on={selected} onClick={() => setPreferredOccupations((current) => (selected ? current.filter((item) => item !== option) : [...current, option]))}>
                    {option}
                  </Chip>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <p className={fl}>Food preference</p>
            <div className="flex flex-wrap gap-2">
              {DIET_OPTIONS.map((opt) => (
                <Chip key={opt} on={preferredDiet === opt} onClick={() => setPreferredDiet(opt)}>
                  {opt}
                </Chip>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <p className={`${fl} flex items-center gap-1.5`}><Laptop className="h-4 w-4 text-slate-500" /> Work mode</p>
              <Segmented options={WORK_MODE_OPTIONS} value={workMode} onChange={setWorkMode} cols="grid-cols-3" />
            </div>
            <div className="space-y-2">
              <p className={`${fl} flex items-center gap-1.5`}><Moon className="h-4 w-4 text-slate-500" /> Sleep schedule</p>
              <Segmented options={SLEEP_SCHEDULE_OPTIONS} value={sleepSchedule} onChange={setSleepSchedule} cols="grid-cols-3" />
            </div>
          </div>

          <div className="space-y-2">
            <p className={fl}>House rules</p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {(
                [
                  { label: "Smoking allowed", Icon: Cigarette, on: smokingAllowed, set: setSmokingAllowed },
                  { label: "Drinking allowed", Icon: Wine, on: drinkingAllowed, set: setDrinkingAllowed },
                  { label: "Pets allowed", Icon: PawPrint, on: petsAllowed, set: setPetsAllowed },
                ] as const
              ).map(({ label, Icon, on, set }) => (
                <label key={label} className={`flex h-12 cursor-pointer items-center justify-between gap-3 rounded-xl border px-3.5 transition ${on ? "border-emerald-300 bg-emerald-50/60 dark:border-emerald-900 dark:bg-emerald-950/30" : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950"}`}>
                  <span className="flex min-w-0 items-center gap-2 text-sm font-medium text-slate-800 dark:text-slate-200">
                    <Icon className="h-4 w-4 shrink-0 text-slate-500" />
                    <span className="truncate">{label}</span>
                  </span>
                  <Switch checked={on} onCheckedChange={(v) => set(v)} aria-label={label} />
                </label>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className={fl}>How tidy are you?</p>
              <span className="text-xs font-medium text-slate-500">1 relaxed · 5 spotless</span>
            </div>
            <Segmented options={[1, 2, 3, 4, 5]} value={cleanlinessLevel} onChange={setCleanlinessLevel} cols="grid-cols-5" />
          </div>
        </div>
      )}

      {/* Contact last, just above Publish; the rest about you is optional and folded away. */}
      {step === 1 && (
        <div className="space-y-5 animate-in fade-in slide-in-from-bottom-2 duration-300 rounded-3xl border border-slate-200/90 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          {/* The sign-up contact card carries its own "Your contact details" heading. */}
          {!askContact && <h2 className="text-xl font-bold text-slate-900 dark:text-white">Your contact details</h2>}
            {/* Contact: logged-out posters give name, mobile and email here (one card, no repeats). */}
            {askContact ? (
              <div id="fm-field-contact">
            <ListingContactCard
              value={{ name: displayName, mobile: phone, email }}
              onChange={(c) => {
                setDisplayName(c.name);
                setPhone(c.mobile);
                setEmail(c.email);
                saveListingContact(c);
                setContactErrors({});
              }}
              country={country.code as CountryCode}
              errors={contactErrors}
            />
              </div>
            ) : (
            <div className="rounded-2xl border border-rose-100 bg-rose-50/40 p-4 dark:border-rose-950/60 dark:bg-rose-950/20 space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-600 text-white shadow-xs">
                    <Phone className="h-3.5 w-3.5" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                      Contact Details (Phone &amp; Email)
                    </h3>
                    <p className="text-[13px] text-slate-500 dark:text-slate-400">
                      Pre-filled from your profile. Kept secure and only shared when a verified room seeker unlocks contact.
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 px-2 py-0.5 rounded-full">
                  <ShieldCheck className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                  Verified &amp; Private
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
                <div className="space-y-1.5">
                  <label className="text-sm font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5 text-rose-500" />
                    <span>Phone Number</span>
                    <span className="text-rose-500 font-bold">*</span>
                  </label>
                  <div className="relative">
                    <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                      <span className="text-xs font-bold text-slate-400 dark:text-slate-500">{country.phoneCode}</span>
                    </div>
                    <Input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                      placeholder="9876543210"
                      className="rounded-2xl pl-12 text-sm font-medium"
                      maxLength={10}
                    />
                  </div>
                  <p className="text-xs text-slate-500">Room seekers will call or WhatsApp on this number once unlocked.</p>
                </div>

                <div className="space-y-1.5">
                  <label className="text-sm font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    <Mail className="h-3.5 w-3.5 text-rose-500" />
                    <span>Email Address</span>
                  </label>
                  <Input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="e.g. yourname@example.com"
                    className="rounded-2xl text-sm font-medium"
                  />
                  <p className="text-xs text-slate-500">Used for email inquiries and direct notification alerts.</p>
                </div>
              </div>
            </div>
            )}

            <details className="group rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
              <summary className="cursor-pointer list-none text-sm font-semibold text-slate-800 dark:text-slate-200">
                <span className="group-open:hidden">+ Add more about you (optional)</span>
                <span className="hidden group-open:inline">More about you (optional)</span>
              </summary>
              <div className="mt-4 space-y-4">
            {/* Profile fields */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {!askContact && (
              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  Your name
                </label>
                <Input
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="e.g. Rahul S."
                  className="rounded-2xl"
                />
              </div>
              )}

              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-slate-800 dark:text-slate-200">Your Gender</label>
                <SearchableSelect
                  value={gender}
                  onChange={setGender}
                  placeholder="Prefer not to say"
                  options={[
                    { value: "Female", label: "Female" },
                    { value: "Male", label: "Male" },
                    { value: "Non-binary", label: "Non-binary" },
                    { value: "Other", label: "Self-described / Other" },
                  ]}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-slate-800 dark:text-slate-200">Birth Year</label>
                <Input type="number" inputMode="numeric" min="1940" max={new Date().getFullYear() - 18} value={birthYear} onChange={(e) => setBirthYear(e.target.value)} placeholder="e.g. 1998" className="rounded-2xl" />
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  Occupation
                </label>
                <Input
                  value={occupation}
                  onChange={(e) => setOccupation(e.target.value)}
                  placeholder="e.g. Product Designer"
                  className="rounded-2xl"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  Company / College
                </label>
                <Input
                  value={companyOrCollege}
                  onChange={(e) => setCompanyOrCollege(e.target.value)}
                  placeholder="e.g. TechCorp / IIT"
                  className="rounded-2xl"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                A bit about you (Bio / Roommate pitch)
              </label>
              <Textarea
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="I work in tech, respect private spaces, love an occasional movie night on weekends..."
                rows={2}
                className="rounded-2xl resize-none text-sm"
              />
            </div>

              </div>
            </details>
        </div>
      )}

      {step === LAST_STEP && !onSaved && (
        <CreditCostNote action="FLATMATE_POST" label="Posting this listing" what="post this listing" className="mt-6" />
      )}

      {/* Mobile: end-of-step card right under the form; the fixed bar steps aside while it is on screen. */}
      <StepEndCard
        innerRef={endRef}
        className="sm:hidden"
        step={step}
        total={LAST_STEP}
        isLast={step === LAST_STEP}
        primary={
          step < LAST_STEP
            ? { label: "Continue", onClick: handleNextStep }
            : { label: isSubmitting ? "Publishing..." : "Publish listing", onClick: handleSubmit, busy: isSubmitting, disabled: isSubmitting }
        }
      />

      {/* Navigation: one clear row. Mobile: fixed to the bottom, small "Back" + wide primary button. */}
      <div aria-hidden className="h-24 sm:hidden" />
      <div className={`${endInView ? "max-sm:pointer-events-none max-sm:translate-y-full " : ""}transition-transform duration-200 fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/80 bg-white/95 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:pb-0 backdrop-blur sm:static sm:z-auto sm:mt-8 sm:border-t sm:bg-transparent sm:px-0 sm:pt-5 sm:backdrop-blur-none dark:border-slate-800 dark:bg-slate-950/95 sm:dark:bg-transparent`}>
        <div className="flex items-center gap-3 sm:justify-between">
          {step > 1 ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => setStep((s) => s - 1)}
              disabled={isSubmitting}
              className="hidden h-10 shrink-0 rounded-full border-slate-200 px-5 sm:inline-flex dark:border-slate-800"
            >
              <ArrowLeft className="mr-2 h-4 w-4" /> Back
            </Button>
          ) : (
            <div className="hidden sm:block" />
          )}

          {step < LAST_STEP ? (
            <Button
              type="button"
              onClick={handleNextStep}
              className="h-12 flex-1 rounded-full bg-rose-600 px-8 font-semibold text-white shadow-md shadow-rose-500/20 hover:bg-rose-700 sm:h-10 sm:flex-none"
            >
              Continue <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          ) : (
            <Button
              type="button"
              onClick={handleSubmit}
              disabled={isSubmitting}
              className="h-12 flex-1 rounded-full bg-emerald-600 px-10 text-sm font-extrabold text-white shadow-lg shadow-emerald-600/30 hover:bg-emerald-700 sm:h-10 sm:flex-none"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Publishing...
                </>
              ) : (
                <>
                  <Sparkles className="mr-2 h-4 w-4" />
                  Publish listing
                </>
              )}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
