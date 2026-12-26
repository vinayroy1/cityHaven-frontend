"use client";

import { StepTrack } from "@/components/listingEngine/StepTrack";
import { StepEndCard, useInView } from "@/components/listingEngine/StepEndCard";
import { useListingFunnel } from "@/lib/listingFunnel";
import { submitCopy, toastSubmitOutcome } from "@/lib/listingReview";
import { SearchableSelect } from "@/components/propertyListing/SearchableSelect";
import React from "react";
import { registerBackHandler } from "@/lib/navigation/backNavigation";
import { ArrowLeft, ArrowRight, Building2, Home, Landmark, CheckCircle2, HardHat, Loader2, Plus, Send, Trash2, User, X } from "lucide-react";
import { toast } from "sonner";
import { CountryStateSelects, countryFromName } from "@/components/propertyListing/CountryStateSelects";
import { PropertyListingCitySelector } from "@/components/propertyListing/PropertyListingCitySelector";
import { PropertyListingLocalitySelector } from "@/components/propertyListing/PropertyListingLocalitySelector";
import { getStoredUserContact } from "@/lib/auth/storedUser";
import { getAuthToken } from "@/lib/auth/assistedSession";
import { requestListingSignup } from "@/lib/quickSignup";
import { loginUrlForCurrentPage } from "@/lib/auth/loginRedirect";
import { groupWizardSections, WizardPartHeading } from "@/components/common/wizardPages";

/**
 * 2 pages: company + location + contact first (everything a customer needs to reach you), then
 * services + pricing + photos with the publish button. No separate review page.
 * Logged out: nothing is saved until publish, where the signup popup opens pre-filled with the
 * name, mobile and email from page 1.
 */
const CONSTRUCTION_PAGE_GROUPS = [["basics", "location", "contact"], ["services", "pricing", "photos"]] as const;
import { cn } from "@/components/ui/utils";
import { useSaveMyConstructionMutation, useSubmitMyConstructionMutation } from "@/features/construction/api";
import {
  BUILDING_TYPE_OPTIONS,
  CERTIFICATION_OPTIONS,
  CLIENT_SUGGESTIONS,
  EQUIPMENT_SUGGESTIONS,
  IN_HOUSE_OPTIONS,
  MATERIAL_GROUPS,
  PACKAGE_PRESETS,
  SECTOR_OPTIONS,
  SERVICE_OPTIONS,
  turnoverOptions,
  projectValueUnits,
} from "@/features/construction/options";
import type { ConstructionPackage, ConstructionSave, ConstructionSegment, ContractorRegistration, MyConstruction, TurnoverBand } from "@/features/construction/types";
import { ChipMulti, Field, PhotoUploader, TagInput, inputCls, primaryBtn, secondaryBtn, textareaCls, toInt } from "./ui";
import { isCreditGateError } from "@/lib/quickSignup";
import { isValidAnyPhone } from "@/lib/money";
import { isDefaultCountry } from "@/config/countries";

type StepId = "basics" | "location" | "services" | "pricing" | "photos" | "contact";
type Step = { id: StepId; label: string; title: string; sub: string };
const STEPS: Step[] = [
  { id: "basics", label: "Business", title: "Tell us about your business", sub: "This is what customers see first." },
  { id: "location", label: "Location", title: "Where do you work?", sub: "Customers search by city." },
  { id: "services", label: "Services", title: "What do you build?", sub: "Pick everything you take on." },
  { id: "pricing", label: "Pricing", title: "How do you charge?", sub: "Per sq.ft package rates help customers compare. You can also choose 'price on request'." },
  { id: "photos", label: "Photos & publish", title: "Show your work", sub: "Optional, but listings with photos get far more enquiries." },
  { id: "contact", label: "Contact", title: "How should customers reach you?", sub: "Customers call or WhatsApp you on this number." },
];

/** Same step ids (readiness items point at them), wording for infrastructure / govt contractors. */
const INFRA_STEPS: Step[] = [
  { id: "basics", label: "Company", title: "Tell us about your company", sub: "Departments, developers and partners see this first." },
  { id: "location", label: "Location", title: "Where are you based?", sub: "Head office, and the states or cities you take work in." },
  { id: "services", label: "Sectors", title: "What kind of projects do you execute?", sub: "Pick every sector you have done or bid for." },
  { id: "pricing", label: "Credentials", title: "Registrations & capacity", sub: "Contractor class, turnover and clients help you get trusted faster. All optional." },
  { id: "photos", label: "Photos & publish", title: "Show your sites", sub: "Roads, buildings, plants, machinery: anything you've executed." },
  { id: "contact", label: "Contact", title: "How should people reach you?", sub: "Departments and partners reach you on this number." },
];

/** A mobile in the profile's country, or any supported country written with its code. */
const phoneOk = (raw: string, f: { country?: string }) => isValidAnyPhone(raw, countryFromName(f.country).code);
const cleanPhone = (s: string) => s.replace(/[\s()-]/g, "");

