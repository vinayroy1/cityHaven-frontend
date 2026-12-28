"use client";
import { useCountryCode, usePhoneExample } from "@/lib/country/useCountry";
import { getCountry } from "@/config/countries";
import { reportPhotoError, useListingFunnel } from "@/lib/listingFunnel";
import { agentPath } from "@/features/advisors/paths";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  AlertTriangle,
  ArrowRight,
  Building2,
  Camera,
  CheckCircle2,
  Crown,
  Globe2,
  Loader2,
  MapPin,
  Phone,
  Save,
  Send,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  User,
  X,
  Zap,
} from "lucide-react";
import { cn } from "@/components/ui/utils";
import { missingRing } from "@/components/propertyListing/showMissing";
import { HeaderNav } from "@/app/homePage/components/HeaderNav";
import { BackButton } from "@/components/common/BackButton";
import { PageBreadcrumbs } from "@/components/common/PageBreadcrumbs";
import { useAuthed } from "@/lib/hooks/useAuthed";
import {
  DEFAULT_PROFILE,
  getAgentProfile,
  getCurrentAgentId,
  saveAgentProfile,
  setCurrentAgentId,
  submitAgentForVerification,
  updateAgentSubscription,
  type AgentProfileData,
} from "@/lib/services/agentProfile";
import type { AgentSubscriptionTier } from "@/data/agents";
import { CitySelectorDropdown } from "@/components/search/CitySelectorDropdown";
import { AdvisorLocalitySelector } from "./components/AdvisorLocalitySelector";
import {
  useCreateAdvisorProfileMutation,
  useGetMyAdvisorProfileQuery,
  useUpdateMyAdvisorProfileMutation,
  type CreateAdvisorInput,
} from "@/features/advisors/api";
import {
  useGetCreditPlatformConfigQuery,
  useGetMyCreditsQuery,
  useGetMyPromotionsQuery,
  useActivateCreditPromotionMutation,
} from "@/features/contactVerify/api";
import { CreditWalletModal } from "@/components/billing/CreditWalletModal";
import { chip, fieldLabel, helpText, inputBase, panel, sectionCard } from "@/components/propertyListing/theme";
import { prefillCountryCode, type ListingPlacePrefill } from "@/lib/listingPlacePrefill";
import { isCreditGateError, needsAccountToPost, requestListingSignup } from "@/lib/quickSignup";
import { getAuthToken } from "@/lib/auth/assistedSession";
import { accountMobile, getStoredUserContact } from "@/lib/auth/storedUser";
import { loginUrlForCurrentPage } from "@/lib/auth/loginRedirect";
import { DISPLAY_LOCALE } from "@/lib/locale";

const CITIES = ["Delhi", "Gurugram", "Noida", "Mumbai", "Bengaluru", "Pune", "Hyderabad"];

const AVAILABLE_SERVICES = [
  "Private site walkthroughs",
  "Price negotiation",
  "Title & document check",
  "Home loan assistance",
  "Registry & stamp duty support",
  "Investment portfolio advisory",
];

const ALL_LANGUAGES = ["English", "Hindi", "Punjabi", "Marathi", "Kannada", "Telugu", "Tamil", "Bengali"];

