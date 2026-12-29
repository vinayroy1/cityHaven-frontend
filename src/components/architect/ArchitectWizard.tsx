"use client";

import { useOwnBottomBar } from "@/lib/navigation/bottomBar";
import { StepTrack } from "@/components/listingEngine/StepTrack";
import { StepEndCard, useInView } from "@/components/listingEngine/StepEndCard";
import { saveErrorMessage, useListingFunnel } from "@/lib/listingFunnel";
import { PUBLISH_COPY, toastSubmitOutcome, verifyToGoLive } from "@/lib/listingReview";
import React from "react";
import { registerBackHandler } from "@/lib/navigation/backNavigation";
import { ArrowLeft, ArrowRight, CheckCircle2, Globe2, Loader2, PencilRuler, Plus, Send, ShieldCheck, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { CountryStateSelects, countryCodeToSave, countryFromName, savedCountryName } from "@/components/propertyListing/CountryStateSelects";
import { PropertyListingCitySelector } from "@/components/propertyListing/PropertyListingCitySelector";
import { PropertyListingLocalitySelector } from "@/components/propertyListing/PropertyListingLocalitySelector";
import { accountMobile, getStoredUserContact } from "@/lib/auth/storedUser";
import { groupWizardSections, WizardPartHeading } from "@/components/common/wizardPages";

/**
 * 2 pages: about you + location + contact (everything needed to reach you), then services + pricing
 * + portfolio photos with the publish button. No separate review page.
 */
const ARCHITECT_PAGE_GROUPS = [["basics", "location", "services", "pricing", "photos", "contact"]] as const;
import { cn } from "@/components/ui/utils";
import { useSaveMyArchitectMutation, useSetMyArchitectStatusMutation, useSubmitMyArchitectMutation } from "@/features/architect/api";
import {
  architectFormCopy,
  UNIT_OPTIONS,
} from "@/features/architect/options";
import type { ArchitectPackage, ArchitectSave, MyArchitect } from "@/features/architect/types";
import { ChipMulti, Field, PhotoUploader, TagInput, inputCls, primaryBtn, secondaryBtn, textareaCls, toInt } from "./ui";
import { isCreditGateError, needsAccountToPost } from "@/lib/quickSignup";
import { listingPosted, signUpToPost, useWaitingListing } from "@/lib/waitingListing";
import { isAssistedActive } from "@/lib/auth/assistedSession";
import { loginUrlForCurrentPage } from "@/lib/auth/loginRedirect";
import { isValidAnyPhone } from "@/lib/money";
import { getCountry, isDefaultCountry } from "@/config/countries";
import { getSelectedCountry } from "@/lib/country/countryStore";

type StepId = "basics" | "location" | "services" | "pricing" | "photos" | "contact";
type Step = { id: StepId; label: string; title: string; sub: string };
const STEPS: Step[] = [
  { id: "basics", label: "About you", title: "Tell us about yourself", sub: "This is what people planning a home see first." },
  { id: "location", label: "Location", title: "Where do you work?", sub: "People search by city. Drawings delivered online reach every city." },
  { id: "services", label: "Services", title: "What do you design?", sub: "Pick everything you offer." },
  { id: "pricing", label: "Pricing", title: "How do you charge?", sub: "A price per sq.ft or a fixed price per package. You can also choose 'price on request'." },
  { id: "photos", label: "Portfolio", title: "Show your plans & elevations", sub: "Optional, but naksha and 3D images get far more enquiries." },
  { id: "contact", label: "Contact", title: "How should people reach you?", sub: "People call or WhatsApp you on this number." },
];

/** A mobile in the profile's country, or any supported country written with its code. */
const phoneOk = (raw: string, f: { country?: string }) => isValidAnyPhone(raw, countryFromName(f.country).code);
const cleanPhone = (s: string) => s.replace(/[\s()-]/g, "");
const ARCHITECT_WORD = /\barchitect/i;

function initialForm(d: MyArchitect | undefined): ArchitectSave {
  const p = d?.profile;
  const me = getStoredUserContact();
  return {
    providerType: p?.providerType ?? "DESIGNER",
    isFirm: p?.isFirm ?? false,
    businessName: p?.businessName && p.businessName !== "My design studio" ? p.businessName : "",
    ownerName: p?.ownerName ?? me?.name ?? "",
    yearEstablished: p?.yearEstablished ?? null,
    teamSize: p?.teamSize ?? null,
    logo: p?.logo ?? "",
    about: p?.about ?? "",
    coaNumber: p?.coaNumber ?? "",
    qualification: p?.qualification ?? "",
    licenceAuthority: p?.licenceAuthority ?? "",
    licenceNumber: p?.licenceNumber ?? "",
    canSignApprovals: p?.canSignApprovals ?? false,
    languages: p?.languages ?? [], // not asked any more; older profiles keep theirs
    // New listings start in the site's selected country (same as the property form).
    ...({ country: savedCountryName(p) ?? getCountry(getSelectedCountry()).name } as Record<string, unknown>),
    state: p?.state ?? "",
    city: p?.city ?? "",
    locality: p?.locality ?? "",
    address: p?.address ?? "",
    pincode: p?.pincode ?? "",
    serviceCities: p?.serviceCities ?? [],
    worksOnline: p?.worksOnline ?? true,
    services: p?.services ?? [],
    buildingTypes: p?.buildingTypes ?? [],
    turnaroundDays: p?.turnaroundDays ?? null,
    revisionsIncluded: p?.revisionsIncluded ?? null,
    siteVisit: p?.siteVisit ?? false,
    quoteOnly: p?.quoteOnly ?? false,
    packages: p?.packages?.length
      ? p.packages
      : architectFormCopy(isDefaultCountry(savedCountryName(p) ? countryFromName(savedCountryName(p)).code : getSelectedCountry())).packages.map((x) => ({ ...x, includes: [...x.includes] })),
    workGallery: p?.workGallery ?? [],
    phone: p?.phone ?? accountMobile(),
    whatsapp: p?.whatsapp ?? "",
    email: p?.email ?? me?.email ?? "",
    showPhone: p?.showPhone ?? true,
    gstin: p?.gstin ?? "",
  };
}

/** Only packages with a price are saved; empty preset rows are dropped. */
const validPrice = (x: ArchitectPackage) => (x.unit === "FIXED" ? x.price >= 500 : x.price >= 1 && x.price <= 5000);
const savablePackages = (pk: ArchitectPackage[] = []) =>
  pk.filter((x) => x.name.trim() && validPrice(x)).map((x) => ({ ...x, includes: x.includes.filter((i) => i.trim()) }));

function stepErrors(step: StepId, f: ArchitectSave): Record<string, string> {
  const e: Record<string, string> = {};
  const india = isDefaultCountry(countryFromName((f as { country?: string }).country).code);
  if (step === "basics") {
    if (!f.businessName?.trim()) e.businessName = "Enter your name or studio name";
    else if (india && f.providerType !== "ARCHITECT" && ARCHITECT_WORD.test(f.businessName))
      e.businessName = 'Only COA-registered architects can use the word "Architect". Pick "COA-registered architect" above, or use a name like "Sharma Home Planners".';
    if (f.providerType === "ARCHITECT" && !f.coaNumber?.trim()) e.coaNumber = architectFormCopy(india).regError;
  }
  if (step === "location" && !f.city?.trim()) e.city = "Choose your city";
  if (step === "services" && !(f.services ?? []).length) e.services = "Pick at least one service";
  if (step === "pricing" && !f.quoteOnly && !savablePackages(f.packages).length)
    e.packages = "Add a price to at least one package (1–5,000 per sq.ft, or a fixed price from 500), or choose 'price on request'";
  if (step === "contact" && !phoneOk(cleanPhone(f.phone ?? ""), f as { country?: string })) e.phone = "Enter a valid mobile number";
  if (step === "contact" && f.whatsapp && !phoneOk(cleanPhone(f.whatsapp), f as { country?: string })) e.whatsapp = "Enter a valid WhatsApp number or leave it empty";
  return e;
}

/**
 * `setup`: first-time flow ending in "Publish listing".
 * `edit`: same steps for a submitted / live listing; the last step just saves.
 */
type WizardProps = { data: MyArchitect | undefined; onDone?: () => void; onCreated?: (id: number) => void; mode?: "setup" | "edit" };
const noopSubscribe = () => () => {};

/** The form starts in the site's selected country, which only the browser knows: render it client-side. */
export function ArchitectWizard(props: WizardProps) {
  const isClient = React.useSyncExternalStore(noopSubscribe, () => true, () => false);
  if (!isClient) return <div className="h-[60vh] animate-pulse rounded-3xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900" aria-hidden />;
  return <ArchitectWizardInner {...props} />;
}

function ArchitectWizardInner({ data, onDone, onCreated, mode = "setup" }: WizardProps) {
  const [form, setForm] = React.useState<ArchitectSave>(() => initialForm(data));
  // Currency and number style of the business's country (India: rupees, 12,34,567).
  const cur = countryFromName((form as { country?: string }).country);
  // Wording follows the business's country: COA / naksha / vastu / GST only for India.
  const india = isDefaultCountry(cur.code);
  const tx = architectFormCopy(india);
  useOwnBottomBar();
  const [stepIdx, setStepIdx] = React.useState(0);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [save, { isLoading: saving }] = useSaveMyArchitectMutation();
  const [endRef, endInView] = useInView();
  const [submit, { isLoading: submitting }] = useSubmitMyArchitectMutation();
  const [setStatus] = useSetMyArchitectStatusMutation();
  // One page. Contact shows only when editing from the dashboard, or when the account has no mobile to use.
  const [needPhone, setNeedPhone] = React.useState(false);
  const showContact = mode === "edit" || needPhone;
  const sections = STEPS.filter((s) => s.id !== "contact" || showContact).map((s) => (s.id === "photos" ? { ...s, sub: tx.photosSub } : s));
  const steps = groupWizardSections(sections, ARCHITECT_PAGE_GROUPS);
  const isArchitect = form.providerType === "ARCHITECT";

  const step = steps[stepIdx];
  // Funnel tracking for first-time setup (not edits); inline field errors are recorded as blockers.
  const funnelSteps = steps.map((s) => s.label);
  const funnel = useListingFunnel("architect", { steps: funnelSteps, stepIndex: stepIdx, disabled: mode === "edit" });
  React.useEffect(() => {
    const fields = Object.keys(errors);
    if (fields.length) funnel.error({ fields });
  }, [errors, funnel]);
  const has = (id: StepId) => step.parts.includes(id);
  const set = <K extends keyof ArchitectSave>(k: K, v: ArchitectSave[K]) => {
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

  const payload = (f: ArchitectSave = form): ArchitectSave => ({
    ...f,
    countryCode: countryCodeToSave(f),
    phone: f.phone ? cleanPhone(f.phone) : f.phone,
    whatsapp: f.whatsapp ? cleanPhone(f.whatsapp) : "",
    packages: savablePackages(f.packages),
    coaNumber: f.providerType === "ARCHITECT" ? f.coaNumber?.trim() || "" : f.coaNumber || undefined,
    businessName: f.businessName?.trim() || undefined,
    city: f.city?.trim() || undefined,
  });

  const persist = async (f: ArchitectSave = form) => {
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
    const saved = await persist();
    if (!saved) return;
    if (stepIdx < steps.length - 1) go(stepIdx + 1);
  };

  const finish = async () => {
    // Re-check every page (contact now lives on page 1) and open the first with a problem.
    for (let i = 0; i < steps.length; i++) {
      const e = Object.assign({}, ...steps[i].parts.map((p) => stepErrors(p, form)));
      if (Object.keys(e).length) {
        go(i);
        showErrors(e);
        return;
      }
    }
    let f = form;
    if (mode === "setup") {
      if (needsAccountToPost()) {
        const ok = await signUpToPost("architect", form, { fallbackHref: loginUrlForCurrentPage(), prefill: { name: form.ownerName?.trim() || undefined } });
        if (!ok) return;
      }
      // People reach you on your account's name, number and email unless you typed others.
      const me = getStoredUserContact();
      const country = form as { country?: string };
      const phone = form.phone && phoneOk(cleanPhone(form.phone), country) ? form.phone : accountMobile();
      f = { ...form, phone, ownerName: form.ownerName?.trim() || me?.name || "", email: form.email?.trim() || me?.email || "" };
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
      const first = saved.readiness.items.find((i) => i.required && !i.done);
      toast.error(`Please add: ${saved.readiness.items.filter((i) => i.required && !i.done).map((i) => i.label).join(", ")}`);
      const idx = steps.findIndex((s) => s.parts.includes(first?.step as StepId));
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
  useWaitingListing("architect", {
    enabled: mode === "setup" && !data?.profile?.id && !isAssistedActive(),
    values: form,
    restore: (v) => setForm(v),
    post: () => void finish(),
  });

  const busy = saving || submitting;

  return (
    <div ref={top} data-listing-form className="scroll-mt-24">
      {steps.length > 1 && <div className="mb-5 rounded-2xl border border-slate-200 bg-white p-2 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <StepTrack steps={steps} current={stepIdx} maxVisited={stepIdx} onNavigate={(i) => i < stepIdx && go(i)} />
      </div>}

      <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-7 dark:border-slate-800 dark:bg-slate-900">
        {steps.length > 1 && <p className="text-xs font-semibold uppercase tracking-wider text-rose-600">Step {stepIdx + 1} of {steps.length}</p>}
        <h2 className="mt-1 text-xl font-black tracking-tight text-slate-950 sm:text-2xl dark:text-white">{step.title}</h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{step.sub}</p>

        <div className="mt-6 space-y-5">
          {has("basics") && (
            <>
              <div>
                <p className="mb-2 text-sm font-semibold text-slate-800 dark:text-slate-200">Which describes you?</p>
                <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Profile type">
                  {tx.providers.map((o) => (
                    <button
                      key={o.value}
                      type="button"
                      role="radio"
                      aria-checked={form.providerType === o.value}
                      onClick={() => set("providerType", o.value)}
                      className={cn(
                        "flex flex-col gap-1 rounded-2xl border-2 p-3 text-left transition",
                        form.providerType === o.value ? "border-emerald-600 bg-emerald-50 dark:bg-emerald-950/30" : "border-slate-200 hover:border-slate-300 dark:border-slate-700",
                      )}
                    >
                      <span className="text-xl" aria-hidden>{o.icon}</span>
                      <span className="text-sm font-bold text-slate-900 dark:text-white">{o.label}</span>
                      <span className="text-xs text-slate-500">{o.hint}</span>
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  {tx.lawNote}
                </p>
              </div>
              {isArchitect && (
                <div className="grid gap-4 rounded-2xl border border-emerald-200 bg-emerald-50/50 p-3 sm:grid-cols-2 sm:p-4 dark:border-emerald-900 dark:bg-emerald-950/20">
                  <Field label={tx.regLabel} required htmlFor="a-coa" error={errors.coaNumber} hint={tx.regHint}>
                    <input id="a-coa" className={cn(inputCls, "uppercase")} maxLength={40} placeholder={tx.regPlaceholder} value={form.coaNumber ?? ""} onChange={(e) => set("coaNumber", e.target.value.toUpperCase())} />
                  </Field>
                  <div className="flex items-start gap-2 text-xs text-emerald-800 sm:pt-7 dark:text-emerald-200">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
                    {tx.regBadge}
                  </div>
                </div>
              )}
              <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Firm or individual">
                {([
                  [false, "Individual", "I work on my own"],
                  [true, "Firm / studio", "A team or registered firm"],
                ] as const).map(([v, l, h]) => (
                  <button
                    key={String(v)}
                    type="button"
                    role="radio"
                    aria-checked={!!form.isFirm === v}
                    onClick={() => set("isFirm", v)}
                    className={cn(
                      "rounded-2xl border-2 p-3 text-left transition",
                      !!form.isFirm === v ? "border-emerald-600 bg-emerald-50 dark:bg-emerald-950/30" : "border-slate-200 hover:border-slate-300 dark:border-slate-700",
                    )}
                  >
                    <span className="block text-sm font-bold text-slate-900 dark:text-white">{l}</span>
                    <span className="block text-xs text-slate-500">{h}</span>
                  </button>
                ))}
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={form.isFirm ? "Firm / studio name" : "Your professional name"} required htmlFor="a-name" error={errors.businessName}>
                  <input
                    id="a-name"
                    className={inputCls}
                    maxLength={120}
                    placeholder={tx.namePlaceholder[form.providerType as "ARCHITECT" | "ENGINEER" | "DESIGNER"] ?? tx.namePlaceholder.DESIGNER}
                    value={form.businessName ?? ""}
                    onChange={(e) => set("businessName", e.target.value)}
                  />
                </Field>
                <Field label={form.isFirm ? "Contact person" : "Full name"} htmlFor="a-owner">
                  <input id="a-owner" className={inputCls} maxLength={120} value={form.ownerName ?? ""} onChange={(e) => set("ownerName", e.target.value)} />
                </Field>
                <Field label="Practising since (year)" htmlFor="a-year">
                  <input id="a-year" inputMode="numeric" className={inputCls} placeholder="e.g. 2014" maxLength={4} value={form.yearEstablished ?? ""} onChange={(e) => set("yearEstablished", toInt(e.target.value))} />
                </Field>
              </div>
              <label className="flex items-start gap-3 rounded-2xl border border-slate-200 p-3 dark:border-slate-700">
                <input type="checkbox" className="mt-1 h-4 w-4 accent-emerald-600" checked={!!form.canSignApprovals} onChange={(e) => set("canSignApprovals", e.target.checked)} />
                <span>
                  <span className="block text-sm font-bold text-slate-900 dark:text-white">{tx.approvalLabel}</span>
                  <span className="block text-xs text-slate-500">{tx.approvalHint}</span>
                </span>
              </label>
              {form.canSignApprovals && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Licensed with" htmlFor="a-lic-auth" hint={tx.licensedWithHint}>
                    <input id="a-lic-auth" className={inputCls} maxLength={120} value={form.licenceAuthority ?? ""} onChange={(e) => set("licenceAuthority", e.target.value)} />
                  </Field>
                  <Field label="Licence number" htmlFor="a-lic-no" hint="Not shown publicly. Used for verification.">
                    <input id="a-lic-no" className={inputCls} maxLength={60} value={form.licenceNumber ?? ""} onChange={(e) => set("licenceNumber", e.target.value)} />
                  </Field>
                </div>
              )}
              <Field label="Logo or your photo" hint="Square image works best.">
                <PhotoUploader single value={form.logo ? [form.logo] : []} onChange={(v) => set("logo", v[0] ?? "")} entityId={entityId} folder="logo" label="Upload photo" />
              </Field>
              <Field label="About you" htmlFor="a-about" hint="Experience, kind of homes you design, what makes your plans good. 2–4 lines is enough.">
                <textarea id="a-about" rows={4} maxLength={3000} className={textareaCls} value={form.about ?? ""} onChange={(e) => set("about", e.target.value)} />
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
                    // Untouched suggested packages follow the country ("Basic naksha" in India, "Floor plan" elsewhere).
                    const pk = form.packages ?? [];
                    const names = pk.map((x) => x.name).join("|");
                    const untouched = pk.every((x) => !x.price) && [true, false].some((ind) => architectFormCopy(ind).packages.map((q) => q.name).join("|") === names);
                    const next = architectFormCopy(isDefaultCountry(countryFromName(name).code)).packages;
                    if (untouched) set("packages", next.map((q) => ({ ...q, includes: [...q.includes] })));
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
              <Field label="Locality / area" htmlFor="a-loc">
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
                    <input id="a-loc" className={inputCls} disabled placeholder="Choose a city first" />
                  )}
                </Field>
              <label className="flex items-start gap-3 rounded-2xl border border-slate-200 p-3 dark:border-slate-700">
                <input type="checkbox" className="mt-1 h-4 w-4 accent-emerald-600" checked={!!form.worksOnline} onChange={(e) => set("worksOnline", e.target.checked)} />
                <span>
                  <span className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white"><Globe2 className="h-4 w-4 text-sky-600" /> I deliver drawings online, anywhere in {cur.name}</span>
                  <span className="block text-xs text-slate-500">You&apos;ll also appear when people search other cities.</span>
                </span>
              </label>
              <Field label="Other cities you visit sites in" hint="People in these cities will also find you.">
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

          <WizardPartHeading page={step} part="services" sections={sections} />
          {has("services") && (
            <>
              <Field label="Services" required error={errors.services}>
                <div className="grid gap-2 sm:grid-cols-2">
                  {tx.services.map((o) => {
                    const on = (form.services ?? []).includes(o.value);
                    return (
                      <button
                        key={o.value}
                        type="button"
                        aria-pressed={on}
                        onClick={() => set("services", on ? (form.services ?? []).filter((x) => x !== o.value) : [...(form.services ?? []), o.value])}
                        className={cn(
                          "flex items-start gap-3 rounded-2xl border-2 p-3 text-left transition",
                          on ? "border-emerald-600 bg-emerald-50 dark:bg-emerald-950/30" : "border-slate-200 hover:border-slate-300 dark:border-slate-700",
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
              <Field label="Buildings you design">
                <ChipMulti options={tx.buildings} value={form.buildingTypes ?? []} onChange={(v) => set("buildingTypes", v)} />
              </Field>
              <label className="flex items-start gap-3">
                <input type="checkbox" className="mt-1 h-4 w-4 accent-emerald-600" checked={!!form.siteVisit} onChange={(e) => set("siteVisit", e.target.checked)} />
                <span className="text-sm text-slate-700 dark:text-slate-300">
                  I visit the plot / site
                  <span className="block text-xs text-slate-500">Measurement or a site check before designing.</span>
                </span>
              </label>
            </>
          )}

          <WizardPartHeading page={step} part="pricing" sections={sections} />
          {has("pricing") && (
            <>
              <label className="flex items-start gap-3 rounded-2xl border border-slate-200 p-3 dark:border-slate-700">
                <input type="checkbox" className="mt-1 h-4 w-4 accent-emerald-600" checked={!!form.quoteOnly} onChange={(e) => set("quoteOnly", e.target.checked)} />
                <span>
                  <span className="block text-sm font-bold text-slate-900 dark:text-white">Price on request</span>
                  <span className="block text-xs text-slate-500">Don&apos;t show prices; people ask for a quote. Profiles with prices usually get more enquiries.</span>
                </span>
              </label>
              {!form.quoteOnly && (
                <div className="space-y-3">
                  {(form.packages ?? []).map((pk, i) => {
                    const upd = (patch: Partial<ArchitectPackage>) => set("packages", (form.packages ?? []).map((x, j) => (j === i ? { ...x, ...patch } : x)));
                    return (
                      <div key={i} className="rounded-2xl border border-slate-200 p-3 sm:p-4 dark:border-slate-700">
                        <div className="grid grid-cols-[1fr_1fr_auto] items-end gap-3 sm:grid-cols-[1fr_180px_150px_auto]">
                          <div className="max-sm:col-span-2"><Field label="Package name" htmlFor={`pk-n-${i}`}>
                            <input id={`pk-n-${i}`} className={inputCls} maxLength={40} value={pk.name} onChange={(e) => upd({ name: e.target.value })} />
                          </Field></div>
                          <button
                            type="button"
                            aria-label={`Remove ${pk.name || "package"}`}
                            onClick={() => set("packages", (form.packages ?? []).filter((_, j) => j !== i))}
                            className="mb-0.5 flex h-11 w-11 items-center justify-center rounded-xl text-slate-400 hover:bg-rose-50 hover:text-rose-600 sm:order-last"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                          <Field label={`Price (${cur.currencySymbol})`} htmlFor={`pk-r-${i}`}>
                            <div className="relative">
                              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">{cur.currencySymbol}</span>
                              <input
                                id={`pk-r-${i}`}
                                inputMode="numeric"
                                className={cn(inputCls, "pl-7 font-semibold tabular-nums")}
                                placeholder={pk.unit === "FIXED" ? "e.g. 15,000" : "e.g. 12"}
                                value={pk.price ? pk.price.toLocaleString(cur.locale) : ""}
                                onChange={(e) => upd({ price: toInt(e.target.value) ?? 0 })}
                              />
                            </div>
                          </Field>
                          <div className="max-sm:col-span-2"><Field label="Charged" htmlFor={`pk-u-${i}`}>
                            <div className="grid h-11 grid-cols-2 rounded-xl border border-slate-200 p-1 dark:border-slate-700" role="radiogroup" id={`pk-u-${i}`}>
                              {UNIT_OPTIONS.map((u) => (
                                <button
                                  key={u.value}
                                  type="button"
                                  role="radio"
                                  aria-checked={pk.unit === u.value}
                                  onClick={() => upd({ unit: u.value })}
                                  className={cn("whitespace-nowrap rounded-lg px-2 text-sm font-semibold transition sm:text-xs", pk.unit === u.value ? "bg-emerald-600 text-white shadow-sm" : "text-slate-600 dark:text-slate-300")}
                                >
                                  {u.value === "PER_SQFT" ? "/ sq.ft" : "Fixed"}
                                </button>
                              ))}
                            </div>
                          </Field></div>
                        </div>
                        <div className="mt-3">
                          <p className="mb-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">What&apos;s included</p>
                          <TagInput value={pk.includes} max={20} placeholder="e.g. 3D front elevation" onChange={(v) => upd({ includes: v })} />
                        </div>
                      </div>
                    );
                  })}
                  {(form.packages ?? []).length < 6 && (
                    <button type="button" className={secondaryBtn} onClick={() => set("packages", [...(form.packages ?? []), { name: "", unit: "PER_SQFT", price: 0, includes: [] }])}>
                      <Plus className="h-4 w-4" /> Add package
                    </button>
                  )}
                  {errors.packages && <p className="text-sm font-semibold text-rose-600" role="alert">{errors.packages}</p>}
                  <p className="text-xs text-slate-500">
                    Packages without a price are not shown.
                    {/* Market guidance is for India only. */}
                    {isDefaultCountry(cur.code) && " Typical rates: 2D naksha ₹3–15 per sq.ft, naksha with 3D ₹10–30, complete drawing sets ₹25–60."}
                  </p>
                </div>
              )}
            </>
          )}

          <WizardPartHeading page={step} part="photos" sections={sections} />
          {has("photos") && (
            <Field label="Plans, elevations & 3D views" hint="Up to 20 images. You can add full designs with plot size and facing from your dashboard later.">
              <PhotoUploader value={form.workGallery ?? []} onChange={(v) => set("workGallery", v)} entityId={entityId} folder="gallery" max={20} />
            </Field>
          )}

          <WizardPartHeading page={step} part="contact" sections={sections} />
          {has("contact") && (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Mobile number" required htmlFor="a-phone" error={errors.phone}>
                  <div className="relative">
                    <span className="pointer-events-none absolute inset-y-1.5 left-1.5 flex items-center rounded-lg bg-slate-100 px-2.5 text-sm font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">{countryFromName((form as { country?: string }).country).phoneCode}</span>
                    <input id="a-phone" type="tel" inputMode="numeric" autoComplete="tel-national" className={cn(inputCls, "pl-16 text-base tracking-wide")} maxLength={14} value={form.phone ?? ""} onChange={(e) => set("phone", e.target.value.replace(/[^\d+\s]/g, ""))} />
                  </div>
                </Field>
                <Field label="WhatsApp (if different)" htmlFor="a-wa" error={errors.whatsapp}>
                  <input id="a-wa" type="tel" inputMode="numeric" className={inputCls} maxLength={14} value={form.whatsapp ?? ""} onChange={(e) => set("whatsapp", e.target.value.replace(/[^\d+\s]/g, ""))} />
                </Field>
                <Field label="Email" htmlFor="a-email">
                  <input id="a-email" type="email" className={inputCls} maxLength={160} value={form.email ?? ""} onChange={(e) => set("email", e.target.value)} />
                </Field>
                {tx.gst && (
                  <Field label="GSTIN (optional)" htmlFor="a-gst" hint="Helps you get the Verified badge.">
                    <input id="a-gst" className={cn(inputCls, "uppercase")} maxLength={15} value={form.gstin ?? ""} onChange={(e) => set("gstin", e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))} />
                  </Field>
                )}
              </div>
              <label className="flex items-start gap-3">
                <input type="checkbox" className="mt-1 h-4 w-4 accent-emerald-600" checked={!!form.showPhone} onChange={(e) => set("showPhone", e.target.checked)} />
                <span className="text-sm text-slate-700 dark:text-slate-300">
                  Let signed-in visitors see my number
                  <span className="block text-xs text-slate-500">Off: people reach you only through quote requests.</span>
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
            : { label: mode === "edit" ? "Save changes" : PUBLISH_COPY.button, onClick: () => void finish(), busy, disabled: busy }
        }
      />
      <div aria-hidden className="h-24 sm:hidden" />
      <div className={cn(endInView && "max-sm:pointer-events-none max-sm:translate-y-full", "fixed inset-x-0 bottom-0 z-40 flex items-center gap-2 border-t border-slate-200 bg-white/95 px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 backdrop-blur dark:border-slate-800 dark:bg-slate-950/95 sm:static sm:z-auto sm:mt-4 sm:border-0 sm:bg-transparent sm:px-0 sm:pb-0 sm:pt-0 sm:backdrop-blur-none dark:sm:bg-transparent transition-transform duration-200")}>
        {steps.length > 1 && (
          <button type="button" className={cn(secondaryBtn, "hidden sm:inline-flex")} onClick={() => go(Math.max(0, stepIdx - 1))} disabled={stepIdx === 0 || busy}>
            <ArrowLeft className="h-4 w-4" /> <span className="hidden sm:inline">Back</span>
          </button>
        )}
        <span className="ml-auto hidden text-xs text-slate-500 sm:inline">{saving ? "Saving…" : ""}</span>
        {stepIdx < steps.length - 1 ? (
          <button type="button" className={cn(primaryBtn, "flex-1 sm:flex-none")} onClick={() => void next()} disabled={busy}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {has("photos") && !(form.workGallery ?? []).length ? "Skip for now" : "Save & continue"} <ArrowRight className="h-4 w-4" />
          </button>
        ) : (
          <button type="button" className={cn(primaryBtn, "flex-1 sm:flex-none")} onClick={() => void finish()} disabled={busy}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} {mode === "edit" ? "Save changes" : PUBLISH_COPY.button}
          </button>
        )}
      </div>
      <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-xs text-slate-500">
        <PencilRuler className="h-3.5 w-3.5" /> {PUBLISH_COPY.note}
      </p>
    </div>
  );
}
