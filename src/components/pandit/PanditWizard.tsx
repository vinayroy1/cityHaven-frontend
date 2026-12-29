"use client";

import { useOwnBottomBar } from "@/lib/navigation/bottomBar";
import { StepTrack } from "@/components/listingEngine/StepTrack";
import { StepEndCard, useInView } from "@/components/listingEngine/StepEndCard";
import { reportPhotoError, saveErrorMessage, useListingFunnel } from "@/lib/listingFunnel";
import { PUBLISH_COPY, toastSubmitOutcome, verifyToGoLive } from "@/lib/listingReview";
import React from "react";
import { registerBackHandler } from "@/lib/navigation/backNavigation";
import { ArrowLeft, ArrowRight, Camera, CheckCircle2, Compass, Flame, Loader2, Send, User, Users, X } from "lucide-react";
import { IMAGE_ACCEPT, imagesOnly } from "@/lib/media/imageOnly";
import { toast } from "sonner";
import { CountryStateSelects, countryCodeToSave, countryFromName, savedCountryName } from "@/components/propertyListing/CountryStateSelects";
import { PropertyListingCitySelector } from "@/components/propertyListing/PropertyListingCitySelector";
import { PropertyListingLocalitySelector } from "@/components/propertyListing/PropertyListingLocalitySelector";
import { ChipMulti, Field, PhotoUploader, useConstructionUpload, inputCls, primaryBtn, textareaCls, toInt } from "@/components/construction/ui";
import { groupWizardSections } from "@/components/common/wizardPages";

/**
 * One page with the publish button. Contact details come from the signed-in account (the signup
 * popup opens at publish when signed out); the dashboard edit keeps a Contact section to change them.
 */
const PANDIT_PAGE_GROUPS = [["basics", "location", "services", "pricing", "photos", "contact"]] as const;
import { cn } from "@/components/ui/utils";
import { accountMobile, getStoredUserContact } from "@/lib/auth/storedUser";
import { useSaveMyPanditMutation, useSetMyPanditStatusMutation, useSubmitMyPanditMutation } from "@/features/pandit/api";
import {
  ALL_SERVICE_OPTIONS,
  CONSULT_MODE_OPTIONS,
  LANGUAGE_OPTIONS,
  SERVICE_GROUPS,
  TRADITION_OPTIONS,
  serviceLabel,
} from "@/features/pandit/options";
import type { ConsultMode, MyPandit, PanditSave, PanditSegment, RateCardItem } from "@/features/pandit/types";
import { isCreditGateError, needsAccountToPost } from "@/lib/quickSignup";
import { listingPosted, signUpToPost, useWaitingListing } from "@/lib/waitingListing";
import { isAssistedActive } from "@/lib/auth/assistedSession";
import { loginUrlForCurrentPage } from "@/lib/auth/loginRedirect";
import { isValidAnyPhone } from "@/lib/money";

type StepId = "basics" | "location" | "services" | "pricing" | "photos" | "contact";
type Step = { id: StepId; label: string; title: string; sub: string };
const steps = (vastu: boolean): Step[] => [
  { id: "basics", label: "About you", title: "Tell families about yourself", sub: "This is what people see first." },
  { id: "location", label: "Location", title: "Where do you serve?", sub: "People search by city and area." },
  { id: "services", label: vastu ? "Consultations" : "Pujas", title: vastu ? "What do you consult on?" : "Which pujas do you perform?", sub: "Pick everything you offer, plus your languages." },
  { id: "pricing", label: vastu ? "Fees" : "Dakshina", title: vastu ? "Your consultation fees" : "Your dakshina", sub: "Optional, but profiles with fees get more enquiries. Leave a service empty for 'on request'." },
  { id: "photos", label: "Photos", title: "Photos & videos", sub: "Pujas you've performed, your mandir, or site visits." },
  { id: "contact", label: "Contact", title: "How should people reach you?", sub: "People call or WhatsApp you on this number." },
];

/** A mobile in the profile's country, or any supported country written with its code. */
const phoneOk = (raw: string, f: { country?: string }) => isValidAnyPhone(raw, countryFromName(f.country).code);
const cleanPhone = (s: string) => s.replace(/[\s()-]/g, "");
const URL_RE = /^https?:\/\/\S+$/i;