function initialForm(d: MyConstruction | undefined): ConstructionSave {
  const p = d?.profile;
  const me = getStoredUserContact();
  const urlSegment = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("segment") === "INFRA" ? "INFRA" : null;
  return {
    segment: p?.segment ?? urlSegment ?? "RESIDENTIAL",
    sectors: p?.sectors ?? [],
    registrations: p?.registrations ?? [],
    turnoverBand: p?.turnoverBand ?? null,
    maxContractCr: p?.maxContractCr ?? null,
    certifications: p?.certifications ?? [],
    majorClients: p?.majorClients ?? [],
    equipment: p?.equipment ?? [],
    providerType: p?.providerType ?? "COMPANY",
    businessName: p?.businessName && p.businessName !== "My construction company" ? p.businessName : "",
    ownerName: p?.ownerName ?? me?.name ?? "",
    yearEstablished: p?.yearEstablished ?? null,
    teamSize: p?.teamSize ?? null,
    logo: p?.logo ?? "",
    about: p?.about ?? "",
    ...({ country: (p as { country?: string } | null)?.country ?? "India" } as Record<string, unknown>),
    state: p?.state ?? "",
    city: p?.city ?? "",
    locality: p?.locality ?? "",
    address: p?.address ?? "",
    pincode: p?.pincode ?? "",
    serviceCities: p?.serviceCities ?? [],
    services: p?.services ?? [],
    buildingTypes: p?.buildingTypes ?? [],
    inHouse: p?.inHouse ?? [],
    typicalDurationMonths: p?.typicalDurationMonths ?? null,
    maxConcurrentProjects: p?.maxConcurrentProjects ?? null,
    quoteOnly: p?.quoteOnly ?? false,
    packages: p?.packages?.length ? p.packages : PACKAGE_PRESETS.map((x) => ({ ...x, includes: [...x.includes] })),
    workGallery: p?.workGallery ?? [],
    materials: p?.materials ?? {},
    structuralWarrantyYears: p?.structuralWarrantyYears ?? null,
    waterproofingWarrantyYears: p?.waterproofingWarrantyYears ?? null,
    phone: p?.phone ?? me?.mobileNumber ?? "",
    whatsapp: p?.whatsapp ?? "",
    email: p?.email ?? me?.email ?? "",
    showPhone: p?.showPhone ?? true,
    gstin: p?.gstin ?? "",
  };
}

/** Only packages with a rate are saved; empty preset rows are dropped. */
const savablePackages = (pk: ConstructionPackage[] = []) =>
  pk.filter((x) => x.name.trim() && x.ratePerSqft >= 100).map((x) => ({ ...x, includes: x.includes.filter((i) => i.trim()) }));

function stepErrors(step: StepId, f: ConstructionSave): Record<string, string> {
  const e: Record<string, string> = {};
  if (f.segment === "INFRA") {
    if (step === "basics" && !f.businessName?.trim()) e.businessName = "Enter your company name";
    if (step === "location" && !f.city?.trim()) e.city = "Choose your head office city";
    if (step === "services" && !(f.sectors ?? []).length) e.sectors = "Pick at least one sector";
    if (step === "pricing" && (f.registrations ?? []).some((r) => !r.authority.trim())) e.registrations = "Enter the department for each registration, or remove the empty row";
    if (step === "contact" && !phoneOk(cleanPhone(f.phone ?? ""), f as { country?: string })) e.phone = "Enter a valid mobile number";
    if (step === "contact" && f.whatsapp && !phoneOk(cleanPhone(f.whatsapp), f as { country?: string })) e.whatsapp = "Enter a valid WhatsApp number or leave it empty";
    return e;
  }
  if (step === "basics" && !f.businessName?.trim()) e.businessName = "Enter your business name";
  if (step === "location" && !f.city?.trim()) e.city = "Choose your city";
  if (step === "services" && !(f.services ?? []).length) e.services = "Pick at least one service";
  if (step === "pricing" && !f.quoteOnly && !savablePackages(f.packages).length) e.packages = "Add a rate (100 or more per sq.ft) to at least one package, or choose 'price on request'";
  if (step === "contact" && !phoneOk(cleanPhone(f.phone ?? ""), f as { country?: string })) e.phone = "Enter a valid mobile number";
  if (step === "contact" && f.whatsapp && !phoneOk(cleanPhone(f.whatsapp), f as { country?: string })) e.whatsapp = "Enter a valid WhatsApp number or leave it empty";
  if (step === "contact" && (f.ownerName ?? "").trim().length < 2) e.ownerName = "Enter your name";
  return e;
}

/**
 * `setup`: first-time flow ending in "Submit for approval".
 * `edit`: same steps for a submitted / live listing; the last step just saves.
 */
/** A value saved in crore / lakh, shown in the country's unit (x per stored unit). */
const inUnit = (stored: number | null | undefined, per: number) => (stored == null ? "" : String(Number((stored * per).toFixed(4))));
const fromUnit = (typed: string, per: number) => (typed ? Number(typed.replace(/[^\d.]/g, "")) / per || null : null);