const SAMPLE_AVATARS = [
  { label: "Male Professional 1", url: "https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=600&q=80" },
  { label: "Female Professional 1", url: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=600&q=80" },
  { label: "Male Professional 2", url: "https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=600&q=80" },
  { label: "Female Professional 2", url: "https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=600&q=80" },
];

/**
 * Advisor (agent) profile editor. Used by /dashboard/advisor-profile and, embedded without the
 * site header, by the admin "create listing on behalf of owner" hub.
 */
/** A new advisor starts with an empty form, never the demo profile. */
const BLANK_PROFILE: AgentProfileData = {
  ...DEFAULT_PROFILE,
  name: "",
  role: "",
  agency: "",
  reraId: "",
  reraRegistered: false,
  reraState: "",
  reraDocumentName: undefined,
  avatar: "",
  coverImage: undefined,
  city: "",
  area: "",
  experienceYears: 0,
  phone: "",
  email: "",
  services: [],
  languages: ["English", "Hindi"],
  bio: "",
  responseTime: "< 30 mins",
  status: "DRAFT",
  verifiedAt: undefined,
  activeListingsCount: 0,
  toursCount: "",
  subscriptionTier: DEFAULT_PROFILE.subscriptionTier,
  isHomepageFeatured: false,
  featuredUntil: undefined,
};
// The untouched demo profile (id "aarav-kapoor", name "Aarav Kapoor") means "nothing saved yet": start blank.
// A new advisor's own edits are stored under the same id until the first save gives it a real one, so the
// name check keeps those edits (saving fires "awasio:agent-profile-updated", which re-reads them).
const startProfile = (p: AgentProfileData) => (p.id === DEFAULT_PROFILE.id && p.name === DEFAULT_PROFILE.name ? BLANK_PROFILE : p);

/**
 * `publicPage`: the advisor listing page at /become-property-advisor (no dashboard, no login needed to
 * start; saving asks the visitor to sign up). The dashboard page uses the same editor to manage it.
 */
export function AdvisorProfileEditor({
  embedded = false,
  publicPage = false,
  prefill,
}: {
  embedded?: boolean;
  publicPage?: boolean;
  /** City / locality page: a new profile starts in this city and area. */
  prefill?: ListingPlacePrefill;
} = {}) {
  const phoneExample = usePhoneExample();
  const selectedCountry = useCountryCode();
  const authed = useAuthed();
  // Funnel tracking on the public /become-property-advisor form only (not the dashboard editor).
  const funnel = useListingFunnel("advisor", { disabled: !publicPage });
  const { data: serverAdvisor, isSuccess: hasServerAdvisor } = useGetMyAdvisorProfileQuery(undefined, { skip: !authed });
  // Country of the profile: the saved one, else the city page's, else the site's selected country (its cities are offered).
  const advisorCountry = serverAdvisor?.countryCode ?? (prefill ? prefillCountryCode(prefill) : selectedCountry);
  const rera = getCountry(advisorCountry).hasRera;
  const licenceQuestion = rera ? "Are you RERA registered?" : "Are you a licensed property agent?";
  const [createAdvisor, { isLoading: isCreating }] = useCreateAdvisorProfileMutation();
  const [updateAdvisor, { isLoading: isUpdating }] = useUpdateMyAdvisorProfileMutation();
  const isSavingRemote = isCreating || isUpdating;
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hydratedAdvisorIdRef = useRef<string | null>(null);
  const [profile, setProfile] = useState<AgentProfileData>(BLANK_PROFILE);
  const [triedSave, setTriedSave] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"profile" | "boost">("profile");
  const [isProcessingPhoto, setIsProcessingPhoto] = useState(false);
  const [creditModalOpen, setCreditModalOpen] = useState(false);

  const { data: creditsData, refetch: refetchCredits } = useGetMyCreditsQuery(undefined, { skip: !authed });
  const { data: configData } = useGetCreditPlatformConfigQuery();
  const { data: promotionsData, refetch: refetchPromotions } = useGetMyPromotionsQuery(undefined, { skip: !authed });
  const [activatePromotion, { isLoading: isActivating }] = useActivateCreditPromotionMutation();

  const myCredits = creditsData?.data?.credits ?? 0;
  const configuredActions = (configData?.data?.actions ?? []).filter(
    (a) => a.isEnabled && a.key.startsWith("ADVISOR_BOOST_")
  );

  const fallbackActions = [
    { key: "ADVISOR_BOOST_7", durationDays: 7, creditAmount: 75, label: "7-Day City Spotlight" },
    { key: "ADVISOR_BOOST_15", durationDays: 15, creditAmount: 130, label: "15-Day City Spotlight" },
  ];

  const advisorBoostActions = configuredActions.length > 0 ? configuredActions : fallbackActions;

  // Check if current advisor has an active boost
  const activeAdvisorPromotion = (promotionsData?.data ?? []).find(
    (p) =>
      p.targetType === "ADVISOR" &&
      p.isActive !== false &&
      (serverAdvisor?.id ? Number(p.targetId) === Number(serverAdvisor.id) : true) &&
      new Date(p.endsAt) > new Date()
  );

  const daysRemaining = activeAdvisorPromotion
    ? Math.max(1, Math.ceil((new Date(activeAdvisorPromotion.endsAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
    : 0;

  const libraryInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    // A new profile on a city / locality page starts in that place.
    const start = () => {
      const p = startProfile(getAgentProfile());
      return p === BLANK_PROFILE && prefill ? { ...p, city: prefill.city, area: prefill.locality ?? "" } : p;
    };
    setProfile(start());

    const handleUpdate = () => {
      setProfile(start());
    };
    window.addEventListener("awasio:agent-profile-updated", handleUpdate);
    return () => window.removeEventListener("awasio:agent-profile-updated", handleUpdate);
  }, [prefill]);

  // Hydrate the form from the user's own backend advisor profile (source of truth).
  useEffect(() => {
    if (!hasServerAdvisor || !serverAdvisor?.id) return;
    const sa = serverAdvisor as typeof serverAdvisor & Record<string, unknown>;
    const id = String(sa.id);
    // Hydrate once per advisor so refetches after a save never clobber in-progress edits.
    if (hydratedAdvisorIdRef.current === id) return;
    hydratedAdvisorIdRef.current = id;
    const local = getAgentProfile(id);
    const fromServer: Partial<AgentProfileData> = {
      id,
      name: sa.name || local.name,
      role: (sa.title as string) || local.role,
      agency: (sa.agency as string) ?? "",
      reraId: (sa.reraId as string) ?? "",
      reraRegistered: sa.reraRegistered === true,
      // Locally-uploaded headshots (data URLs) are not sent to the API yet; keep them.
      avatar: local.avatar?.startsWith("data:") ? local.avatar : (sa.avatar as string) || local.avatar,
      city: sa.city || local.city,
      area: sa.area || local.area,
      experienceYears: Number(sa.experienceYears ?? local.experienceYears) || 0,
      phone: (sa.phone as string) ?? "",
      email: (sa.email as string) ?? "",
      services: Array.isArray(sa.services) ? sa.services : local.services,
      languages: Array.isArray(sa.languages) ? sa.languages : local.languages,
      bio: (sa.bio as string) ?? "",
      responseTime: (sa.responseTimeText as string) || local.responseTime,
      status: sa.reraVerified ? "VERIFIED" : local.status === "VERIFIED" ? "DRAFT" : local.status,
    };
    if (getCurrentAgentId() !== id) setCurrentAgentId(id);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- syncing external server data into the editable form
    setProfile(saveAgentProfile({ ...fromServer, id }));
  }, [hasServerAdvisor, serverAdvisor]);

  const showToast = (msg: string) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToastMessage(msg);
    toastTimerRef.current = setTimeout(() => setToastMessage(null), 3500);
  };

  const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      showToast("Please select a valid image file (PNG, JPG, WEBP)");
      return;
    }

    setIsProcessingPhoto(true);

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new window.Image();
      img.onload = () => {
        // Optimize / compress to max 600px width/height for fast loading & smooth storage
        const maxDimension = 600;
        let width = img.width;
        let height = img.height;
        if (width > height) {
          if (width > maxDimension) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          }
        } else {
          if (height > maxDimension) {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const dataUrl = canvas.toDataURL("image/jpeg", 0.88);
          handleFieldChange("avatar", dataUrl);
          showToast("Profile headshot updated successfully!");
        } else {
          handleFieldChange("avatar", event.target?.result as string);
          showToast("Profile headshot updated!");
        }
        setIsProcessingPhoto(false);
      };
      img.onerror = () => {
        setIsProcessingPhoto(false);
        reportPhotoError("Failed to process image. Please try another photo.");
        showToast("Failed to process image. Please try another photo.");
      };
      img.src = event.target?.result as string;
    };
    reader.onerror = () => {
      setIsProcessingPhoto(false);
      showToast("Failed to read image file.");
    };
    reader.readAsDataURL(file);

    e.target.value = "";
  };

  const handleFieldChange = (field: keyof AgentProfileData, val: any) => {
    setProfile((prev) => ({ ...prev, [field]: val }));
  };

  // Persist the profile to the backend (create on first save, update afterwards).
  /** Every missing field at once, so the user fixes them in one pass. */
  const profileGaps = (): { id: string; msg: string }[] => {
    const g: { id: string; msg: string }[] = [];
    if (!profile.name?.trim()) g.push({ id: "name", msg: "Enter your full name" });
    if (!profile.role?.trim()) g.push({ id: "role", msg: "Enter your designation" });
    if (!profile.agency?.trim()) g.push({ id: "agency", msg: "Enter your agency or firm" });
    // Logged out: the signup popup asks for the number.
    if (!profile.phone?.trim() && getAuthToken() && (serverAdvisor?.id || !accountMobile())) g.push({ id: "phone", msg: "Enter your phone number" });
    if (profile.reraRegistered && !profile.reraId?.trim()) g.push({ id: "rera", msg: rera ? "Enter your RERA number, or choose No" : "Enter your licence number, or choose No" });
    if (!profile.city?.trim()) g.push({ id: "city", msg: "Choose your primary city" });
    if (!serverAdvisor?.id && (profile.area?.trim().length ?? 0) < 2) g.push({ id: "area", msg: "Add at least one locality you cover" });
    if (!profile.experienceYears) g.push({ id: "experience", msg: "Enter your years of experience" });
    if (!profile.bio?.trim()) g.push({ id: "bio", msg: "Write a short introduction" });
    return g;
  };
  const gapMsg = triedSave ? new Map(profileGaps().map((x) => [x.id, x.msg] as [string, string])) : new Map<string, string>();
  const gapBox = (id: string, base: string) => ({
    className: cn(base, "rounded-xl", gapMsg.has(id) && missingRing),
    "data-field-error": gapMsg.has(id) ? "true" : undefined,
  });
  const gapNote = (id: string) =>
    gapMsg.has(id) ? (
      <span className="flex items-center gap-1 text-sm font-semibold text-rose-600 dark:text-rose-400" role="alert">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden /> {gapMsg.get(id)}
      </span>
    ) : null;

  const persistRemote = async (): Promise<boolean> => {
    const gaps = profileGaps();
    setTriedSave(true);
    if (gaps.length) {
      funnel.error({ fields: gaps.map((x) => x.id), message: gaps[0].msg });
      showToast(gaps.length === 1 ? gaps[0].msg : `${gaps.length} things to fix: ${gaps[0].msg}…`);
      setTimeout(() => document.querySelector('[data-field-error="true"]')?.scrollIntoView({ behavior: "smooth", block: "center" }), 80);
      return false;
    }
    let phone = profile.phone?.trim() ?? "";
    let email = profile.email?.trim() ?? "";
    if (!getAuthToken() || (!serverAdvisor?.id && needsAccountToPost())) {
      if (!(await requestListingSignup("your listing", loginUrlForCurrentPage(), { name: profile.name.trim(), mobile: phone || undefined, email: email || undefined }, true))) return false;
    }
    if (!serverAdvisor?.id) {
      phone = phone || accountMobile();
      email = email || getStoredUserContact()?.email || "";
      setProfile((p) => ({ ...p, phone: p.phone?.trim() || phone, email: p.email?.trim() || email }));
      if (!phone) {
        showToast("Enter your phone number");
        return false;
      }
    }
    const isHttpUrl = (v?: string) => !!v && /^https?:\/\//i.test(v);
    const body: CreateAdvisorInput = {
      name: profile.name.trim(),
      title: profile.role?.trim() || undefined,
      bio: profile.bio?.trim() || undefined,
      agency: profile.agency?.trim() || undefined,
      experienceYears: Math.max(0, Math.min(60, Math.round(Number(profile.experienceYears) || 0))),
      responseTimeText: profile.responseTime?.trim() || undefined,
      city: profile.city,
      primaryArea: profile.area,
      avatar: isHttpUrl(profile.avatar) ? profile.avatar : undefined,
      phone: phone || undefined,
      email: email || undefined,
      reraRegistered: Boolean(profile.reraRegistered),
      reraId: profile.reraRegistered ? profile.reraId?.trim() || null : null,
      services: profile.services,
      languages: profile.languages,
    };
    try {
      if (serverAdvisor?.id) {
        await updateAdvisor(body).unwrap();
      } else {
        const created = await createAdvisor({ ...body, countryCode: advisorCountry }).unwrap();
        funnel.published((created as { id?: number | string })?.id);
        const createdId = (created as unknown as { data?: { id?: number | string } })?.data?.id ?? created?.id;
        if (createdId != null) {
          const id = String(createdId);
          setCurrentAgentId(id);
          setProfile(saveAgentProfile({ ...profile, phone, email, id }));
        }
      }
      return true;
    } catch (err) {
      if (isCreditGateError((err as { data?: unknown })?.data)) return false; // verify popup / buy-credits message already shown
      const e = err as { data?: { message?: string; errors?: { message?: string }[] } };
      const msg = e?.data?.errors?.[0]?.message || e?.data?.message || "Could not save your profile. Please try again.";
      funnel.publishError(msg);
      showToast(msg);
      return false;
    }
  };

  const handleSave = async () => {
    saveAgentProfile(profile);
    if (await persistRemote()) showToast("Profile details saved successfully.");
  };

  const handleSubmitVerification = async (e: React.FormEvent) => {
    e.preventDefault();
    // Save pending edits first so they are not lost on submit.
    saveAgentProfile(profile);
    if (!(await persistRemote())) return;
    const updated = submitAgentForVerification(getCurrentAgentId());
    setProfile(updated);
    showToast("Submitted advisor profile for verification!");
  };



  const handleActivateBoost = async (actionKey: string, creditAmount: number) => {
    if (!serverAdvisor?.id) {
      showToast("Please save and publish your advisor profile first before activating a boost.");
      return;
    }
    if (myCredits < creditAmount) {
      setCreditModalOpen(true);
      showToast(`You have ${myCredits} credits. ${creditAmount} credits needed for this spotlight boost.`);
      return;
    }

    try {
      const res = await activatePromotion({
        actionKey,
        targetType: "ADVISOR",
        targetId: Number(serverAdvisor.id),
      }).unwrap();
      void refetchCredits();
      void refetchPromotions();
      const endStr = new Date(res.data.promotion.endsAt).toLocaleDateString(DISPLAY_LOCALE, {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
      showToast(`🎉 City Spotlight Boost activated until ${endStr}!`);
    } catch (err: any) {
      showToast(err?.data?.message || err?.message || "Could not activate boost. Please try again.");
    }
  };

  const toggleService = (srv: string) => {
    const current = profile.services || [];
    const updated = current.includes(srv)
      ? current.filter((s) => s !== srv)
      : [...current, srv];
    handleFieldChange("services", updated);
  };

  const toggleLanguage = (lang: string) => {
    const current = profile.languages || [];
    const updated = current.includes(lang)
      ? current.filter((l) => l !== lang)
      : [...current, lang];
    handleFieldChange("languages", updated);
  };

  const handleAddLocality = (localityName: string) => {
    const trimmed = localityName?.trim();
    if (!trimmed) return;
    const currentAreas = profile.area ? profile.area.split(" & ").filter(Boolean) : [];
    if (!currentAreas.some((a) => a.toLowerCase() === trimmed.toLowerCase())) {
      const updated = [...currentAreas, trimmed].join(" & ");
      handleFieldChange("area", updated);
      showToast(`Added locality: ${trimmed}`);
    }
  };

  const handleRemoveArea = (item: string) => {
    const currentAreas = profile.area ? profile.area.split(" & ").filter(Boolean) : [];
    const updated = currentAreas.filter((a) => a.toLowerCase() !== item.toLowerCase()).join(" & ");
    handleFieldChange("area", updated);
    showToast(`Removed locality: ${item}`);
  };

  const handleClearAllAreas = () => {
    handleFieldChange("area", "");
    showToast("Cleared operating localities");
  };


  const localitiesList = profile.area ? profile.area.split(" & ").filter(Boolean) : [];

  // Profile strength: the fields buyers see first on the public profile.
  const checklist: Array<{ label: string; done: boolean }> = [
    { label: "Name & role", done: !!profile.name?.trim() && !!profile.role?.trim() },
    { label: "Agency", done: !!profile.agency?.trim() },
    { label: "Phone", done: !authed || !!profile.phone?.trim() },
    { label: "Photo", done: !!profile.avatar },
    { label: "City & localities", done: !!profile.city && localitiesList.length > 0 },
    { label: "Services", done: (profile.services?.length ?? 0) > 0 },
    { label: "Bio", done: (profile.bio?.trim().length ?? 0) >= 40 },
  ];
  const completeness = Math.round((checklist.filter((c) => c.done).length / checklist.length) * 100);

  const statusPill =
    profile.status === "VERIFIED"
      ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
      : profile.status === "PENDING_VERIFICATION"
      ? "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
      : "border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300";
  const statusText =
    profile.status === "VERIFIED" ? (rera ? "RERA verified" : "Verified") : profile.status === "PENDING_VERIFICATION" ? "Verification pending" : "Draft";

  const liveHref = agentPath({ id: serverAdvisor?.id ?? profile.id, slug: serverAdvisor?.slug, countryCode: serverAdvisor?.countryCode });

  return (
    <main data-listing-form className={`${embedded ? "" : "min-h-screen bg-gradient-to-b from-rose-50/50 via-white to-amber-50/40 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950"} w-full overflow-x-hidden text-slate-900 transition-colors duration-150 dark:text-slate-100`}>
      {!embedded && <HeaderNav />}

      {toastMessage && (
        <div className="fixed bottom-24 right-4 z-50 flex max-w-[90vw] items-center gap-2 rounded-2xl border border-slate-800 bg-slate-950/95 px-4 py-3 text-sm font-medium text-white shadow-2xl backdrop-blur-md animate-in fade-in slide-in-from-bottom-3 duration-200 sm:bottom-6 sm:right-6">
          <Sparkles className="h-4 w-4 shrink-0 text-amber-400" />
          <span className="truncate">{toastMessage}</span>
        </div>
      )}

      <div className="mx-auto flex w-full min-w-0 max-w-6xl flex-col gap-5 px-4 pb-28 pt-4 sm:px-6 sm:pt-6 lg:pb-12">
        {/* Page header */}
        <header className="flex flex-col gap-4">
          {!embedded && !publicPage && (
            <div>
              <BackButton fallbackHref="/dashboard" label="Back to Dashboard" variant="ghost" size="sm" />
            </div>
          )}
          {publicPage && <PageBreadcrumbs items={[{ label: "Become a property advisor" }]} renderJsonLd={false} />}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl dark:text-white">{publicPage && !serverAdvisor ? "Create your free property advisor profile" : "Advisor profile"}</h1>
                <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${statusPill}`}>
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {statusText}
                </span>
              </div>
              <p className="mt-1 text-sm text-slate-600 sm:text-base dark:text-slate-400">
                This is what buyers see on your public advisor page. {rera ? "Complete it and submit for RERA verification." : "Complete it and submit it for a check."}
              </p>
            </div>
            <div className="hidden shrink-0 items-center gap-2 sm:flex">
              <Link
                href={liveHref}
                target="_blank"
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                View live profile
                <ArrowRight className="h-4 w-4" />
              </Link>
              <button
                type="button"
                onClick={handleSave}
                disabled={isSavingRemote}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-rose-600 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-rose-700 disabled:opacity-60"
              >
                {isSavingRemote ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Save
              </button>
            </div>
          </div>

          {/* Tabs */}
          <div className="grid w-full grid-cols-2 rounded-2xl bg-slate-100 p-1 sm:inline-grid sm:w-auto sm:self-start dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setActiveTab("profile")}
              className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                activeTab === "profile" ? "bg-white text-slate-950 shadow-sm dark:bg-slate-900 dark:text-white" : "text-slate-500 hover:text-slate-800 dark:text-slate-400"
              }`}
            >
              <User className="h-4 w-4" />
              Profile
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("boost")}
              className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                activeTab === "boost" ? "bg-white text-rose-600 shadow-sm dark:bg-slate-900 dark:text-rose-400" : "text-slate-500 hover:text-slate-800 dark:text-slate-400"
              }`}
            >
              <Sparkles className="h-4 w-4 text-amber-500" />
              Spotlight
              {activeAdvisorPromotion && <span className="h-2 w-2 rounded-full bg-emerald-500" aria-label="Spotlight active" />}
            </button>
          </div>
        </header>

        {activeTab === "profile" && (
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
            <form id="advisor-profile-form" onSubmit={handleSubmitVerification} noValidate className="order-2 min-w-0 space-y-5 lg:order-1">
              {/* Section 1 */}
              <section className={sectionCard + " space-y-5"}>
                <SectionHeader
                  icon={<User className="h-5 w-5" />}
                  tone="bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400"
                  step={1}
                  title="Identity & agency"
                  desc="Your name, role and contact as shown to buyers."
                />

                {/* Photo */}
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                  <div className="relative shrink-0 self-start">
                    <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-full bg-slate-100 shadow-sm ring-4 ring-rose-100 dark:bg-slate-800 dark:ring-slate-700">
                      {profile.avatar ? (
                        <img src={profile.avatar} alt={profile.name || "Advisor"} className="h-full w-full object-cover" />
                      ) : (
                        <User className="h-10 w-10 text-slate-400" />
                      )}
                    </div>
                    {isProcessingPhoto && (
                      <div className="absolute inset-0 flex items-center justify-center rounded-full bg-black/60">
                        <Loader2 className="h-6 w-6 animate-spin text-white" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-3">
                    <div>
                      <p className={fieldLabel}>Profile photo</p>
                      <p className={helpText}>A clear headshot gets more enquiries. JPG, PNG or WEBP.</p>
                    </div>
                    <input ref={libraryInputRef} type="file" accept="image/*" onChange={handleImageFileChange} className="hidden" />
                    <input ref={cameraInputRef} type="file" accept="image/*" capture="user" onChange={handleImageFileChange} className="hidden" />
                    <div className="grid grid-cols-2 gap-2 sm:flex">
                      <button
                        type="button"
                        onClick={() => libraryInputRef.current?.click()}
                        disabled={isProcessingPhoto}
                        className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-800 transition hover:border-rose-400 hover:text-rose-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      >
                        <UploadCloud className="h-4 w-4 text-rose-500" />
                        Upload
                      </button>
                      <button
                        type="button"
                        onClick={() => cameraInputRef.current?.click()}
                        disabled={isProcessingPhoto}
                        className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 text-sm font-semibold text-rose-700 transition hover:bg-rose-100 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300"
                      >
                        <Camera className="h-4 w-4" />
                        Take photo
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={helpText}>Or use a sample:</span>
                      {SAMPLE_AVATARS.map((s, idx) => (
                        <button
                          key={s.label}
                          type="button"
                          title={s.label}
                          onClick={() => {
                            handleFieldChange("avatar", s.url);
                            showToast(`Selected sample photo #${idx + 1}`);
                          }}
                          className={`h-9 w-9 overflow-hidden rounded-full ring-2 transition ${profile.avatar === s.url ? "ring-emerald-500" : "ring-transparent hover:ring-rose-300"}`}
                        >
                          <img src={s.url.replace("w=600", "w=80")} alt={s.label} className="h-full w-full object-cover" />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <label {...gapBox("name", "block space-y-1.5")}>
                    <span className={fieldLabel}>Full name *</span>
                    <input type="text" required value={profile.name} onChange={(e) => handleFieldChange("name", e.target.value)} className={inputBase} placeholder="e.g. Aarav Kapoor" />
                  {gapNote("name")}
                  </label>
                  <label {...gapBox("role", "block space-y-1.5")}>
                    <span className={fieldLabel}>Designation / role *</span>
                    <input type="text" required value={profile.role} onChange={(e) => handleFieldChange("role", e.target.value)} className={inputBase} placeholder="e.g. Senior Property Advisor" />
                  {gapNote("role")}
                  </label>
                  <label {...gapBox("agency", "block space-y-1.5")}>
                    <span className={fieldLabel}>Agency / brokerage firm *</span>
                    <span className="relative block">
                      <Building2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input type="text" required value={profile.agency} onChange={(e) => handleFieldChange("agency", e.target.value)} className={inputBase + " pl-10"} placeholder="e.g. Urban Nest Realty" />
                    </span>
                  {gapNote("agency")}
                  </label>
                  {authed && <label {...gapBox("phone", "block space-y-1.5")}>
                    <span className={fieldLabel}>Phone (WhatsApp for site visits) *</span>
                    <span className="relative block">
                      <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input type="tel" required value={profile.phone} onChange={(e) => handleFieldChange("phone", e.target.value)} className={inputBase + " pl-10"} placeholder={phoneExample} />
                    </span>
                  {gapNote("phone")}
                  </label>}
                  <div className="space-y-2 sm:col-span-2">
                    <p className={fieldLabel}>{licenceQuestion} *</p>
                    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={licenceQuestion}>
                      {[
                        { value: true, label: rera ? "Yes, I am RERA registered" : "Yes, I have a licence" },
                        { value: false, label: "No" },
                      ].map((o) => (
                        <button
                          key={String(o.value)}
                          type="button"
                          role="radio"
                          aria-checked={Boolean(profile.reraRegistered) === o.value}
                          onClick={() => handleFieldChange("reraRegistered", o.value)}
                          className={`${chip.base} ${Boolean(profile.reraRegistered) === o.value ? chip.active : chip.idle}`}
                        >
                          {o.label}
                        </button>
                      ))}
                    </div>
                    <p className={helpText}>{rera ? <>Buyers see a &quot;RERA registered&quot; tag on your profile only if you choose yes.</> : "Your licence from the local property authority, if your country has one."}</p>
                    {profile.reraRegistered && (
                      <label {...gapBox("rera", "block space-y-1.5 pt-1")}>
                        <span className={fieldLabel}>{rera ? "RERA registration number" : "Licence / registration number"} *</span>
                        <input type="text" required value={profile.reraId} onChange={(e) => handleFieldChange("reraId", e.target.value)} className={inputBase} placeholder={rera ? "e.g. HRERA-PKL-REA-123-2024" : "Number on your licence"} />
                      {gapNote("rera")}
                      </label>
                    )}
                  </div>
                </div>
              </section>

              {/* Section 2 */}
              <section className={sectionCard + " space-y-5"}>
                <SectionHeader
                  icon={<MapPin className="h-5 w-5" />}
                  tone="bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400"
                  step={2}
                  title="Where you work"
                  desc="Your city and the localities where you take buyers on site visits."
                />
                <div {...gapBox("city", "space-y-1.5")}>
                  <p className={fieldLabel}>Primary city *</p>
                  <CitySelectorDropdown
                    selectedCityName={profile.city}
                    onSelectCity={(cityItem) => {
                      handleFieldChange("city", cityItem.name);
                      showToast(`Primary city set to ${cityItem.name}`);
                    }}
                    className="w-full [&>button]:h-11 [&>button]:w-full [&>button]:justify-between [&>button]:rounded-xl [&>button]:bg-white [&>button]:text-sm dark:[&>button]:border-slate-700 dark:[&>button]:bg-slate-950 [&_span]:max-w-none"
                  />
                  {gapNote("city")}
                </div>
                <div {...gapBox("area", "space-y-1.5")}>
                  <p className={fieldLabel}>Localities you cover *</p>
                  <AdvisorLocalitySelector
                    cityName={profile.city}
                    selectedLocalities={localitiesList}
                    onAddLocality={handleAddLocality}
                    onRemoveLocality={handleRemoveArea}
                    onClearAll={handleClearAllAreas}
                  />
                  {gapNote("area")}
                </div>
                <div className="grid gap-5 border-t border-slate-100 pt-5 sm:grid-cols-[200px_minmax(0,1fr)] dark:border-slate-800">
                  <label {...gapBox("experience", "block space-y-1.5")}>
                    <span className={fieldLabel}>Experience *</span>
                    <span className="relative block">
                      <input
                        type="number"
                        min={0}
                        max={60}
                        required
                        value={profile.experienceYears || ""}
                        onChange={(e) => {
                          const val = e.target.value === "" ? 0 : parseInt(e.target.value, 10);
                          handleFieldChange("experienceYears", isNaN(val) ? 0 : Math.max(0, val));
                        }}
                        placeholder="e.g. 9"
                        className={inputBase + " pr-16"}
                      />
                      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">years</span>
                    </span>
                  {gapNote("experience")}
                  </label>
                  <div className="space-y-1.5">
                    <p className={fieldLabel}>Languages you speak</p>
                    <div className="flex flex-wrap gap-2">
                      {ALL_LANGUAGES.map((lang) => {
                        const on = (profile.languages || []).includes(lang);
                        return (
                          <button key={lang} type="button" aria-pressed={on} onClick={() => toggleLanguage(lang)} className={`${chip.base} ${on ? chip.active : chip.idle} px-3.5 py-1.5`}>
                            {on && <CheckCircle2 className="h-4 w-4" />}
                            {lang}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </section>

              {/* Section 3 */}
              <section className={sectionCard + " space-y-5"}>
                <SectionHeader
                  icon={<Globe2 className="h-5 w-5" />}
                  tone="bg-sky-50 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400"
                  step={3}
                  title="Services & about you"
                  desc="What you help buyers with, and a short introduction."
                />
                <div className="space-y-2">
                  <p className={fieldLabel}>Services you offer</p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {AVAILABLE_SERVICES.map((srv) => {
                      const srvLabel = !rera && srv === "Registry & stamp duty support" ? "Transfer & registration support" : srv;
                      const on = (profile.services || []).includes(srv);
                      return (
                        <button
                          key={srv}
                          type="button"
                          aria-pressed={on}
                          onClick={() => toggleService(srv)}
                          className={`flex min-h-12 items-center gap-3 rounded-xl border px-3.5 py-3 text-left text-sm font-medium transition ${
                            on
                              ? "border-emerald-600 bg-emerald-50 text-emerald-950 dark:border-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-100"
                              : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
                          }`}
                        >
                          <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${on ? "border-emerald-600 bg-emerald-600 text-white" : "border-slate-300 dark:border-slate-600"}`}>
                            {on && <CheckCircle2 className="h-4 w-4" />}
                          </span>
                          <span>{srvLabel}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
                <label {...gapBox("bio", "block space-y-1.5")}>
                  <span className="flex items-baseline justify-between gap-2">
                    <span className={fieldLabel}>About you *</span>
                    <span className={helpText}>{profile.bio?.length ?? 0} characters</span>
                  </span>
                  <textarea
                    rows={5}
                    required
                    value={profile.bio}
                    onChange={(e) => handleFieldChange("bio", e.target.value)}
                    className={inputBase.replace("h-11", "min-h-32") + " py-3 leading-relaxed"}
                    placeholder="Your background, the deals you've handled, and how you help on site visits…"
                  />
                  <span className={helpText}>Aim for 2–4 sentences. Mention localities and the kind of buyers you help.</span>
                {gapNote("bio")}
                </label>
              </section>

              {/* Actions */}
              <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
                <Link href="/dashboard" className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white">
                  <ArrowLeft className="h-4 w-4" />
                  Back to dashboard
                </Link>
                <div className="grid grid-cols-[auto_1fr] gap-2 sm:flex sm:items-center">
                  <button type="button" onClick={handleSave} disabled={isSavingRemote} className="h-12 sm:h-11 rounded-xl border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                    Save draft
                  </button>
                  <button type="submit" disabled={isSavingRemote} className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-rose-600 px-5 sm:h-11 text-sm font-semibold text-white shadow-sm transition hover:bg-rose-700 disabled:opacity-60">
                    <Send className="h-4 w-4" />
                    Submit for verification
                  </button>
                </div>
              </div>
            </form>

            {/* Preview + strength: top on mobile, sticky sidebar on desktop */}
            <aside className="order-1 min-w-0 space-y-4 lg:sticky lg:top-24 lg:order-2">
              <div className={panel + " p-5"}>
                <div className="flex items-center gap-4 lg:flex-col lg:text-center">
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-slate-100 ring-4 ring-rose-100 lg:h-24 lg:w-24 dark:bg-slate-800 dark:ring-slate-700">
                    {profile.avatar ? <img src={profile.avatar} alt="" className="h-full w-full object-cover" /> : <User className="h-8 w-8 text-slate-400" />}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-lg font-bold text-slate-950 dark:text-white">{profile.name || "Your name"}</p>
                    <p className="truncate text-sm text-slate-600 dark:text-slate-400">{[profile.role, profile.agency].filter(Boolean).join(" · ") || "Role · Agency"}</p>
                    <p className="mt-1 inline-flex items-center gap-1 text-sm text-slate-500">
                      <MapPin className="h-4 w-4 shrink-0" />
                      <span className="truncate">{profile.city || "City"}{localitiesList.length ? ` · ${localitiesList.length} localities` : ""}</span>
                    </p>
                  </div>
                </div>
                <div className="mt-5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">Profile strength</span>
                    <span className="font-bold text-rose-600">{completeness}%</span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div className="h-full rounded-full bg-gradient-to-r from-rose-500 to-amber-400 transition-all" style={{ width: `${completeness}%` }} />
                  </div>
                  <ul className="mt-4 hidden space-y-2 lg:block">
                    {checklist.map((c) => (
                      <li key={c.label} className={`flex items-center gap-2 text-sm ${c.done ? "text-slate-700 dark:text-slate-300" : "text-slate-400"}`}>
                        <CheckCircle2 className={`h-4 w-4 shrink-0 ${c.done ? "text-emerald-500" : "text-slate-300 dark:text-slate-600"}`} />
                        {c.label}
                      </li>
                    ))}
                  </ul>
                </div>
                <Link
                  href={liveHref}
                  target="_blank"
                  className="mt-5 inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  View live profile
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </aside>
          </div>
        )}

        {activeTab === "boost" && (
          <div className="space-y-5">
            {/* Credit balance */}
            <div className="flex flex-col justify-between gap-4 rounded-2xl border border-amber-200 bg-gradient-to-r from-amber-50 via-amber-100/60 to-rose-50/50 p-5 sm:flex-row sm:items-center dark:border-amber-900/60 dark:from-amber-950/40 dark:to-rose-950/30">
              <div className="flex items-center gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-500 text-white shadow-md">
                  <Zap className="h-6 w-6 fill-white" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-amber-900 dark:text-amber-200">Your credit balance</p>
                  <p className="flex items-baseline gap-1.5">
                    <span className="text-3xl font-black text-slate-900 dark:text-white">{myCredits}</span>
                    <span className="text-sm font-semibold text-amber-800 dark:text-amber-300">credits</span>
                  </p>
                </div>
              </div>
              <button type="button" onClick={() => setCreditModalOpen(true)} className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-slate-950 px-5 text-sm font-semibold text-white shadow transition hover:bg-slate-800 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-100">
                Add credits / redeem code
              </button>
            </div>

            {activeAdvisorPromotion ? (
              <div className="flex items-start gap-3 rounded-2xl border border-emerald-300 bg-emerald-50 p-5 dark:border-emerald-900/80 dark:bg-emerald-950/40">
                <Crown className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <div>
                  <p className="text-base font-bold text-emerald-950 dark:text-emerald-100">
                    City Spotlight active · {daysRemaining} day{daysRemaining === 1 ? "" : "s"} left
                  </p>
                  <p className="mt-1 text-sm text-emerald-800 dark:text-emerald-300">
                    Your profile is featured on the homepage and pinned at the top of city searches until{" "}
                    <strong>{new Date(activeAdvisorPromotion.endsAt).toLocaleDateString(DISPLAY_LOCALE, { day: "numeric", month: "short", year: "numeric" })}</strong>.
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white/80 p-5 dark:border-slate-800 dark:bg-slate-900/40">
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-slate-500" />
                <div>
                  <p className="text-base font-bold text-slate-900 dark:text-white">Standard directory listing</p>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                    You appear in the advisor directory. A City Spotlight puts you on the homepage and at the top of your city&apos;s search.
                  </p>
                </div>
              </div>
            )}

            <section className={sectionCard + " space-y-5"}>
              <div>
                <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-amber-600 dark:text-amber-400">
                  <Crown className="h-4 w-4" />
                  Homepage &amp; search visibility
                </p>
                <h2 className="mt-1 text-xl font-bold text-slate-950 dark:text-white">Get more site-visit enquiries</h2>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Rank first in your city and appear in the homepage carousel.</p>
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50/50 p-5 dark:border-slate-800 dark:bg-slate-900/50">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Free</span>
                      <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">Included</span>
                    </div>
                    <h3 className="mt-2 text-lg font-bold text-slate-950 dark:text-white">Directory listing</h3>
                    <p className="mt-1 text-2xl font-black text-slate-900 dark:text-white">0 credits</p>
                    <ul className="mt-4 space-y-2.5 text-sm text-slate-600 dark:text-slate-300">
                      {["Public profile page", "Listed in the advisor directory", rera ? "RERA registered tag (if you are registered)" : "Your services and languages"].map((t) => (
                        <li key={t} className="flex items-center gap-2">
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                          {t}
                        </li>
                      ))}
                      <li className="flex items-center gap-2 text-slate-400 line-through">
                        <X className="h-4 w-4 shrink-0 text-slate-300" />
                        Homepage carousel
                      </li>
                    </ul>
                  </div>
                  <div className="mt-5 rounded-xl border border-slate-200 bg-white py-2.5 text-center text-sm font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    Active by default
                  </div>
                </div>

                {advisorBoostActions.map((action, idx) => {
                  const isPrimary = idx === 0;
                  return (
                    <div
                      key={action.key}
                      className={`relative flex flex-col justify-between rounded-2xl border p-5 transition ${
                        isPrimary ? "border-rose-400 bg-rose-50/30 ring-2 ring-rose-500/10 dark:border-rose-700 dark:bg-rose-950/20" : "border-amber-400 bg-amber-50/30 ring-2 ring-amber-500/10 dark:border-amber-700 dark:bg-amber-950/20"
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">{action.durationDays} days</span>
                          <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-700 dark:bg-rose-900/60 dark:text-rose-300">{isPrimary ? "Most popular" : "Best value"}</span>
                        </div>
                        <h3 className="mt-2 text-lg font-bold text-slate-950 dark:text-white">City Spotlight</h3>
                        <p className="mt-1 flex items-baseline gap-1.5">
                          <span className="text-2xl font-black text-slate-950 dark:text-white">{action.creditAmount}</span>
                          <span className="text-sm font-semibold text-amber-600 dark:text-amber-400">credits</span>
                        </p>
                        <ul className="mt-4 space-y-2.5 text-sm text-slate-700 dark:text-slate-200">
                          {["Featured in the homepage carousel", "Pinned first in city search", "City Spotlight badge", "More site-visit enquiries"].map((t) => (
                            <li key={t} className="flex items-center gap-2">
                              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                              {t}
                            </li>
                          ))}
                        </ul>
                      </div>
                      <button
                        type="button"
                        disabled={isActivating}
                        onClick={() => handleActivateBoost(action.key, action.creditAmount)}
                        className={`mt-5 flex h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold transition disabled:opacity-60 ${
                          isPrimary ? "bg-rose-600 text-white hover:bg-rose-700" : "bg-slate-900 text-white hover:bg-slate-800 dark:bg-rose-600 dark:hover:bg-rose-700"
                        }`}
                      >
                        {isActivating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                        {activeAdvisorPromotion ? `Extend ${action.durationDays} days` : `Activate for ${action.creditAmount} credits`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        <CreditWalletModal isOpen={creditModalOpen} onClose={() => setCreditModalOpen(false)} userProfile={{ name: profile.name, email: profile.email }} />
      </div>
    </main>
  );
}

function SectionHeader({ icon, tone, step, title, desc }: { icon: React.ReactNode; tone: string; step: number; title: string; desc: string }) {
  return (
    <div className="flex items-start gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tone}`}>{icon}</span>
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Step {step} of 3</p>
        <h2 className="text-base font-bold text-slate-950 sm:text-lg dark:text-white">{title}</h2>
        <p className={helpText + " mt-0.5 sm:text-sm"}>{desc}</p>
      </div>
    </div>
  );
}