function initialForm(d: MyPandit | undefined): PanditSave {
  const p = d?.profile;
  const me = getStoredUserContact();
  const urlSegment = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("segment") === "VASTU" ? "VASTU" : null;
  return {
    segment: p?.segment ?? urlSegment ?? "PANDIT",
    providerType: p?.providerType ?? "INDIVIDUAL",
    displayName: p?.displayName && p.displayName !== "My listing" ? p.displayName : me?.name ?? "",
    honorific: p?.honorific ?? "",
    experienceYears: p?.experienceYears ?? null,
    teamSize: p?.teamSize ?? null,
    qualification: p?.qualification ?? "",
    gurukul: p?.gurukul ?? "",
    photo: p?.photo ?? "",
    about: p?.about ?? "",
    ...({ country: savedCountryName(p) ?? "India" } as Record<string, unknown>),
    state: p?.state ?? "",
    city: p?.city ?? "",
    locality: p?.locality ?? "",
    address: p?.address ?? "",
    pincode: p?.pincode ?? "",
    serviceCities: p?.serviceCities ?? [],
    travelsOutstation: p?.travelsOutstation ?? false,
    services: p?.services ?? [],
    languages: p?.languages ?? ["HINDI", "SANSKRIT"],
    traditions: p?.traditions ?? [],
    consultModes: p?.consultModes ?? [],
    specializations: p?.specializations ?? [],
    samagriArranged: p?.samagriArranged ?? false,
    noticeDays: p?.noticeDays ?? null,
    rateCard: p?.rateCard ?? [],
    gallery: p?.gallery ?? [],
    videos: p?.videos ?? [],
    phone: p?.phone ?? accountMobile(),
    whatsapp: p?.whatsapp ?? "",
    email: p?.email ?? me?.email ?? "",
    showPhone: p?.showPhone ?? true,
  };
}

function stepErrors(step: StepId, f: PanditSave): Record<string, string> {
  const e: Record<string, string> = {};
  if (step === "basics" && !f.displayName?.trim()) e.displayName = "Enter your name";
  if (step === "location" && !f.city?.trim()) e.city = "Choose your city";
  if (step === "services" && !(f.services ?? []).length) e.services = f.segment === "VASTU" ? "Pick at least one consultation" : "Pick at least one puja";
  if (step === "services" && !(f.languages ?? []).length) e.languages = "Pick at least one language";
  if (step === "pricing" && (f.rateCard ?? []).some((r) => r.priceTo && r.priceTo < r.priceFrom)) e.rateCard = "The 'up to' amount must be more than the 'from' amount";
  if (step === "photos" && (f.videos ?? []).some((v) => !URL_RE.test(v))) e.videos = "Video links must start with https://";
  if (step === "contact" && !phoneOk(cleanPhone(f.phone ?? ""), f as { country?: string })) e.phone = "Enter a valid mobile number";
  if (step === "contact" && f.whatsapp && !phoneOk(cleanPhone(f.whatsapp), f as { country?: string })) e.whatsapp = "Enter a valid WhatsApp number or leave it empty";
  return e;
}