export function ConstructionWizard({ data, onDone, onCreated, mode = "setup" }: { data: MyConstruction | undefined; onDone?: () => void; onCreated?: (id: number) => void; mode?: "setup" | "edit" }) {
  const [form, setForm] = React.useState<ConstructionSave>(() => initialForm(data));
  // Currency and number style of the business's country (India: rupees, 12,34,567).
  const cur = countryFromName((form as { country?: string }).country);
  const [stepIdx, setStepIdx] = React.useState(0);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [save, { isLoading: saving }] = useSaveMyConstructionMutation();
  const [endRef, endInView] = useInView();
  const [submit, { isLoading: submitting }] = useSubmitMyConstructionMutation();
  const infra = form.segment === "INFRA";
  // 6 sections on 2 pages: Company + Location + Contact, Services + Pricing + Photos & publish.
  const sections = infra ? INFRA_STEPS : STEPS;
  const steps = groupWizardSections(sections, CONSTRUCTION_PAGE_GROUPS, { basics: `${sections[0].label} & contact`, services: infra ? "Projects & photos" : "Services, pricing & photos" });
  const step = steps[stepIdx];
  // Funnel tracking for first-time setup (not edits); inline field errors are recorded as blockers.
  const funnelSteps = steps.map((s) => s.label);
  const funnel = useListingFunnel("construction", { steps: funnelSteps, stepIndex: stepIdx, disabled: mode === "edit" });
  React.useEffect(() => {
    const fields = Object.keys(errors);
    if (fields.length) funnel.error({ fields });
  }, [errors, funnel]);
  const has = (id: StepId) => step.parts.includes(id);
  const set = <K extends keyof ConstructionSave>(k: K, v: ConstructionSave[K]) => {
    setForm((x) => ({ ...x, [k]: v }));
    setErrors((e) => {
      if (!(k in e)) return e;
      const rest = { ...e };
      delete rest[k as string];
      return rest;
    });
  };
  const entityId = data?.profile?.id ?? "draft";
  // Id of a listing created by this wizard's first save, so later steps update it instead of making another.
  const createdId = React.useRef<number | null>(null);
  const top = React.useRef<HTMLDivElement>(null);

  const payload = (): ConstructionSave => ({
    ...form,
    phone: form.phone ? cleanPhone(form.phone) : form.phone,
    whatsapp: form.whatsapp ? cleanPhone(form.whatsapp) : "",
    packages: savablePackages(form.packages),
    registrations: (form.registrations ?? []).filter((r) => r.authority.trim()),
    businessName: form.businessName?.trim() || undefined,
    city: form.city?.trim() || undefined,
  });

  const persist = async () => {
    try {
      const res = await save({ profileId: createdId.current ?? data?.profile?.id ?? "new", body: payload() }).unwrap();
      if (res.profile && !createdId.current && !data?.profile?.id) {
        createdId.current = res.profile.id;
        onCreated?.(res.profile.id);
      }
      return res;
    } catch (err) {
      if (isCreditGateError((err as { data?: unknown })?.data)) return null; // verify popup / buy-credits message already shown
      const msg = (err as { data?: { message?: string } })?.data?.message;
      toast.error(msg || "Couldn't save. Check your connection and try again.");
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

  /** Marks every problem on the page (red outline + note per field), says how many, and scrolls to the first. */
  const showErrors = (e: Record<string, string>) => {
    setErrors(e);
    const n = Object.keys(e).length;
    toast.error(n === 1 ? Object.values(e)[0] : `${n} things to fix: ${Object.values(e)[0]}…`);
    setTimeout(() => document.querySelector('[data-field-error="true"]')?.scrollIntoView({ behavior: "smooth", block: "center" }), 80);
  };

  const next = async () => {
    const e = Object.assign({}, ...step.parts.map((p) => stepErrors(p, form)));
    if (Object.keys(e).length) {
      showErrors(e);
      return;
    }
    // Logged out: keep going without saving; everything is saved at publish, after sign-up.
    if (!getAuthToken() && mode === "setup") {
      if (stepIdx === 0) funnel.contact(cleanPhone(form.phone ?? ""), form.email?.trim() || undefined, form.ownerName?.trim() || undefined);
      go(stepIdx + 1);
      return;
    }
    const saved = await persist();
    if (!saved) return;
    if (stepIdx < steps.length - 1) go(stepIdx + 1);
  };

  const finish = async () => {
    // Every page was validated on "continue"; re-check them all (e.g. after jumping back) and open the first with a problem.
    for (let i = 0; i < steps.length; i++) {
      const e = Object.assign({}, ...steps[i].parts.map((p) => stepErrors(p, form)));
      if (Object.keys(e).length) {
        go(i);
        showErrors(e);
        return;
      }
    }
    if (!getAuthToken()) {
      const ok = await requestListingSignup("your listing", loginUrlForCurrentPage(), {
        name: form.ownerName?.trim() || undefined,
        mobile: cleanPhone(form.phone ?? "") || undefined,
        email: form.email?.trim() || undefined,
      });
      if (!ok) return;
    }
    const saved = await persist();
    if (!saved) return;
    if (mode === "edit") {
      toast.success("Changes saved");
      onDone?.();
      return;
    }
    if (!saved.readiness.canSubmit) {
      const first = saved.readiness.items.find((i) => i.required && !i.done);
      toast.error(`Please add: ${saved.readiness.items.filter((i) => i.required && !i.done).map((i) => i.label).join(", ")}`);
      const idx = steps.findIndex((s) => s.parts.includes(first?.step as StepId));
      if (idx >= 0) go(idx);
      return;
    }
    try {
      toastSubmitOutcome(await submit(saved.profile!.id).unwrap());
      funnel.published(saved.profile!.id);
      onDone?.();
    } catch (err) {
      if (isCreditGateError((err as { data?: unknown })?.data)) return; // verify popup / buy-credits message already shown
      toast.error((err as { data?: { message?: string } })?.data?.message || "Couldn't submit. Please try again.");
    }
  };

  const copy = submitCopy(data?.reviewRequired);
  const busy = saving || submitting;

  return (
    <div ref={top} data-listing-form className="scroll-mt-24">
      {/* Progress */}
      <div className="mb-5 rounded-2xl border border-slate-200 bg-white p-2 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <StepTrack steps={steps} current={stepIdx} maxVisited={stepIdx} onNavigate={(i) => i < stepIdx && go(i)} />
      </div>

      <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-7 dark:border-slate-800 dark:bg-slate-900">
        <p className="text-xs font-semibold uppercase tracking-wider text-rose-600">Step {stepIdx + 1} of {steps.length}</p>
        <h2 className="mt-1 text-xl font-black tracking-tight text-slate-950 sm:text-2xl dark:text-white">{step.title}</h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{step.sub}</p>

        <div className="mt-6 space-y-5">
          {has("basics") && (
            <>
              <div>
                <p className="mb-2 text-sm font-semibold text-slate-800 dark:text-slate-200">What kind of work do you do?</p>
                <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Kind of work">
                  {([
                    ["RESIDENTIAL", "Homes & buildings", "Houses, villas, apartments, shops for private clients", Home],
                    ["INFRA", "Infrastructure / Govt contracts", "Roads, bridges, hospitals, schools, water, EPC", Landmark],
                  ] as const).map(([v, l, h, Icon]) => (
                    <button
                      key={v}
                      type="button"
                      role="radio"
                      aria-checked={form.segment === v}
                      onClick={() => {
                        set("segment", v as ConstructionSegment);
                        if (v === "INFRA") set("providerType", "COMPANY");
                      }}
                      className={cn(
                        "flex items-start gap-3 rounded-2xl border-2 p-3 text-left transition sm:p-4",
                        form.segment === v ? "border-emerald-600 bg-emerald-50/60 dark:bg-emerald-950/30" : "border-slate-200 hover:border-slate-300 dark:border-slate-700",
                      )}
                    >
                      <Icon className={cn("mt-0.5 h-5 w-5 shrink-0", form.segment === v ? "text-emerald-600" : "text-slate-400")} />
                      <span>
                        <span className="block text-sm font-bold text-slate-900 dark:text-white">{l}</span>
                        <span className="block text-xs text-slate-500">{h}</span>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Business type">
                {([
                  ["COMPANY", infra ? "Company / firm" : "Construction company", infra ? "Pvt Ltd, LLP, partnership, proprietorship" : "Registered firm or builder", Building2],
                  ["INDIVIDUAL", infra ? "Individual contractor" : "Independent contractor", infra ? "Registered contractor in own name" : "Thekedar / small team", User],
                ] as const).map(([v, l, h, Icon]) => (
                  <button
                    key={v}
                    type="button"
                    role="radio"
                    aria-checked={form.providerType === v}
                    onClick={() => set("providerType", v)}
                    className={cn(
                      "flex flex-col gap-1 rounded-2xl border-2 p-3 text-left transition sm:p-4",
                      form.providerType === v ? "border-emerald-600 bg-emerald-50/60 dark:bg-emerald-950/30" : "border-slate-200 hover:border-slate-300 dark:border-slate-700",
                    )}
                  >
                    <Icon className={cn("h-5 w-5", form.providerType === v ? "text-emerald-600" : "text-slate-400")} />
                    <span className="text-sm font-bold text-slate-900 dark:text-white">{l}</span>
                    <span className="text-xs text-slate-500">{h}</span>
                  </button>
                ))}
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Business name" required htmlFor="c-name" error={errors.businessName}>
                  <input id="c-name" className={inputCls} maxLength={120} placeholder={infra ? "e.g. Shree Ram Infra Projects Pvt Ltd" : "e.g. Shree Ram Constructions"} value={form.businessName ?? ""} onChange={(e) => set("businessName", e.target.value)} />
                </Field>
                <Field label="Working since (year)" htmlFor="c-year">
                  <input id="c-year" inputMode="numeric" className={inputCls} placeholder="e.g. 2012" maxLength={4} value={form.yearEstablished ?? ""} onChange={(e) => set("yearEstablished", toInt(e.target.value))} />
                </Field>
                <Field label="Team size" htmlFor="c-team">
                  <input id="c-team" inputMode="numeric" className={inputCls} placeholder="e.g. 25" value={form.teamSize ?? ""} onChange={(e) => set("teamSize", toInt(e.target.value))} />
                </Field>
              </div>
              <Field label="Logo or your photo" hint="Square image works best.">
                <PhotoUploader single value={form.logo ? [form.logo] : []} onChange={(v) => set("logo", v[0] ?? "")} entityId={entityId} folder="logo" label="Upload logo" />
              </Field>
              <Field label="About your company" htmlFor="c-about" hint={infra ? "Key projects, departments you work with, states you cover. 2–4 lines is enough." : "Experience, kind of homes you build, areas you cover. 2–4 lines is enough."}>
                <textarea id="c-about" rows={4} maxLength={3000} className={textareaCls} value={form.about ?? ""} onChange={(e) => set("about", e.target.value)} />
              </Field>
            </>
          )}

          <WizardPartHeading page={step} part="location" sections={sections} />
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
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Locality / area" htmlFor="c-loc">
                  {form.city ? (
                    <PropertyListingLocalitySelector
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
                    <input id="c-loc" className={inputCls} disabled placeholder="Choose a city first" />
                  )}
                </Field>
                <Field label="Pincode" htmlFor="c-pin">
                  <input id="c-pin" inputMode="numeric" maxLength={6} className={inputCls} value={form.pincode ?? ""} onChange={(e) => set("pincode", e.target.value.replace(/\D/g, ""))} />
                </Field>
              </div>
              <Field label="Office address" htmlFor="c-addr" hint="Not shown publicly in full. Helps us verify your business.">
                <input id="c-addr" className={inputCls} maxLength={300} value={form.address ?? ""} onChange={(e) => set("address", e.target.value)} />
              </Field>
              <Field label={infra ? "Other cities / districts you take work in" : "Other cities you work in"} hint={infra ? "You will also appear in these cities." : "Customers in these cities will also find you."}>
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
            </>
          )}

          {has("services") && infra && (
            <>
              <Field label="Sectors" required error={errors.sectors}>
                <div className="grid gap-2 sm:grid-cols-2">
                  {SECTOR_OPTIONS.map((o) => {
                    const on = (form.sectors ?? []).includes(o.value);
                    return (
                      <button
                        key={o.value}
                        type="button"
                        aria-pressed={on}
                        onClick={() => set("sectors", on ? (form.sectors ?? []).filter((x) => x !== o.value) : [...(form.sectors ?? []), o.value])}
                        className={cn(
                          "flex items-start gap-3 rounded-2xl border-2 p-3 text-left transition",
                          on ? "border-emerald-600 bg-emerald-50/60 dark:bg-emerald-950/30" : "border-slate-200 hover:border-slate-300 dark:border-slate-700",
                        )}
                      >
                        <span className="text-xl" aria-hidden>{o.icon}</span>
                        <span className="min-w-0">
                          <span className="block text-sm font-bold text-slate-900 dark:text-white">{o.label}</span>
                          <span className="block text-xs text-slate-500">{o.hint}</span>
                        </span>
                        {on && <CheckCircle2 className="ml-auto h-5 w-5 shrink-0 text-emerald-600" />}
                      </button>
                    );
                  })}
                </div>
              </Field>
              <Field label="In-house team & support">
                <ChipMulti options={IN_HOUSE_OPTIONS.filter((o) => o.value !== "3D_ELEVATION")} value={form.inHouse ?? []} onChange={(v) => set("inHouse", v)} />
              </Field>
              <Field label="Machinery & plants you own" hint="Tap a suggestion or type your own.">
                <TagInput value={form.equipment ?? []} max={30} suggestions={EQUIPMENT_SUGGESTIONS} placeholder="e.g. Hot mix plant" onChange={(v) => set("equipment", v)} />
              </Field>
              <Field label="Projects you can run at once" htmlFor="c-conc">
                <input id="c-conc" inputMode="numeric" className={inputCls} placeholder="e.g. 4" value={form.maxConcurrentProjects ?? ""} onChange={(e) => set("maxConcurrentProjects", toInt(e.target.value))} />
              </Field>
            </>
          )}

          {has("services") && !infra && (
            <>
              <Field label="Services" required error={errors.services}>
                <div className="grid gap-2 sm:grid-cols-2">
                  {SERVICE_OPTIONS.map((o) => {
                    const on = (form.services ?? []).includes(o.value);
                    return (
                      <button
                        key={o.value}
                        type="button"
                        aria-pressed={on}
                        onClick={() => set("services", on ? (form.services ?? []).filter((x) => x !== o.value) : [...(form.services ?? []), o.value])}
                        className={cn(
                          "flex items-start gap-3 rounded-2xl border-2 p-3 text-left transition",
                          on ? "border-emerald-600 bg-emerald-50/60 dark:bg-emerald-950/30" : "border-slate-200 hover:border-slate-300 dark:border-slate-700",
                        )}
                      >
                        <span className="text-xl" aria-hidden>{o.icon}</span>
                        <span className="min-w-0">
                          <span className="block text-sm font-bold text-slate-900 dark:text-white">{o.label}</span>
                          <span className="block text-xs text-slate-500">{o.hint}</span>
                        </span>
                        {on && <CheckCircle2 className="ml-auto h-5 w-5 shrink-0 text-emerald-600" />}
                      </button>
                    );
                  })}
                </div>
              </Field>
              <Field label="Buildings you construct">
                <ChipMulti options={BUILDING_TYPE_OPTIONS} value={form.buildingTypes ?? []} onChange={(v) => set("buildingTypes", v)} />
              </Field>
              <Field label="In-house team & support">
                <ChipMulti options={IN_HOUSE_OPTIONS} value={form.inHouse ?? []} onChange={(v) => set("inHouse", v)} />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Typical time to build a G+1 house (months)" htmlFor="c-dur">
                  <input id="c-dur" inputMode="numeric" className={inputCls} placeholder="e.g. 8" value={form.typicalDurationMonths ?? ""} onChange={(e) => set("typicalDurationMonths", toInt(e.target.value))} />
                </Field>
                <Field label="Projects you can run at once" htmlFor="c-conc">
                  <input id="c-conc" inputMode="numeric" className={inputCls} placeholder="e.g. 5" value={form.maxConcurrentProjects ?? ""} onChange={(e) => set("maxConcurrentProjects", toInt(e.target.value))} />
                </Field>
              </div>
            </>
          )}

          <WizardPartHeading page={step} part="pricing" sections={sections} />
          {has("pricing") && infra && (
            <>
              <Field label="Contractor registrations" hint="e.g. Bihar PWD — Class I, CPWD — Class II, MES — Class A." error={errors.registrations}>
                <div className="space-y-2">
                  {(form.registrations ?? []).map((r, i) => {
                    const upd = (patch: Partial<ContractorRegistration>) => set("registrations", (form.registrations ?? []).map((x, j) => (j === i ? { ...x, ...patch } : x)));
                    return (
                      <div key={i} className="grid grid-cols-[1fr_auto] gap-2 rounded-2xl border border-slate-200 p-2 sm:grid-cols-[1.4fr_1fr_1fr_auto] dark:border-slate-700">
                        <input aria-label="Department / authority" className={inputCls} maxLength={120} placeholder="Department, e.g. Bihar PWD" value={r.authority} onChange={(e) => upd({ authority: e.target.value })} />
                        <button type="button" aria-label="Remove registration" onClick={() => set("registrations", (form.registrations ?? []).filter((_, j) => j !== i))} className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-400 hover:bg-rose-50 hover:text-rose-600 sm:order-last">
                          <Trash2 className="h-4 w-4" />
                        </button>
                        <input aria-label="Class" className={inputCls} maxLength={40} placeholder="Class, e.g. Class I" value={r.contractorClass ?? ""} onChange={(e) => upd({ contractorClass: e.target.value })} />
                        <input aria-label="Registration number" className={inputCls} maxLength={60} placeholder="Reg. no. (optional)" value={r.number ?? ""} onChange={(e) => upd({ number: e.target.value })} />
                      </div>
                    );
                  })}
                  {(form.registrations ?? []).length < 10 && (
                    <button type="button" className={secondaryBtn} onClick={() => set("registrations", [...(form.registrations ?? []), { authority: "", contractorClass: "", number: "" }])}>
                      <Plus className="h-4 w-4" /> Add registration
                    </button>
                  )}
                </div>
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Annual turnover" htmlFor="c-turn">
                  <SearchableSelect id="c-turn" value={form.turnoverBand ?? ""} onChange={(v) => set("turnoverBand", (v || null) as TurnoverBand | null)} options={turnoverOptions(cur.code).map((o) => ({ value: o.value, label: o.label }))} placeholder="Prefer not to say" />
                </Field>
                <Field label={`Largest single contract (${projectValueUnits(cur.code).contractLabel})`} htmlFor="c-maxcr">
                  <input
                    id="c-maxcr"
                    inputMode="decimal"
                    className={inputCls}
                    placeholder="e.g. 85"
                    value={inUnit(form.maxContractCr, projectValueUnits(cur.code).contractPerStored)}
                    onChange={(e) => set("maxContractCr", fromUnit(e.target.value, projectValueUnits(cur.code).contractPerStored))}
                  />
                </Field>
              </div>
              <Field label="Departments & clients you've worked for" hint="Tap a suggestion or type your own.">
                <TagInput value={form.majorClients ?? []} max={20} suggestions={CLIENT_SUGGESTIONS} placeholder="e.g. NHAI, Bihar BSRDC" onChange={(v) => set("majorClients", v)} />
              </Field>
              <Field label="Certifications">
                <ChipMulti options={CERTIFICATION_OPTIONS} value={form.certifications ?? []} onChange={(v) => set("certifications", v)} />
              </Field>
            </>
          )}

          {has("pricing") && !infra && (
            <>
              <label className="flex items-start gap-3 rounded-2xl border border-slate-200 p-3 dark:border-slate-700">
                <input type="checkbox" className="mt-1 h-4 w-4 accent-emerald-600" checked={!!form.quoteOnly} onChange={(e) => set("quoteOnly", e.target.checked)} />
                <span>
                  <span className="block text-sm font-bold text-slate-900 dark:text-white">Price on request</span>
                  <span className="block text-xs text-slate-500">Don&apos;t show rates; customers ask for a quote. Listings with rates usually get more enquiries.</span>
                </span>
              </label>
              {!form.quoteOnly && (
                <div className="space-y-3">
                  {(form.packages ?? []).map((pk, i) => (
                    <div key={i} className="rounded-2xl border border-slate-200 p-3 sm:p-4 dark:border-slate-700">
                      <div className="grid grid-cols-[1fr_auto] items-end gap-3 sm:grid-cols-[1fr_200px_auto]">
                        <Field label="Package name" htmlFor={`pk-n-${i}`}>
                          <input id={`pk-n-${i}`} className={inputCls} maxLength={40} value={pk.name} onChange={(e) => set("packages", (form.packages ?? []).map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
                        </Field>
                        <button
                          type="button"
                          aria-label={`Remove ${pk.name || "package"}`}
                          onClick={() => set("packages", (form.packages ?? []).filter((_, j) => j !== i))}
                          className="mb-0.5 flex h-11 w-11 items-center justify-center rounded-xl text-slate-400 hover:bg-rose-50 hover:text-rose-600 sm:order-last"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                        <Field label={`Rate (${cur.currencySymbol} per sq.ft)`} htmlFor={`pk-r-${i}`}>
                          <div className="relative">
                            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">{cur.currencySymbol}</span>
                            <input
                              id={`pk-r-${i}`}
                              inputMode="numeric"
                              className={cn(inputCls, "pl-7 font-semibold tabular-nums")}
                              placeholder="e.g. 1,850"
                              value={pk.ratePerSqft ? pk.ratePerSqft.toLocaleString(cur.locale) : ""}
                              onChange={(e) => set("packages", (form.packages ?? []).map((x, j) => (j === i ? { ...x, ratePerSqft: toInt(e.target.value) ?? 0 } : x)))}
                            />
                          </div>
                        </Field>
                      </div>
                      <div className="mt-3">
                        <p className="mb-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">What&apos;s included</p>
                        <TagInput value={pk.includes} max={20} placeholder="e.g. UltraTech cement, Tata Tiscon steel" onChange={(v) => set("packages", (form.packages ?? []).map((x, j) => (j === i ? { ...x, includes: v } : x)))} />
                      </div>
                    </div>
                  ))}
                  {(form.packages ?? []).length < 6 && (
                    <button type="button" className={secondaryBtn} onClick={() => set("packages", [...(form.packages ?? []), { name: "", ratePerSqft: 0, includes: [] }])}>
                      <Plus className="h-4 w-4" /> Add package
                    </button>
                  )}
                  {errors.packages && <p className="text-sm font-semibold text-rose-600" role="alert">{errors.packages}</p>}
                  <p className="text-xs text-slate-500">
                    Packages without a rate are not shown.
                    {/* Market guidance is for India only. */}
                    {isDefaultCountry(cur.code) && " Typical turnkey rates: ₹1,500–₹2,800 per sq.ft depending on city and finish."}
                  </p>
                </div>
              )}
            </>
          )}

          {has("photos") && (
            <>
              <Field label={infra ? "Site & project photos" : "Photos of homes you've built"} hint={infra ? "Up to 20. Completed works, ongoing sites, plants and machinery." : "Up to 20. Site progress and finished houses both work."}>
                <PhotoUploader value={form.workGallery ?? []} onChange={(v) => set("workGallery", v)} entityId={entityId} folder="gallery" max={20} />
              </Field>
              {!infra && (
              <>
              <div className="rounded-2xl border border-slate-200 p-4 dark:border-slate-700">
                <p className="text-sm font-bold text-slate-900 dark:text-white">Materials & brands you use</p>
                <p className="mb-3 text-xs text-slate-500">Optional. Tap a suggestion or type your own.</p>
                <div className="space-y-4">
                  {MATERIAL_GROUPS.slice(0, 3).map((g) => (
                    <Field key={g.key} label={g.label}>
                      <TagInput
                        value={(form.materials ?? {})[g.key] ?? []}
                        suggestions={g.suggestions}
                        onChange={(v) => set("materials", { ...(form.materials ?? {}), [g.key]: v })}
                      />
                    </Field>
                  ))}
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Structural warranty (years)" htmlFor="c-sw">
                  <input id="c-sw" inputMode="numeric" className={inputCls} placeholder="e.g. 10" value={form.structuralWarrantyYears ?? ""} onChange={(e) => set("structuralWarrantyYears", toInt(e.target.value))} />
                </Field>
                <Field label="Waterproofing warranty (years)" htmlFor="c-ww">
                  <input id="c-ww" inputMode="numeric" className={inputCls} placeholder="e.g. 5" value={form.waterproofingWarrantyYears ?? ""} onChange={(e) => set("waterproofingWarrantyYears", toInt(e.target.value))} />
                </Field>
              </div>
              </>
              )}
            </>
          )}

          <WizardPartHeading page={step} part="contact" sections={sections} />
          {has("contact") && (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Your name" required htmlFor="c-contact-name" error={errors.ownerName}>
                  <input id="c-contact-name" className={inputCls} maxLength={120} autoComplete="name" placeholder="Full name" value={form.ownerName ?? ""} onChange={(e) => set("ownerName", e.target.value)} />
                </Field>
                <Field label="Mobile number" required htmlFor="c-phone" error={errors.phone}>
                  <div className="relative">
                    <span className="pointer-events-none absolute inset-y-1.5 left-1.5 flex items-center rounded-lg bg-slate-100 px-2.5 text-sm font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">{countryFromName((form as { country?: string }).country).phoneCode}</span>
                    <input id="c-phone" type="tel" inputMode="numeric" autoComplete="tel-national" className={cn(inputCls, "pl-16 text-base tracking-wide")} maxLength={14} value={form.phone ?? ""} onChange={(e) => set("phone", e.target.value.replace(/[^\d+\s]/g, ""))} />
                  </div>
                </Field>
                <Field label="WhatsApp (if different)" htmlFor="c-wa" error={errors.whatsapp}>
                  <input id="c-wa" type="tel" inputMode="numeric" className={inputCls} maxLength={14} value={form.whatsapp ?? ""} onChange={(e) => set("whatsapp", e.target.value.replace(/[^\d+\s]/g, ""))} />
                </Field>
                <Field label="Email" htmlFor="c-email">
                  <input id="c-email" type="email" className={inputCls} maxLength={160} value={form.email ?? ""} onChange={(e) => set("email", e.target.value)} />
                </Field>
                <Field label="GSTIN (optional)" htmlFor="c-gst" hint="Helps you get the Verified badge.">
                  <input id="c-gst" className={cn(inputCls, "uppercase")} maxLength={15} value={form.gstin ?? ""} onChange={(e) => set("gstin", e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))} />
                </Field>
              </div>
              <label className="flex items-start gap-3">
                <input type="checkbox" className="mt-1 h-4 w-4 accent-emerald-600" checked={!!form.showPhone} onChange={(e) => set("showPhone", e.target.checked)} />
                <span className="text-sm text-slate-700 dark:text-slate-300">
                  {infra ? "Let signed-in visitors see my number" : "Let signed-in customers see my number"}
                  <span className="block text-xs text-slate-500">Off: customers reach you only through quote requests.</span>
                </span>
              </label>

            </>
          )}
        </div>
      </section>

      {/* Footer actions: fixed to the bottom on mobile, inline on desktop */}
      {/* Mobile: end-of-step card right under the form; the fixed bar steps aside while it is on screen. */}
      <StepEndCard
        innerRef={endRef}
        className="sm:hidden"
        step={stepIdx + 1}
        total={steps.length}
        isLast={stepIdx === steps.length - 1}
        primary={
          stepIdx < steps.length - 1
            ? { label: has("photos") && !(form.workGallery ?? []).length ? "Skip for now" : "Save & continue", onClick: () => void next(), busy: saving, disabled: busy }
            : { label: mode === "edit" ? "Save changes" : copy.button, onClick: () => void finish(), busy, disabled: busy }
        }
      />
      <div aria-hidden className="h-24 sm:hidden" />
      <div className={cn(endInView && "max-sm:pointer-events-none max-sm:translate-y-full", "fixed inset-x-0 bottom-0 z-40 flex items-center gap-2 border-t border-slate-200 bg-white/95 px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 backdrop-blur dark:border-slate-800 dark:bg-slate-950/95 sm:static sm:z-auto sm:mt-4 sm:border-0 sm:bg-transparent sm:px-0 sm:pb-0 sm:pt-0 sm:backdrop-blur-none dark:sm:bg-transparent transition-transform duration-200")}>
        <button type="button" className={cn(secondaryBtn, "hidden sm:inline-flex")} onClick={() => go(Math.max(0, stepIdx - 1))} disabled={stepIdx === 0 || busy}>
          <ArrowLeft className="h-4 w-4" /> <span className="hidden sm:inline">Back</span>
        </button>
        <span className="ml-auto hidden text-xs text-slate-500 sm:inline">{saving ? "Saving…" : "Saved as you go"}</span>
        {stepIdx < steps.length - 1 ? (
          <button type="button" className={cn(primaryBtn, "flex-1 sm:flex-none")} onClick={() => void next()} disabled={busy}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {has("photos") && !(form.workGallery ?? []).length ? "Skip for now" : "Save & continue"} <ArrowRight className="h-4 w-4" />
          </button>
        ) : (
          <button type="button" className={cn(primaryBtn, "flex-1 sm:flex-none")} onClick={() => void finish()} disabled={busy}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} {mode === "edit" ? "Save changes" : copy.button}
          </button>
        )}
      </div>
      <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-xs text-slate-500">
        <HardHat className="h-3.5 w-3.5" /> {copy.note}
      </p>
    </div>
  );
}
