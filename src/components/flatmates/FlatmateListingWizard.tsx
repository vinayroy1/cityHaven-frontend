"use client";
import { stageUpload } from "@/lib/deferredUpload";
import { imagesOnly } from "@/lib/media/imageOnly";
import { requestListingSignup, isCreditGateError } from "@/lib/quickSignup";
import { flatmatePath } from "@/features/flatmates/paths";

import { getAuthToken } from "@/lib/auth/assistedSession";
import React, { useState } from "react";
import { useBrowserDraft } from "@/lib/hooks/useBrowserDraft";
import { useRouter } from "next/navigation";
import {
  Home,
  Search,
  Users,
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
  Plus,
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
import { NearbyLandmarksCompact, useLocalityLandmarks } from "@/components/nearby/NearbyLandmarksCompact";
import { registerBackHandler } from "@/lib/navigation/backNavigation";
import { SeekerAvatarPlaceholder } from "./SeekerAvatarPlaceholder";
import { COUNTRY_LIST, getCountry } from "@/config/countries";
import { getSelectedCountry } from "@/lib/country/countryStore";
import { SearchableSelect } from "@/components/propertyListing/SearchableSelect";
import { gateImageForUpload } from "@/lib/utils/imageCompression";
import { prefillCountryCode, type ListingPlacePrefill } from "@/lib/listingPlacePrefill";
import { CreditCostNote } from "@/components/billing/CreditCostNote";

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

const FLATMATE_DRAFT_KEY = "awasio.flatmateDraft.v1";

/** Intent -> Location & budget -> Room & lifestyle -> Preview & publish. */
const LAST_STEP = 4;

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
    setCityName(next.code === "IN" ? "Bengaluru" : next.defaultCity);
    setStateName(next.code === "IN" ? "Karnataka" : "");
    setLocality("");
    setPreferredLocalities([]);
  };
  React.useEffect(() => {
    if (prefill) return; // the page's place decides the country
    const portal = getSelectedCountry();
    if (portal !== "IN") changeCountry(portal);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [locality, setLocality] = useState(prefill?.locality ?? "");
  const [preferredLocalities, setPreferredLocalities] = useState<string[]>([]);
  // Owners offering a room get nearby landmarks for their flat's locality (saved server-side on submit).
  const landmarks = useLocalityLandmarks(preferredLocalities[0] || locality, cityName, mode === "HAVE_ROOM");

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
  const [newPhotoUrl, setNewPhotoUrl] = useState("");
  const [isUploadingPhotos, setIsUploadingPhotos] = useState(false);
  const [hideProfilePhoto, setHideProfilePhoto] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");

  const existingProfilePhoto = flatmateProfile?.profilePhoto || meData?.profileImage || null;

  // Autofill logged-in user profile details, phone and email
  React.useEffect(() => {
    const storedUser = getStoredUserContact();

    setDisplayName((prev) => {
      if (prev) return prev;
      return flatmateProfile?.displayName || meData?.name || storedUser?.name || "";
    });

    setPhone((prev) => {
      if (prev) return prev;
      return meData?.mobileNumber || storedUser?.mobileNumber || "";
    });

    setEmail((prev) => {
      if (prev) return prev;
      return meData?.email || storedUser?.email || "";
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
  }, [meData, flatmateProfile, mode, hideProfilePhoto]);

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
    // Drafts from the old 5-step flow: never restore past the last step.
    { ...draftSetters, step: (v: number) => setStep(Math.min(Math.max(1, Number(v) || 1), LAST_STEP)) },
    !onSaved, // staff-assisted mode: no browser draft
  );

  /**
   * Not logged in: keep the draft and open the signup popup here; `onSignedIn` carries on afterwards
   * (login page, coming back to this step, only if the popup can't open).
   */
  const redirectToLoginIfNeeded = (_why: string, onSignedIn?: () => void) => {
    if (getAuthToken()) return false;
    saveDraft();
    void requestListingSignup("your listing", `/login?redirect=${encodeURIComponent("/flatmates/post")}`).then((ok) => {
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

  const addPhoto = () => {
    const maxAllowed = mode === "HAVE_ROOM" ? 8 : 1;
    const trimmed = newPhotoUrl.trim();
    if (trimmed && !photos.includes(trimmed)) {
      if (mode !== "HAVE_ROOM") {
        setPhotos([trimmed]);
      } else {
        if (photos.length >= maxAllowed) {
          toast.info("Maximum 8 photos allowed");
          return;
        }
        setPhotos((prev) => [...prev, trimmed]);
      }
      setNewPhotoUrl("");
    }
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
      toast.error(error instanceof Error ? error.message : "Photo upload failed");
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
    if (mode === "NEED_ROOM") {
      return `Looking for ${roomType || "Room"} near ${loc} (Budget: ${sym}${budgetMax || "20k"})`;
    }
    return `Buddy Up: Looking to team up for a flat in ${loc}`;
  };

  const handleNextStep = () => {
    if (step === 2) {
      if (!cityName) {
        toast.error("Please select a city");
        return;
      }
      if (preferredLocalities.length === 0 && !locality) {
        toast.error("Please select at least one preferred locality");
        return;
      }
      if (mode === "HAVE_ROOM" && !rent) {
        toast.error("Please specify the monthly rent");
        return;
      }
      if (mode !== "HAVE_ROOM" && !budgetMax) {
        toast.error("Please specify your maximum budget");
        return;
      }
    }
    setStep((s) => Math.min(s + 1, LAST_STEP));
  };

  const handleSubmit = async () => {
    if (redirectToLoginIfNeeded("post your listing", () => void handleSubmit())) return;
    try {
      const cleanPhone = phone.replace(/\D/g, "").slice(-10);
      if (phone && cleanPhone.length !== 10) {
        toast.error("Please enter a valid 10-digit mobile number");
        return;
      }

      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        toast.error("Please enter a valid email address");
        return;
      }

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
          profilePhoto: hideProfilePhoto ? null : (finalPhotos[0] || null),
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
      if (isCreditGateError((err as { data?: unknown })?.data)) return; // verify popup / buy-credits message already shown
      const msg = err?.data?.message || err?.message || "Failed to publish listing. Please check required fields.";
      toast.error(msg);
    }
  };

  return (
    <div className="mx-auto max-w-4xl py-1 sm:py-6">
      {/* Step Indicator: compact "Step x of 4" + bar on mobile, full stepper from sm */}
      {(() => {
        const STEP_LABELS = ["Intent", "Location & Budget", "Room & Lifestyle", "Preview & Publish"];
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

      {/* STEP 1: Listing Intent & Mode */}
      {step === 1 && (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
          <div className="text-center space-y-2">
            <h2 className="text-xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
              What are you looking to do?
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 max-w-lg mx-auto">
              Select your goal to customize your listing flow and connect with the best matched roommates.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 pt-2 md:grid-cols-3 md:gap-4">
            {([
              {
                value: "HAVE_ROOM", icon: Home, title: "I have a room to share", badge: "Most popular",
                text: "You rent or own a flat and have a spare bedroom for a new flatmate.",
                points: ["Add room photos & rent", "Pick who fits your home"],
                on: "border-emerald-500 bg-emerald-50/60 shadow-emerald-500/15 dark:bg-emerald-950/20", ic: "from-emerald-400 to-teal-500", tick: "fill-emerald-600",
              },
              {
                value: "NEED_ROOM", icon: Search, title: "I need a room / flat", badge: null,
                text: "Looking for a private or shared room with like-minded flatmates.",
                points: ["Share budget & area", "Owners with rooms reach you"],
                on: "border-rose-500 bg-rose-50/60 shadow-rose-500/15 dark:bg-rose-950/20", ic: "from-rose-500 to-pink-500", tick: "fill-rose-600",
              },
              {
                value: "BUDDY_UP", icon: Users, title: "Buddy up (team up)", badge: null,
                text: "Team up with 1–2 people and rent an entire 2BHK or 3BHK together.",
                points: ["Find co-tenants first", "Split rent & deposit"],
                on: "border-amber-500 bg-amber-50/60 shadow-amber-500/15 dark:bg-amber-950/20", ic: "from-amber-400 to-orange-500", tick: "fill-amber-600",
              },
            ] as const).map((o) => {
              const selected = mode === o.value;
              const Icon = o.icon;
              return (
                <button
                  key={o.value}
                  type="button"
                  onClick={() => setMode(o.value)}
                  aria-pressed={selected}
                  className={`group relative flex items-start gap-4 rounded-3xl border-2 p-4 text-left transition-all sm:p-5 md:flex-col md:gap-0 ${
                    selected
                      ? `${o.on} shadow-lg md:-translate-y-1`
                      : "border-slate-200 bg-white hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
                  }`}
                >
                  {o.badge && (
                    <span className="absolute -top-2.5 left-5 rounded-full bg-slate-900 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white dark:bg-white dark:text-slate-900">
                      {o.badge}
                    </span>
                  )}
                  <div className={`relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${o.ic} text-white shadow-md md:mb-4 md:h-14 md:w-14`}>
                    <Icon className="h-6 w-6" />
                  </div>
                  <div className="min-w-0 flex-1 pr-6 md:pr-0">
                    <h3 className="text-base font-bold text-slate-900 sm:text-lg dark:text-white">{o.title}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">{o.text}</p>
                    <ul className="mt-3 hidden space-y-1.5 sm:block">
                      {o.points.map((pt) => (
                        <li key={pt} className="flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
                          <Check className="h-3.5 w-3.5 text-emerald-600" /> {pt}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="absolute right-4 top-4">
                    {selected ? (
                      <CheckCircle2 className={`h-6 w-6 text-white ${o.tick}`} />
                    ) : (
                      <span className="block h-5 w-5 rounded-full border-2 border-slate-300 dark:border-slate-600" />
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* STEP 2: Location & Budget */}
      {step === 2 && (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300 rounded-3xl border border-slate-200/90 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="space-y-1">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              {mode === "HAVE_ROOM" ? "Where is your property located?" : "Where do you want to live?"}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Target location helps roomies searching in the same neighborhood find you.
            </p>
          </div>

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
            {country.code !== "IN" && (
              <p className="text-[11px] text-slate-500">Rent and budget will be in {country.currency} ({sym}).</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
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
                placeholder={country.code === "IN" ? "Select city (e.g. Bengaluru, Mumbai, Delhi)" : `Select city (e.g. ${country.popularCities.slice(0, 3).join(", ")})`}
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Preferred Localities / Areas <span className="text-rose-500">*</span>
                </label>
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {preferredLocalities.length}/5 selected
                </span>
              </div>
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
              />
            </div>
          </div>

          {mode === "HAVE_ROOM" && <NearbyLandmarksCompact data={landmarks.data} loading={landmarks.loading} />}

          {/* Pricing fields */}
          <div className="border-t border-slate-100 dark:border-slate-800 pt-5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {mode === "HAVE_ROOM" ? "Rent & Security Deposit" : "Your Monthly Budget Range"}
            </h3>

            {mode === "HAVE_ROOM" ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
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

                <div className="space-y-1.5">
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
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* STEP 3: Room & Property Details */}
      {step === 3 && (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300 rounded-3xl border border-slate-200/90 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="space-y-1">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              {mode === "HAVE_ROOM" ? "Room & Property Details" : "Room Preferences & Timeline"}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {mode === "HAVE_ROOM"
                ? "Specify the room type, flat size, and amenities available."
                : "Specify your preferred room type, furnishing preference, and move-in timeline."}
            </p>
          </div>

          {/* Room type selection */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Room Type
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {ROOM_TYPES.map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setRoomType(type)}
                  className={`p-3 rounded-2xl border text-xs font-bold transition-all text-center ${
                    roomType === type
                      ? "border-rose-500 bg-rose-50/50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 shadow-sm"
                      : "border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300"
                  }`}
                >
                  {type}
                </button>
              ))}
            </div>
          </div>

          {/* BHK Configuration */}
          {mode === "HAVE_ROOM" && (
            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Flat Configuration (BHK)
              </label>
              <div className="flex gap-2">
                {BHK_OPTIONS.map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setBhk(val)}
                    className={`h-11 w-14 rounded-2xl border text-sm font-bold transition-all ${
                      bhk === val
                        ? "border-rose-500 bg-rose-600 text-white shadow-md shadow-rose-500/20"
                        : "border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300"
                    }`}
                  >
                    {val} BHK
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Furnishing */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Furnishing Level
            </label>
            <div className="grid grid-cols-3 gap-2.5">
              {FURNISHING_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setFurnishing(opt)}
                  className={`p-3 rounded-2xl border text-xs font-bold transition-all text-center ${
                    furnishing === opt
                      ? "border-rose-500 bg-rose-50/50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 shadow-sm"
                      : "border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300"
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>

          {/* Available From & Minimum Stay */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Available From Date
              </label>
              <div className="relative">
                <Calendar className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
                <Input
                  type="date"
                  value={availableFrom}
                  onChange={(e) => setAvailableFrom(e.target.value)}
                  className="pl-9 rounded-2xl"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Minimum Stay (Months)
              </label>
              <Input
                type="number"
                value={minimumStayMonths}
                onChange={(e) => setMinimumStayMonths(e.target.value)}
                placeholder="6"
                className="rounded-2xl"
              />
            </div>
          </div>

          {/* Amenities checklist */}
          <div className="space-y-2 pt-2">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              {mode === "HAVE_ROOM" ? "Key Amenities Included" : "Desired Amenities (Optional)"}
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {AMENITY_OPTIONS.map((amenity) => {
                const isSelected = amenities.includes(amenity);
                return (
                  <button
                    key={amenity}
                    type="button"
                    onClick={() => toggleAmenity(amenity)}
                    className={`flex items-center gap-2 p-2.5 rounded-2xl border text-xs font-medium text-left transition-all ${
                      isSelected
                        ? "border-rose-400 bg-rose-50/50 text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300"
                        : "border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400"
                    }`}
                  >
                    <div
                      className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 text-white ${
                        isSelected ? "bg-rose-600" : "border border-slate-300 dark:border-slate-700"
                      }`}
                    >
                      {isSelected && <Check className="w-2.5 h-2.5" />}
                    </div>
                    <span className="line-clamp-1">{amenity}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Lifestyle & roomie compatibility: on the same step as room details (4 steps in all). */}
      {step === 3 && (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300 rounded-3xl border border-slate-200/90 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 text-xs font-semibold w-fit">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Lifestyle Matching Engine</span>
            </div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              Roommate Preferences & Lifestyle
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Top roomie platforms match people based on lifestyle habits. Set your preferences for zero-friction living.
            </p>
          </div>

          {/* Gender Preference */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Preferred Gender of Flatmate
            </label>
            <div className="grid grid-cols-3 gap-2.5">
              {GENDER_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setPreferredGenders([opt])}
                  className={`p-3 rounded-2xl border text-xs font-bold transition-all ${
                    preferredGenders.includes(opt)
                      ? "border-rose-500 bg-rose-50/50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 shadow-sm"
                      : "border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300"
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>

          {/* Dietary Preference */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Preferred Occupation <span className="font-normal text-slate-400">(optional)</span></label>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {OCCUPATION_OPTIONS.map((option) => {
                const selected = preferredOccupations.includes(option);
                return (
                  <button key={option} type="button" onClick={() => setPreferredOccupations((current) => selected ? current.filter((item) => item !== option) : [...current, option])} className={`rounded-xl border p-2.5 text-xs font-semibold transition ${selected ? "border-rose-600 bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 font-bold" : "border-slate-200 text-slate-600 dark:border-slate-800 dark:text-slate-400"}`}>
                    {option}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dietary Preference */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Dietary Preference
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {DIET_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setPreferredDiet(opt)}
                  className={`p-2.5 rounded-2xl border text-xs font-bold transition-all text-center ${
                    preferredDiet === opt
                      ? "border-emerald-500 bg-emerald-50/50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 shadow-sm"
                      : "border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300"
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>

          {/* Work Mode & Sleep Schedule */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <Laptop className="w-3.5 h-3.5 text-slate-500" /> Work Mode
              </label>
              <div className="grid grid-cols-3 gap-2">
                {WORK_MODE_OPTIONS.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setWorkMode(opt)}
                    className={`p-2 rounded-xl border text-xs font-medium transition-all ${
                      workMode === opt
                        ? "border-rose-600 bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 font-bold"
                        : "border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400"
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <Moon className="w-3.5 h-3.5 text-slate-500" /> Sleep Schedule
              </label>
              <div className="grid grid-cols-3 gap-2">
                {SLEEP_SCHEDULE_OPTIONS.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setSleepSchedule(opt)}
                    className={`p-2 rounded-2xl border text-xs font-medium transition-all ${
                      sleepSchedule === opt
                        ? "border-purple-500 bg-purple-50 text-purple-700 dark:bg-purple-950/40 dark:text-purple-300 font-bold"
                        : "border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400"
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Habits & House Rules Toggles */}
          <div className="space-y-3 pt-2">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              House Rules & Habits
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Smoking */}
              <div className="flex items-center justify-between p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <Cigarette className="w-4 h-4 text-slate-500" />
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Smoking Allowed
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSmokingAllowed(!smokingAllowed)}
                  className={`w-11 h-6 rounded-full transition-colors flex items-center px-1 ${
                    smokingAllowed ? "bg-rose-600 justify-end" : "bg-slate-300 dark:bg-slate-700 justify-start"
                  }`}
                >
                  <div className="w-4 h-4 rounded-full bg-white shadow-sm" />
                </button>
              </div>

              {/* Drinking */}
              <div className="flex items-center justify-between p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <Wine className="w-4 h-4 text-slate-500" />
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Drinking Allowed
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setDrinkingAllowed(!drinkingAllowed)}
                  className={`w-11 h-6 rounded-full transition-colors flex items-center px-1 ${
                    drinkingAllowed ? "bg-rose-600 justify-end" : "bg-slate-300 dark:bg-slate-700 justify-start"
                  }`}
                >
                  <div className="w-4 h-4 rounded-full bg-white shadow-sm" />
                </button>
              </div>

              {/* Pets */}
              <div className="flex items-center justify-between p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <PawPrint className="w-4 h-4 text-slate-500" />
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Pet Friendly
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setPetsAllowed(!petsAllowed)}
                  className={`w-11 h-6 rounded-full transition-colors flex items-center px-1 ${
                    petsAllowed ? "bg-emerald-600 justify-end" : "bg-slate-300 dark:bg-slate-700 justify-start"
                  }`}
                >
                  <div className="w-4 h-4 rounded-full bg-white shadow-sm" />
                </button>
              </div>
            </div>
          </div>

          {/* Cleanliness Level */}
          <div className="space-y-2 pt-2">
            <div className="flex justify-between items-center text-xs">
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                Cleanliness Level (1 = Relaxed, 5 = Spotless)
              </span>
              <span className="font-bold text-rose-600">{cleanlinessLevel} / 5</span>
            </div>
            <div className="flex gap-2">
              {[1, 2, 3, 4, 5].map((level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => setCleanlinessLevel(level)}
                  className={`flex-1 h-9 rounded-2xl border text-xs font-bold transition-all ${
                    cleanlinessLevel === level
                      ? "border-rose-500 bg-rose-600 text-white shadow-sm"
                      : "border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800"
                  }`}
                >
                  {level}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* STEP 5: Photos & Preview & Publish */}
      {step === 4 && (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
          <div className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-5">
            <div className="space-y-1">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                {mode === "HAVE_ROOM" ? "About You & Room Photos" : "About You & Profile Photo"}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {mode === "HAVE_ROOM"
                  ? "A clear profile and recent room photos help prospective flatmates get an accurate view of your space."
                  : "Tell potential flatmates a little about yourself. Since you are searching for a room or flat, flat photos are not needed — you can optionally add a profile picture."}
              </p>
            </div>

            {/* Contact Details (Phone & Email) */}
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
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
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
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5 text-rose-500" />
                    <span>Phone Number</span>
                    <span className="text-rose-500 font-bold">*</span>
                  </label>
                  <div className="relative">
                    <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                      <span className="text-xs font-bold text-slate-400 dark:text-slate-500">+91</span>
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
                  <p className="text-[10px] text-slate-400">Room seekers will call or WhatsApp on this number once unlocked.</p>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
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
                  <p className="text-[10px] text-slate-400">Used for email inquiries and direct notification alerts.</p>
                </div>
              </div>
            </div>

            {/* Profile fields */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Your Name / Display Name
                </label>
                <Input
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="e.g. Rahul S."
                  className="rounded-2xl"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Your Gender</label>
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
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Birth Year</label>
                <Input type="number" inputMode="numeric" min="1940" max={new Date().getFullYear() - 18} value={birthYear} onChange={(e) => setBirthYear(e.target.value)} placeholder="e.g. 1998" className="rounded-2xl" />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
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
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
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
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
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

            {/* Photos */}
            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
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
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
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
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 block leading-tight">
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
                        <span className="mt-1 text-[11px] text-slate-500">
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
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 block leading-tight">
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
                  <label className={`flex min-h-28 cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-4 py-5 text-center transition hover:border-rose-400 hover:bg-rose-50/40 dark:border-slate-700 dark:bg-slate-800/50 ${isUploadingPhotos ? "pointer-events-none opacity-70" : ""}`}>
                    {isUploadingPhotos ? (
                      <Loader2 className="mb-2 h-6 w-6 animate-spin text-rose-500" />
                    ) : (
                      <Upload className="mb-2 h-6 w-6 text-rose-500" />
                    )}
                    <span className="text-sm font-bold text-slate-800 dark:text-slate-200">
                      {isUploadingPhotos ? "Uploading photo…" : "Choose room or flat photos"}
                    </span>
                    <span className="mt-1 text-[11px] text-slate-500">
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

                  <details className="rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-800">
                    <summary className="cursor-pointer text-[11px] font-semibold text-slate-500">
                      Or add an image URL
                    </summary>
                    <div className="mt-2 flex gap-2">
                      <Input
                        value={newPhotoUrl}
                        onChange={(e) => setNewPhotoUrl(e.target.value)}
                        placeholder="Paste photo URL (https://...)"
                        className="rounded-2xl text-sm"
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            addPhoto();
                          }
                        }}
                      />
                      <Button type="button" onClick={addPhoto} className="rounded-2xl shrink-0">
                        <Plus className="w-4 h-4 mr-1" /> Add Photo
                      </Button>
                    </div>
                  </details>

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
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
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
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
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

          {/* Quick Review Box */}
          <div className="rounded-3xl border border-emerald-200 bg-emerald-50/50 dark:border-emerald-900/50 dark:bg-emerald-950/20 p-5 flex items-start gap-4">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500 text-white flex items-center justify-center shrink-0 shadow-md">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="space-y-1 text-xs">
              <h4 className="font-bold text-slate-900 dark:text-white text-sm">
                Ready to find verified flatmates?
              </h4>
              <p className="text-slate-600 dark:text-slate-400">
                Your listing will be published immediately on Awasio&apos;s Roomie network. Seekers can send you introduction notes and direct contact requests with no brokerage fees.
              </p>
            </div>
          </div>
        </div>
      )}

      {step === LAST_STEP && !onSaved && (
        <CreditCostNote action="FLATMATE_POST" label="Posting this listing" what="post this listing" className="mt-6" />
      )}

      {/* Navigation: one clear row. Mobile: fixed to the bottom, small "Back" + wide primary button. */}
      <div aria-hidden className="h-24 sm:hidden" />
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/80 bg-white/95 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:pb-0 backdrop-blur sm:static sm:z-auto sm:mt-8 sm:border-t sm:bg-transparent sm:px-0 sm:pt-5 sm:backdrop-blur-none dark:border-slate-800 dark:bg-slate-950/95 sm:dark:bg-transparent">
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