/** `setup`: first-time flow ending in "Publish listing". `edit`: same steps; the last step just saves. */
export function PanditWizard({ data, onDone, onCreated, mode = "setup" }: { data: MyPandit | undefined; onDone?: () => void; onCreated?: (id: number) => void; mode?: "setup" | "edit" }) {
  const [form, setForm] = React.useState<PanditSave>(() => initialForm(data));
  // Currency and number style of the business's country (India: rupees, 12,34,567).
  const cur = countryFromName((form as { country?: string }).country);
  useOwnBottomBar();
  const [stepIdx, setStepIdx] = React.useState(0);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [save, { isLoading: saving }] = useSaveMyPanditMutation();
  const [endRef, endInView] = useInView();
  const [submit, { isLoading: submitting }] = useSubmitMyPanditMutation();
  const [setStatus] = useSetMyPanditStatusMutation();
  const vastu = form.segment === "VASTU";
  // One page. Photos and Contact show only when editing from the dashboard
  // (Contact also when the account has no mobile to use).
  const [needPhone, setNeedPhone] = React.useState(false);
  const showContact = mode === "edit" || needPhone;
  const sections = steps(vastu).filter(
    (s) => (s.id !== "contact" || showContact) && (s.id !== "photos" || mode === "edit"),
  );
  const STEPS = groupWizardSections(sections, PANDIT_PAGE_GROUPS);
  const step = STEPS[stepIdx];
  // Funnel tracking for first-time setup (not edits); inline field errors are recorded as blockers.
  const funnelSteps = STEPS.map((s) => s.label);
  const funnel = useListingFunnel("pandit", { steps: funnelSteps, stepIndex: stepIdx, disabled: mode === "edit" });
  React.useEffect(() => {
    const fields = Object.keys(errors);
    if (fields.length) funnel.error({ fields });
  }, [errors, funnel]);
  const has = (id: StepId) => step.parts.includes(id);
  const set = <K extends keyof PanditSave>(k: K, v: PanditSave[K]) => {
    setForm((x) => ({ ...x, [k]: v }));
    setErrors((e) => {
      if (!(k in e)) return e;
      const rest = { ...e };
      delete rest[k as string];
      return rest;
    });
  };
  const entityId = `pandit-${data?.profile?.id ?? "draft"}`;
  const createdId = React.useRef<number | null>(null);
  const top = React.useRef<HTMLDivElement>(null);

  const payload = (f: PanditSave = form): PanditSave => {
    const services = f.services ?? [];
    return {
      ...f,
      countryCode: countryCodeToSave(f),
      phone: f.phone ? cleanPhone(f.phone) : f.phone,
      whatsapp: f.whatsapp ? cleanPhone(f.whatsapp) : "",
      displayName: f.displayName?.trim() || undefined,
      city: f.city?.trim() || undefined,
      rateCard: (f.rateCard ?? []).filter((r) => services.includes(r.service) && r.priceFrom > 0),
    };
  };

  const persist = async (f: PanditSave = form) => {
    try {
      const res = await save({ profileId: createdId.current ?? data?.profile?.id ?? "new", body: payload(f) }).unwrap();
      if (res.profile && !createdId.current && !data?.profile?.id) {
        createdId.current = res.profile.id;
        onCreated?.(res.profile.id);
      }
      return res;
    } catch (err) {
      funnel.publishError(saveErrorMessage(err, "Couldn't save. Check your connection and try again."));
      if (isCreditGateError((err as { data?: unknown })?.data)) return null; // verify popup / buy-credits message already shown
      toast.error((err as { data?: { message?: string } })?.data?.message || "Couldn't save. Check your connection and try again.");
      return null;
    }
  };

  // The page's top back arrow (and the phone's back gesture) steps back through the wizard first.
  React.useEffect(() => {
    if (stepIdx <= 0) return;
    return registerBackHandler(() => {
      setStepIdx((i) => Math.max(0, i - 1));
      setErrors({});
      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stepIdx]);

  const go = (i: number) => {
    setStepIdx(i);
    setErrors({});
    top.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const showErrors = (e: Record<string, string>) => {
    setErrors(e);
    const msgs = Object.values(e);
    toast.error(msgs.length === 1 ? msgs[0] : `${msgs.length} things to fix: ${msgs[0]}…`);
    setTimeout(() => document.querySelector('[data-field-error="true"]')?.scrollIntoView({ behavior: "smooth", block: "center" }), 80);
  };

  const next = async () => {
    const e = Object.assign({}, ...step.parts.map((p) => stepErrors(p, form)));
    if (Object.keys(e).length) {
      showErrors(e);
      return;
    }
    if (!(await persist())) return;
    if (stepIdx < STEPS.length - 1) go(stepIdx + 1);
  };

  const finish = async () => {
    // Re-check every page (contact now lives on page 1) and open the first with a problem.
    for (let i = 0; i < STEPS.length; i++) {
      const e = Object.assign({}, ...STEPS[i].parts.map((p) => stepErrors(p, form)));
      if (Object.keys(e).length) {
        go(i);
        showErrors(e);
        return;
      }
    }
    let f = form;
    if (mode === "setup") {
      if (needsAccountToPost()) {
        const ok = await signUpToPost("pandit", form, { fallbackHref: loginUrlForCurrentPage(), prefill: { name: form.displayName?.trim() || undefined } });
        if (!ok) return;
      }
      // People reach you on your account's number and email unless you typed others.
      const me = getStoredUserContact();
      const country = form as { country?: string };
      const phone = form.phone && phoneOk(cleanPhone(form.phone), country) ? form.phone : accountMobile();
      f = { ...form, phone, email: form.email?.trim() || me?.email || "" };
      setForm(f);
      if (!phoneOk(cleanPhone(phone), country)) {
        setNeedPhone(true);
        showErrors({ phone: "Add the mobile number people should call" });
        return;
      }
    }
    const saved = await persist(f);
    if (!saved) return;
    if (mode === "setup") listingPosted(); // on the server now, as a draft at least
    if (mode === "edit") {
      toast.success("Changes saved");
      onDone?.();
      return;
    }
    if (!saved.readiness.canSubmit) {
      const missing = saved.readiness.items.filter((i) => i.required && !i.done);
      toast.error(`Please add: ${missing.map((i) => i.label).join(", ")}`);
      const idx = STEPS.findIndex((s) => s.parts.includes(missing[0]?.step as StepId));
      if (idx >= 0) go(idx);
      return;
    }
    try {
      const profileId = saved.profile!.id;
      const res = await submit(profileId).unwrap();
      toastSubmitOutcome(await verifyToGoLive(res.billing?.pausedForPayment, res, () => setStatus({ profileId, status: "PUBLISHED" }).unwrap()));
      funnel.published(saved.profile!.id);
      onDone?.();
    } catch (err) {
      funnel.publishError(saveErrorMessage(err, "Couldn't submit. Please try again."));
      if (isCreditGateError((err as { data?: unknown })?.data)) return; // verify popup / buy-credits message already shown
      toast.error((err as { data?: { message?: string } })?.data?.message || "Couldn't submit. Please try again.");
    }
  };

  // Signed up but left before entering the email code: the form comes back and is posted.
  useWaitingListing("pandit", {
    enabled: mode === "setup" && !data?.profile?.id && !isAssistedActive(),
    values: form,
    restore: (v) => setForm(v),
    post: () => void finish(),
  });

  const toggleService = (v: string) => {
    const list = form.services ?? [];
    set("services", list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  };
  const rate = (service: string) => (form.rateCard ?? []).find((r) => r.service === service);
  const setRate = (service: string, patch: Partial<RateCardItem>) => {
    const card = form.rateCard ?? [];
    const cur = card.find((r) => r.service === service) ?? { service, priceFrom: 0 };
    const nextCard = card.some((r) => r.service === service) ? card.map((r) => (r.service === service ? { ...cur, ...patch } : r)) : [...card, { ...cur, ...patch }];
    set("rateCard", nextCard);
  };

  const groups = SERVICE_GROUPS.filter((g) => (vastu ? g.key === "vastu" || g.key === "other" : g.key !== "vastu"));
  const busy = saving || submitting;

  return (
    <div ref={top} data-listing-form className="scroll-mt-24">
      {STEPS.length > 1 && (
        <div className="mb-5 rounded-2xl border border-slate-200 bg-white p-2 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <StepTrack steps={STEPS} current={stepIdx} maxVisited={stepIdx} onNavigate={(i) => i < stepIdx && go(i)} />
        </div>
      )}

      <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-7 dark:border-slate-800 dark:bg-slate-900">
        {STEPS.length > 1 && <p className="text-xs font-semibold uppercase tracking-wider text-rose-600">Step {stepIdx + 1} of {STEPS.length}</p>}
        <div className="mt-1 flex items-start gap-3">
          {STEPS.length === 1 && <StepBadge n={1} />}
          <div>
            <h2 className="text-xl font-black tracking-tight text-slate-950 sm:text-2xl dark:text-white">{step.title}</h2>
            <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">{step.sub}</p>
          </div>
        </div>

        <div className="mt-6 space-y-5">
          {has("basics") && (
            <>
              <div>
                <p className="mb-2 text-sm font-semibold text-slate-800 dark:text-slate-200">What do you offer?</p>
                <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Kind of service">
                  {([
                    ["PANDIT", "Pandit / Purohit", "Pujas, katha, havan, sanskars, weddings", Flame],
                    ["VASTU", "Vastu consultant", "Home, plot, office & floor plan vastu", Compass],
                  ] as const).map(([v, l, h, Icon]) => (
                    <button
                      key={v}
                      type="button"
                      role="radio"
                      aria-checked={form.segment === v}
                      onClick={() => {
                        if (form.segment === v) return;
                        set("segment", v as PanditSegment);
                        // Keep only services that fit the new kind (vastu shanti puja stays for both).
                        set("services", (form.services ?? []).filter((s) => (v === "VASTU" ? s.startsWith("VASTU") || ["MUHURAT", "KUNDALI"].includes(s) : !s.startsWith("VASTU_") || s === "VASTU_SHANTI")));
                      }}
                      className={cn("flex flex-col items-start gap-1.5 rounded-2xl border-2 p-3 text-left transition sm:flex-row sm:gap-3 sm:p-4", form.segment === v ? "border-emerald-600 bg-emerald-50 dark:bg-emerald-950/30" : "border-slate-200 hover:border-slate-300 dark:border-slate-700")}
                    >
                      <Icon className={cn("mt-0.5 h-5 w-5 shrink-0", form.segment === v ? "text-emerald-600" : "text-slate-400")} />
                      <span>
                        <span className="block text-sm font-bold text-slate-900 dark:text-white">{l}</span>
                        <span className="block text-[11px] leading-snug text-slate-500 sm:text-xs">{h}</span>
                      </span>
                    </button>
                  ))}
                </div>
                <p className="mt-1.5 text-xs text-slate-500">Do both? Pick your main work here. You can still add the other kind of services later.</p>
              </div>
              <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Individual or team">
                {([
                  ["INDIVIDUAL", "Individual", "Just me", User],
                  ["TEAM", vastu ? "Firm / team" : "Mandali / team", vastu ? "Several consultants" : "Several pandits & assistants", Users],
                ] as const).map(([v, l, h, Icon]) => (
                  <button key={v} type="button" role="radio" aria-checked={form.providerType === v} onClick={() => set("providerType", v)} className={cn("flex items-center gap-2.5 rounded-2xl border-2 p-2.5 text-left transition sm:p-3", form.providerType === v ? "border-emerald-600 bg-emerald-50 dark:bg-emerald-950/30" : "border-slate-200 hover:border-slate-300 dark:border-slate-700")}>
                    <Icon className={cn("h-5 w-5 shrink-0", form.providerType === v ? "text-emerald-600" : "text-slate-400")} />
                    <span className="min-w-0">
                      <span className="block text-[13px] font-bold leading-tight text-slate-900 sm:text-sm dark:text-white">{l}</span>
                      <span className="block text-[11px] text-slate-500 sm:text-xs">{h}</span>
                    </span>
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-[1fr_6.5rem] gap-3 sm:grid-cols-2 sm:gap-4">
                <Field label={form.providerType === "TEAM" ? "Name of your team / firm" : "Your name"} required htmlFor="p-name" error={errors.displayName}>
                  <input id="p-name" className={inputCls} maxLength={120} placeholder={vastu ? "e.g. Ramesh Sharma" : "e.g. Shivnarayan Tripathi"} value={form.displayName ?? ""} onChange={(e) => set("displayName", e.target.value)} />
                </Field>
                <Field label="Experience" htmlFor="p-exp">
                  <input id="p-exp" inputMode="numeric" className={inputCls} placeholder="Years" maxLength={2} value={form.experienceYears ?? ""} onChange={(e) => set("experienceYears", toInt(e.target.value))} />
                </Field>
              </div>
              <ProfilePhotoPicker value={form.photo ?? ""} onChange={(v) => set("photo", v)} entityId={entityId} />
              <Field label="About you" htmlFor="p-about" hint={vastu ? "Your approach, kind of properties you check, remedies you suggest. 2–4 lines is enough." : "Your parampara, pujas you are known for, areas you serve. 2–4 lines is enough."}>
                <textarea id="p-about" rows={4} maxLength={3000} className={textareaCls} value={form.about ?? ""} onChange={(e) => set("about", e.target.value)} />
              </Field>
            </>
          )}

          <PartHeading n={2} show={has("location") && step.parts[0] !== "location"} title={sections.find((x) => x.id === "location")?.title} sub={sections.find((x) => x.id === "location")?.sub} />
          {has("location") && (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <CountryStateSelects
                  country={(form as { country?: string }).country ?? "India"}
                  state={form.state ?? ""}
                  onCountryChange={(name) => {
                    set("country" as keyof typeof form, name as never);
                    set("city", "");
                    set("locality", "");
                    set("pincode", "");
                  }}
                  onStateChange={(v) => {
                    // Same as the property form: a new state clears the city / locality picked under the old one.
                    if (v === (form.state ?? "")) return;
                    set("state", v);
                    set("city", "");
                    set("locality", "");
                    set("pincode", "");
                  }}
                  renderField={(label, control) => <Field label={label}>{control}</Field>}
                />
              </div>
              <Field label="City" required error={errors.city}>
                <PropertyListingCitySelector
                  selectedState={form.state || undefined}
                  countryCode={countryFromName((form as { country?: string }).country).code}
                  value={form.city ?? ""}
                  placeholder="Search your city"
                  hasError={!!errors.city}
                  onChange={(c) => {
                    if (c.name !== form.city) set("locality", "");
                    set("city", c.name);
                    if (c.state) set("state", c.state);
                  }}
                />
              </Field>
              <Field label="Locality / area" htmlFor="p-loc">
                  {form.city ? (
                    <PropertyListingLocalitySelector
                      forListing
                      countryCode={countryFromName((form as { country?: string }).country).code}
                      key={form.city}
                      value={form.locality ?? ""}
                      cityName={form.city}
                      selectedState={form.state ?? undefined}
                      placeholder="Search locality"
                      onChange={(l) => {
                        set("locality", l.name);
                        if (l.pincode && !form.pincode) set("pincode", l.pincode);
                      }}
                    />
                  ) : (
                    <input id="p-loc" className={inputCls} disabled placeholder="Choose a city first" />
                  )}
                </Field>
              <Field label="Other cities you serve" hint="People in these cities will also find you.">
                <div className="space-y-2">
                  {(form.serviceCities ?? []).length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {(form.serviceCities ?? []).map((c) => (
                        <span key={c} className="inline-flex items-center gap-1 rounded-full bg-emerald-50 py-1 pl-3 pr-1.5 text-sm font-medium text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200">
                          {c}
                          <button type="button" aria-label={`Remove ${c}`} onClick={() => set("serviceCities", (form.serviceCities ?? []).filter((x) => x !== c))} className="rounded-full p-0.5 hover:bg-emerald-100 dark:hover:bg-emerald-900">
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                  {(form.serviceCities ?? []).length < 30 && (
                    <PropertyListingCitySelector
                      key={(form.serviceCities ?? []).join("|")}
                      value=""
                      placeholder="Add a city"
                      onChange={(c) => {
                        const list = form.serviceCities ?? [];
                        if (!c.name || c.name === form.city || list.some((x) => x.toLowerCase() === c.name.toLowerCase())) return;
                        set("serviceCities", [...list, c.name]);
                      }}
                    />
                  )}
                </div>
              </Field>
              <label className="flex items-start gap-3 rounded-2xl border border-slate-200 p-3 dark:border-slate-700">
                <input type="checkbox" className="mt-1 h-4 w-4 accent-emerald-600" checked={!!form.travelsOutstation} onChange={(e) => set("travelsOutstation", e.target.checked)} />
                <span>
                  <span className="block text-sm font-bold text-slate-900 dark:text-white">I travel outstation</span>
                  <span className="block text-xs text-slate-500">For weddings, kathas or site visits in other cities (travel charged extra).</span>
                </span>
              </label>
            </>
          )}

          <PartHeading n={3} show={has("services") && step.parts[0] !== "services"} title={vastu ? "Your consultations" : "Your pujas & languages"} sub={`Tap everything you do. ${(form.services ?? []).length ? `${(form.services ?? []).length} selected.` : ""}`} />
          {has("services") && (
            <>
              <Field label={vastu ? "Consultations" : "Pujas & services"} required error={errors.services}>
                <div className="space-y-4">
                  {groups.map((g) => (
                    <div key={g.key}>
                      <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-slate-400">{g.label}</p>
                      <div className="grid grid-cols-2 gap-2 lg:grid-cols-3">
                        {ALL_SERVICE_OPTIONS.filter((o) => o.group === g.key).map((o) => {
                          const on = (form.services ?? []).includes(o.value);
                          return (
                            <button key={o.value} type="button" aria-pressed={on} onClick={() => toggleService(o.value)} title={o.hint} className={cn("relative flex items-center gap-2 rounded-xl border-2 p-2 text-left transition active:scale-[0.98] sm:items-start sm:gap-3 sm:rounded-2xl sm:p-3", on ? "border-emerald-600 bg-emerald-50 shadow-sm dark:bg-emerald-950/30" : "border-slate-200 bg-white hover:border-amber-300 hover:bg-amber-50/40 dark:border-slate-700 dark:bg-slate-900")}>
                              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-base sm:h-9 sm:w-9 sm:rounded-xl sm:text-lg dark:bg-amber-950/30" aria-hidden>{o.icon}</span>
                              <span className="min-w-0 pr-5">
                                <span className="block text-[13px] font-bold leading-tight text-slate-900 sm:text-sm dark:text-white">{o.label}</span>
                                <span className="mt-0.5 hidden text-xs leading-snug text-slate-500 sm:block">{o.hint}</span>
                              </span>
                              {on && <CheckCircle2 className="absolute right-1.5 top-1.5 h-4 w-4 text-emerald-600" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                  {!vastu && (
                    <button type="button" onClick={() => toggleService("VASTU_HOME")} className="text-xs font-semibold text-rose-600 hover:underline">
                      {(form.services ?? []).includes("VASTU_HOME") ? "✓ Also do home vastu visits" : "+ I also do home vastu visits"}
                    </button>
                  )}
                </div>
              </Field>
              <Field label="Languages" required error={errors.languages}>
                <ChipMulti options={LANGUAGE_OPTIONS} value={form.languages ?? []} onChange={(v) => set("languages", v)} />
              </Field>
              {vastu ? (
                <Field label="How do you consult?">
                  <ChipMulti options={CONSULT_MODE_OPTIONS} value={(form.consultModes ?? []) as ConsultMode[]} onChange={(v) => set("consultModes", v)} />
                </Field>
              ) : (
                <>
                  <Field label="Traditions / communities you serve">
                    <ChipMulti options={TRADITION_OPTIONS} value={form.traditions ?? []} onChange={(v) => set("traditions", v)} />
                  </Field>
                  <Field label="Online puja">
                    <ChipMulti options={CONSULT_MODE_OPTIONS.filter((o) => o.value !== "PLAN_REVIEW")} value={(form.consultModes ?? []) as ConsultMode[]} onChange={(v) => set("consultModes", v)} />
                  </Field>
                  <label className="flex items-start gap-3 rounded-2xl border border-slate-200 p-3 dark:border-slate-700">
                    <input type="checkbox" className="mt-1 h-4 w-4 accent-emerald-600" checked={!!form.samagriArranged} onChange={(e) => set("samagriArranged", e.target.checked)} />
                    <span>
                      <span className="block text-sm font-bold text-slate-900 dark:text-white">I can arrange the samagri</span>
                      <span className="block text-xs text-slate-500">Puja material brought by you, charged separately or included in dakshina.</span>
                    </span>
                  </label>
                </>
              )}
            </>
          )}

          <PartHeading n={4} show={has("pricing") && step.parts[0] !== "pricing"} title={sections.find((x) => x.id === "pricing")?.title} sub={sections.find((x) => x.id === "pricing")?.sub} />
          {has("pricing") && (
            <>
              {(form.services ?? []).length === 0 ? (
                <p className="rounded-2xl border border-dashed border-slate-300 p-4 text-sm text-slate-500 dark:border-slate-700">
                  {vastu ? "Pick your consultations above" : "Pick your pujas above"}: a fee box appears here for each one.
                </p>
              ) : (
                <ul className="space-y-3">
                  {(form.services ?? []).map((s) => {
                    const r = rate(s);
                    return (
                      <li key={s} className="rounded-2xl border border-slate-200 p-3 dark:border-slate-700">
                        <p className="text-sm font-bold text-slate-900 dark:text-white">{serviceLabel(s)}</p>
                        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                          <Field label={`From (${cur.currencySymbol})`} htmlFor={`r-f-${s}`}>
                            <input id={`r-f-${s}`} inputMode="numeric" className={cn(inputCls, "font-semibold tabular-nums")} placeholder="e.g. 2,100" value={r?.priceFrom ? r.priceFrom.toLocaleString(cur.locale) : ""} onChange={(e) => setRate(s, { priceFrom: toInt(e.target.value) ?? 0 })} />
                          </Field>
                          <Field label={`Up to (${cur.currencySymbol}, optional)`} htmlFor={`r-t-${s}`}>
                            <input id={`r-t-${s}`} inputMode="numeric" className={cn(inputCls, "tabular-nums")} placeholder="e.g. 5,100" value={r?.priceTo ? r.priceTo.toLocaleString(cur.locale) : ""} onChange={(e) => setRate(s, { priceTo: toInt(e.target.value) })} />
                          </Field>
                          {!vastu && (
                            <label className="col-span-2 flex h-11 items-center gap-2 text-xs font-semibold text-slate-600 sm:col-span-1 dark:text-slate-300">
                              <input type="checkbox" className="h-4 w-4 accent-emerald-600" checked={!!r?.samagriIncluded} onChange={(e) => setRate(s, { samagriIncluded: e.target.checked })} /> Samagri included
                            </label>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
              {errors.rateCard && <p className="text-sm font-semibold text-rose-600" role="alert">{errors.rateCard}</p>}
              <p className="text-xs text-slate-500">Services without a fee show as &quot;on request&quot;. Your lowest fee is shown on your card.</p>
            </>
          )}

          <PartHeading n={5} show={has("photos") && step.parts[0] !== "photos"} title={sections.find((x) => x.id === "photos")?.title} sub={sections.find((x) => x.id === "photos")?.sub} />
          {has("photos") && (
            <>
              <Field label="Photos" hint="Up to 30. Pujas, havans, weddings, your mandir, or sites you've checked.">
                <PhotoUploader value={form.gallery ?? []} onChange={(v) => set("gallery", v)} entityId={entityId} folder="gallery" max={30} />
              </Field>
            </>
          )}

          <PartHeading n={6} show={has("contact") && step.parts[0] !== "contact"} title={sections.find((x) => x.id === "contact")?.title} sub={sections.find((x) => x.id === "contact")?.sub} />
          {has("contact") && (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Mobile number" required htmlFor="p-phone" error={errors.phone}>
                  <div className="relative">
                    <span className="pointer-events-none absolute inset-y-1.5 left-1.5 flex items-center rounded-lg bg-slate-100 px-2.5 text-sm font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">{countryFromName((form as { country?: string }).country).phoneCode}</span>
                    <input id="p-phone" type="tel" inputMode="numeric" autoComplete="tel-national" className={cn(inputCls, "pl-16 text-base tracking-wide")} maxLength={14} value={form.phone ?? ""} onChange={(e) => set("phone", e.target.value.replace(/[^\d+\s]/g, ""))} />
                  </div>
                </Field>
                <Field label="WhatsApp (if different)" htmlFor="p-wa" error={errors.whatsapp}>
                  <input id="p-wa" type="tel" inputMode="numeric" className={inputCls} maxLength={14} value={form.whatsapp ?? ""} onChange={(e) => set("whatsapp", e.target.value.replace(/[^\d+\s]/g, ""))} />
                </Field>
                <Field label="Email" htmlFor="p-email">
                  <input id="p-email" type="email" className={inputCls} maxLength={160} value={form.email ?? ""} onChange={(e) => set("email", e.target.value)} />
                </Field>
              </div>
              <label className="flex items-start gap-3">
                <input type="checkbox" className="mt-1 h-4 w-4 accent-emerald-600" checked={!!form.showPhone} onChange={(e) => set("showPhone", e.target.checked)} />
                <span className="text-sm text-slate-700 dark:text-slate-300">
                  Let signed-in visitors see my number
                  <span className="block text-xs text-slate-500">Off: people reach you only through enquiries.</span>
                </span>
              </label>
            </>
          )}
        </div>
      </section>

      {/* Mobile: end-of-step card right under the form; the fixed bar steps aside while it is on screen. */}
      <StepEndCard
        innerRef={endRef}
        className="sm:hidden"
        step={stepIdx + 1}
        total={STEPS.length}
        isLast={stepIdx === STEPS.length - 1}
        primary={
          stepIdx < STEPS.length - 1
            ? { label: step.id === "photos" && !(form.gallery ?? []).length ? "Skip for now" : "Save & continue", onClick: () => void next(), busy: saving, disabled: busy }
            : { label: mode === "edit" ? "Save changes" : PUBLISH_COPY.button, onClick: () => void finish(), busy, disabled: busy }
        }
      />
      <div aria-hidden className="h-24 sm:hidden" />
      <div className={cn(endInView && "max-sm:pointer-events-none max-sm:translate-y-full", "fixed inset-x-0 bottom-0 z-40 flex items-center gap-2 border-t border-slate-200 bg-white/95 px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 backdrop-blur dark:border-slate-800 dark:bg-slate-950/95 sm:static sm:z-auto sm:mt-4 sm:border-0 sm:bg-transparent sm:px-0 sm:pb-0 sm:pt-0 sm:backdrop-blur-none dark:sm:bg-transparent transition-transform duration-200")}>
        {STEPS.length > 1 && <button type="button" className="hidden h-11 items-center justify-center gap-2 rounded-xl border sm:inline-flex border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200" onClick={() => go(Math.max(0, stepIdx - 1))} disabled={stepIdx === 0 || busy}>
          <ArrowLeft className="h-4 w-4" /> <span className="hidden sm:inline">Back</span>
        </button>}
        <span className="ml-auto hidden text-xs text-slate-500 sm:inline">{saving ? "Saving…" : ""}</span>
        {stepIdx < STEPS.length - 1 ? (
          <button type="button" className={cn(primaryBtn, "flex-1 sm:flex-none")} onClick={() => void next()} disabled={busy}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {step.id === "photos" && !(form.gallery ?? []).length ? "Skip for now" : "Save & continue"} <ArrowRight className="h-4 w-4" />
          </button>
        ) : (
          <button type="button" className={cn(primaryBtn, "flex-1 sm:flex-none")} onClick={() => void finish()} disabled={busy}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} {mode === "edit" ? "Save changes" : PUBLISH_COPY.button}
          </button>
        )}
      </div>
      <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-xs text-slate-500">
        <Flame className="h-3.5 w-3.5" /> {PUBLISH_COPY.note}
      </p>
    </div>
  );
}

/** Round avatar picker: small on mobile, with a camera badge. Upload works like PhotoUploader. */
function ProfilePhotoPicker({ value, onChange, entityId }: { value: string; onChange: (v: string) => void; entityId: string | number }) {
  const upload = useConstructionUpload();
  const ref = React.useRef<HTMLInputElement>(null);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const pick = async (files: FileList | null) => {
    const f = files ? imagesOnly(files)[0] : undefined;
    if (!f) return;
    setError(null);
    setBusy(true);
    try {
      onChange(await upload(f, entityId, "photo"));
    } catch (e) {
      reportPhotoError((e as Error).message);
      setError((e as Error).message);
    } finally {
      setBusy(false);
      if (ref.current) ref.current.value = "";
    }
  };
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-amber-100 bg-gradient-to-r from-amber-50 to-orange-50 p-3 dark:border-amber-900/40 dark:from-amber-950/20 dark:to-orange-950/20">
      <button
        type="button"
        onClick={() => ref.current?.click()}
        disabled={busy}
        aria-label={value ? "Change profile photo" : "Add profile photo"}
        className="relative h-20 w-20 shrink-0 rounded-full bg-white ring-2 ring-amber-300 ring-offset-2 transition hover:ring-amber-500 disabled:opacity-70 dark:bg-slate-800 dark:ring-offset-slate-900"
      >
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value} alt="Profile photo" className="h-full w-full rounded-full object-cover" />
        ) : (
          <User className="mx-auto h-9 w-9 text-amber-400" />
        )}
        <span className="absolute -bottom-0.5 -right-0.5 flex h-7 w-7 items-center justify-center rounded-full bg-amber-600 text-white shadow ring-2 ring-white dark:ring-slate-900">
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Camera className="h-3.5 w-3.5" />}
        </span>
      </button>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold text-slate-900 dark:text-white">Profile photo</p>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">A clear face photo builds trust with families.</p>
        <div className="mt-2 flex gap-3 text-xs font-semibold">
          <button type="button" onClick={() => ref.current?.click()} disabled={busy} className="text-amber-700 hover:underline dark:text-amber-400">
            {busy ? "Uploading…" : value ? "Change" : "Upload photo"}
          </button>
          {value && !busy && (
            <button type="button" onClick={() => onChange("")} className="text-slate-500 hover:text-rose-600">Remove</button>
          )}
        </div>
        {error && <p className="mt-1 text-xs font-medium text-rose-600" role="alert">{error}</p>}
      </div>
      <input ref={ref} type="file" accept={IMAGE_ACCEPT} hidden onChange={(e) => void pick(e.target.files)} />
    </div>
  );
}

function StepBadge({ n }: { n: number }) {
  return (
    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-amber-500 to-orange-600 text-xs font-black text-white shadow-sm">{n}</span>
  );
}

/** Section divider on the one-page form: numbered badge, title, short line. */
function PartHeading({ n, show, title, sub }: { n: number; show: boolean; title?: string; sub?: string }) {
  if (!show || !title) return null;
  return (
    <div className="flex items-start gap-3 border-t border-slate-100 pt-6 dark:border-slate-800">
      <StepBadge n={n} />
      <div>
        <h3 className="text-lg font-bold tracking-tight text-slate-950 dark:text-white">{title}</h3>
        {sub && <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">{sub}</p>}
      </div>
    </div>
  );
}

