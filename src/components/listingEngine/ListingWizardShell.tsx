"use client";

import { listingPosted, useWaitingListing } from "@/lib/waitingListing";
import { useListingFunnel, type ListingFormKind } from "@/lib/listingFunnel";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Eye, History, X } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { FormProvider, useForm, useWatch, type DefaultValues, type Path } from "react-hook-form";
import { toast } from "sonner";
import { cn } from "@/components/ui/utils";
import { registerBackHandler } from "@/lib/navigation/backNavigation";
import { computeReadiness, stepReadinessStatus } from "@/lib/listingEngine/readiness";
import { computeScore } from "@/lib/listingEngine/scoring";
import { createDraftStorage, isLocalNewer, type DraftEnvelope } from "@/lib/listingEngine/storage";
import { getRequiredFieldsForStep, isStepVisible, missingRequiredForStep } from "@/lib/listingEngine/validation";
import { useAutosave } from "@/lib/listingEngine/useAutosave";
import type { FormValues, ReadinessReport, StepConfig, VerticalConfig } from "@/lib/listingEngine/types";
import { ListingEngineProvider, type EngineContextValue } from "./EngineContext";
import { MandatoryFieldsTracker } from "./MandatoryFieldsTracker";
import { MissingComponent } from "./FieldRenderer";
import { MobileStepBar } from "./MobileStepBar";
import { SaveStatusPill } from "./SaveStatusPill";
import { ScoreCard } from "./ScoreCard";
import { SectionRenderer } from "./SectionRenderer";
import { StickyActionBar } from "./StickyActionBar";
import { StepEndCard, useInView } from "./StepEndCard";
import { Stepper } from "./Stepper";
import { StepTrack } from "./StepTrack";
import { PresignUploadProvider, UploadProvider, type Uploader } from "./uploadContext";
import { pageBg } from "./theme";
import { scrollToPath, validateStep } from "./validateStep";

export type FinalActionCtx<V extends FormValues> = {
  values: V;
  readiness: ReadinessReport;
  submit: () => Promise<void>;
  publish: () => Promise<void>;
  busy: "submit" | "publish" | null;
};

export type ListingWizardShellProps<V extends FormValues> = {
  vertical: VerticalConfig<V>;
  /** page heading above the step content. */
  heading?: string;
  subheading?: string;
  /** "Save & exit" link target. */
  exitHref?: string;
  /** Optional navigation (breadcrumb / back) rendered above the wizard. */
  topNav?: React.ReactNode;
  /** `live`: it is on the site already. */
  onSubmitted?: (values: V, live: boolean) => void;
  onPublished?: (values: V) => void;
  /** custom uploader (tests / other storage); default presigns through the API. */
  upload?: Uploader;
  /** sync the current step to `?step=<id>` so browser Back moves between steps. Default true. */
  syncUrl?: boolean;
  debounceMs?: number;
  submitLabel?: string;
  publishLabel?: string;
  /**
   * "rail" (default): stepper sidebar + preview column.
   * "steps": single column — segmented progress bar and one step card (same look as the construction wizard).
   */
  layout?: "rail" | "steps";
  /** "steps" layout: icon shown in the intro banner. */
  bannerIcon?: React.ReactNode;
  /** The page shows the sticky site header above the wizard (lg+): desktop side panels stick below it. */
  belowSiteHeader?: boolean;
  /** Listing-funnel tracking (lib/listingFunnel) under this form name; omit to not track. */
  funnelForm?: ListingFormKind;
};

const readStepParam = () => {
  if (typeof window === "undefined") return null;
  try {
    return new URL(window.location.href).searchParams.get("step");
  } catch {
    return null;
  }
};

/** Furthest step reached in this browser, so a reload on `?step=` resumes even if that step was never edited
 * (the server only records progress when a section saves). Scoped per listing via `?profileId=`. */
const reachKey = (storageKey: string) => {
  if (typeof window === "undefined") return null;
  try {
    return `${storageKey}:reach:${new URL(window.location.href).searchParams.get("profileId") ?? "default"}`;
  } catch {
    return null;
  }
};
const readReach = (storageKey: string): number => {
  try {
    const k = reachKey(storageKey);
    const n = k ? Number(window.sessionStorage.getItem(k)) : 0;
    return Number.isInteger(n) && n > 0 ? n : 0;
  } catch {
    return 0;
  }
};
const writeReach = (storageKey: string, n: number) => {
  try {
    const k = reachKey(storageKey);
    if (k) window.sessionStorage.setItem(k, String(n));
  } catch {
    /* storage unavailable — server progress still applies */
  }
};

/** A step answers to its own id and to the ids of sections merged into it. */
const stepIs = (s: StepConfig, id: string) => s.id === id || Boolean(s.aliases?.includes(id));

export function ListingWizardShell<V extends FormValues>(props: ListingWizardShellProps<V>) {
  const inner = <ShellInner {...props} />;
  return props.upload ? <UploadProvider upload={props.upload}>{inner}</UploadProvider> : <PresignUploadProvider>{inner}</PresignUploadProvider>;
}

function ShellInner<V extends FormValues>({
  vertical,
  heading,
  subheading,
  exitHref,
  topNav,
  onSubmitted,
  onPublished,
  syncUrl = true,
  debounceMs,
  submitLabel = "Publish listing",
  publishLabel = "Publish",
  layout = "rail",
  bannerIcon,
  belowSiteHeader = false,
  funnelForm,
}: ListingWizardShellProps<V>) {
  const form = useForm<V>({ defaultValues: vertical.initialValues as DefaultValues<V>, mode: "onTouched" });
  const loaded = vertical.load();
  const storage = useMemo(() => createDraftStorage<V>(vertical.storageKey), [vertical.storageKey]);
  const watched = useWatch({ control: form.control }) as V;
  const values = useMemo(() => ({ ...vertical.initialValues, ...watched }) as V, [watched, vertical.initialValues]);
  const predicates = vertical.predicates;

  const [hydrated, setHydrated] = useState(false);
  const [resume, setResume] = useState<DraftEnvelope<V> | null>(null);
  const [currentId, setCurrentId] = useState<string>(vertical.steps[0]?.id ?? "");
  const [maxVisited, setMaxVisited] = useState(0);
  const [issues, setIssues] = useState<{ path: string; message: string }[]>([]);
  const [busy, setBusy] = useState<"submit" | "publish" | null>(null);
  const [errorStepId, setErrorStepId] = useState<string | undefined>();
  const [previewOpen, setPreviewOpen] = useState(false);

  const visibleSteps = useMemo(() => vertical.steps.filter((s) => isStepVisible(s, values, { predicates })), [vertical.steps, values, predicates]);
  const idx = Math.max(0, visibleSteps.findIndex((s) => stepIs(s, currentId)));
  const step = visibleSteps[idx] as StepConfig | undefined;
  // Merged steps hold several sections: save an edit under the section its field path starts with.
  const sectionIds = useMemo(() => new Set(vertical.steps.flatMap((s) => [s.id, ...(s.aliases ?? [])])), [vertical.steps]);
  const sectionOf = useCallback((name: string) => {
    const top = name.split(".")[0];
    return sectionIds.has(top) ? top : undefined;
  }, [sectionIds]);
  const isLast = idx === visibleSteps.length - 1;
  const funnelSteps = useMemo(() => visibleSteps.map((s) => s.label), [visibleSteps]);
  const funnel = useListingFunnel(funnelForm ?? "interior", { steps: funnelSteps, stepIndex: idx, disabled: !funnelForm });

  // ---- hydrate once from server data / local shadow copy ----
  useEffect(() => {
    if (hydrated || loaded.isLoading) return;
    const local = storage.load();
    const base = (loaded.data ?? vertical.initialValues) as V;
    form.reset(base);
    const serverStep = typeof loaded.wizardStep === "number" ? loaded.wizardStep : 0;
    const urlStep = readStepParam();
    const steps = vertical.steps.filter((s) => isStepVisible(s, base, { predicates }));
    const reach = Math.min(Math.max(serverStep, readReach(vertical.storageKey), 0), Math.max(steps.length - 1, 0));
    setMaxVisited(reach);
    const urlIdx = urlStep ? steps.findIndex((s) => stepIs(s, urlStep)) : -1;
    const startIdx = urlIdx >= 0 && urlIdx <= reach ? urlIdx : reach;
    setCurrentId(steps[startIdx]?.id ?? steps[0]?.id ?? "");
    if (local && isLocalNewer(local, loaded.updatedAt) && JSON.stringify(local.values) !== JSON.stringify(base)) {
      setResume(local);
    }
    setHydrated(true);
  }, [hydrated, loaded.isLoading, loaded.data, loaded.updatedAt, loaded.wizardStep, storage, form, vertical, predicates]);

  useEffect(() => {
    if (hydrated && maxVisited > 0) writeReach(vertical.storageKey, maxVisited);
  }, [hydrated, maxVisited, vertical.storageKey]);

  // ---- local shadow (throttled) + autosave ----
  const shadowTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const idxRef = useRef(idx);
  idxRef.current = idx;
  const persistShadow = useCallback(
    (v: V) => {
      if (shadowTimer.current) clearTimeout(shadowTimer.current);
      shadowTimer.current = setTimeout(() => storage.persist(v, idxRef.current), 400);
    },
    [storage],
  );
  const autosave = useAutosave<V>({
    form,
    sectionKey: step?.id ?? "",
    save: vertical.saveSection,
    sectionOf,
    debounceMs,
    enabled: hydrated && !resume,
    hold: vertical.deferSaves?.() ?? false,
    onChange: persistShadow,
  });
  useEffect(() => {
    if (autosave.status === "saved" && autosave.dirtySections.length === 0) {
      if (shadowTimer.current) clearTimeout(shadowTimer.current);
      storage.clear();
    }
  }, [autosave.status, autosave.dirtySections.length, storage]);

  // clear a field's manual error as soon as it changes
  useEffect(() => {
    const sub = form.watch((_v, info) => {
      if (info?.name && form.getFieldState(info.name as Path<V>).error) form.clearErrors(info.name as Path<V>);
      if (info?.name) setIssues((list) => (list.length ? list.filter((i) => !i.path.startsWith(info.name!)) : list));
    });
    return () => sub.unsubscribe();
  }, [form]);

  // ---- navigation + browser back ----
  const navigate = useCallback(
    (nextId: string, mode: "push" | "replace" = "push") => {
      setCurrentId(nextId);
      setIssues([]);
      setErrorStepId(undefined);
      if (syncUrl && typeof window !== "undefined") {
        const url = new URL(window.location.href);
        url.searchParams.set("step", nextId);
        if (mode === "push") window.history.pushState(null, "", url);
        else window.history.replaceState(null, "", url);
      }
      if (typeof window !== "undefined") window.scrollTo?.({ top: 0, behavior: "smooth" });
    },
    [syncUrl],
  );

  useEffect(() => {
    if (!syncUrl) return;
    const onPop = () => {
      const id = readStepParam();
      const target = id ? visibleSteps.findIndex((s) => stepIs(s, id)) : 0;
      if (target >= 0 && target <= maxVisited) {
        void autosave.flush();
        setCurrentId(visibleSteps[target].id);
      }
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [syncUrl, visibleSteps, maxVisited, autosave]);

  const goToIndex = useCallback(
    (i: number) => {
      const target = visibleSteps[i];
      if (!target) return;
      void autosave.flush();
      navigate(target.id);
    },
    [visibleSteps, autosave, navigate],
  );

  const goToStep = useCallback(
    (stepId: string, fieldPath?: string) => {
      const i = visibleSteps.findIndex((s) => stepIs(s, stepId));
      if (i < 0) return;
      setMaxVisited((m) => Math.max(m, i));
      if (visibleSteps[i] !== step) goToIndex(i);
      if (fieldPath) setTimeout(() => scrollToPath(fieldPath), 120);
    },
    [visibleSteps, goToIndex, step?.id],
  );

  const applyIssues = useCallback(
    (list: { path: string; message: string }[]) => {
      setIssues(list);
      list.forEach((i) => form.setError(i.path as Path<V>, { type: "manual", message: i.message }));
      if (list[0]) setTimeout(() => scrollToPath(list[0].path), 60);
    },
    [form],
  );

  const checkStep = useCallback(
    (s: StepConfig) => {
      const list = validateStep(s, form.getValues(), { predicates, schema: vertical.stepSchemas?.[s.id] });
      if (list.length) {
        applyIssues(list);
        funnel.error({ fields: list.map((i) => i.path).filter(Boolean) });
      }
      setErrorStepId(list.length ? s.id : undefined);
      return list.length === 0;
    },
    [form, predicates, vertical.stepSchemas, applyIssues, funnel],
  );

  const next = () => {
    if (!step) return;
    if (!checkStep(step)) return;
    const n = Math.min(idx + 1, visibleSteps.length - 1);
    setMaxVisited((m) => Math.max(m, n));
    goToIndex(n);
  };
  const back = idx > 0 ? () => goToIndex(idx - 1) : undefined;
  const [endRef, endInView] = useInView();
  // The page's top back arrow (and the phone's back gesture) steps back through the wizard first.
  const backRef = useRef(back);
  backRef.current = back;
  const hasBack = Boolean(back);
  useEffect(() => {
    if (!hasBack) return;
    return registerBackHandler(() => {
      backRef.current?.();
      return true;
    });
  }, [hasBack]);

  // ---- readiness / score ----
  const readiness = useMemo(() => computeReadiness(vertical.readinessRules, values), [vertical.readinessRules, values]);
  const score = useMemo(() => computeScore(visibleSteps, values, { predicates }).pct, [visibleSteps, values, predicates]);
  const statusFor = useCallback(
    (id: string) => {
      const s = vertical.steps.find((x) => stepIs(x, id));
      const r = stepReadinessStatus(readiness, s ? [s.id, ...(s.aliases ?? [])] : id, "SUBMIT");
      if (r !== "none") return r;
      return s && missingRequiredForStep(s, values, { predicates }).length ? ("todo" as const) : ("none" as const);
    },
    [readiness, values, vertical.steps, predicates],
  );

  const finish = async (kind: "submit" | "publish") => {
    if (!step || !checkStep(step)) return;
    // every visible step must pass its own required checks before submitting
    for (const s of visibleSteps) {
      const list = validateStep(s, form.getValues(), { predicates, schema: vertical.stepSchemas?.[s.id] });
      if (list.length) {
        toast.error(`“${s.label}” needs attention before you can ${kind}.`);
        goToStep(s.id);
        setTimeout(() => applyIssues(list), 150);
        return;
      }
    }
    if (!readiness.canSubmit) {
      const missing = readiness.items.filter((i) => i.level === "SUBMIT" && !i.done);
      if (missing.length) {
        toast.error(missing.length === 1 ? missing[0].label : `${missing.length} things to add: ${missing[0].label}…`);
        goToStep(missing[0].stepId, missing[0].fieldPath);
        return;
      }
    }
    if (vertical.beforeFinish) {
      const setValue = (path: string, value: unknown) => form.setValue(path as never, value as never, { shouldDirty: true });
      if (!(await vertical.beforeFinish(form.getValues(), setValue))) return;
    }
    setBusy(kind);
    try {
      // Held saves (logged out) go now: the first one asks for sign-up, then everything is saved.
      if (!(await autosave.flush(true))) throw new Error(autosave.error || "Could not save your details. Please try again.");
      listingPosted(); // on the server now, as a draft at least
      const v = form.getValues();
      if (kind === "submit") {
        const res = await vertical.submit(v);
        toast.success(res?.live ? "Your listing is live." : "Your listing is submitted.");
        funnel.published();
        onSubmitted?.(v, Boolean(res?.live));
      } else {
        await vertical.publish(v);
        toast.success("Your listing is live.");
        funnel.published();
        onPublished?.(v);
      }
      storage.clear();
    } catch (e) {
      const msg = e instanceof Error ? e.message : `Could not ${kind}. Please try again.`;
      funnel.publishError(msg);
      toast.error(msg);
    } finally {
      setBusy(null);
    }
  };

  const restore = () => {
    if (!resume) return;
    form.reset(resume.values);
    const steps = vertical.steps.filter((s) => isStepVisible(s, resume.values, { predicates }));
    const target = Math.min(resume.step, steps.length - 1);
    setMaxVisited((m) => Math.max(m, target));
    if (steps[target]) navigate(steps[target].id, "replace");
    steps.forEach((s) => autosave.markDirty(s.id));
    setResume(null);
  };
  // Signed up but left before entering the email code: the form comes back and is posted.
  useWaitingListing<V>(vertical.waitingForm ?? "interior", {
    enabled: hydrated && Boolean(vertical.waitingForm),
    values,
    restore: (kept) => {
      const v = vertical.restoreWaiting?.(kept) ?? kept;
      form.reset(v);
      sectionIds.forEach((id) => autosave.markDirty(id));
      setResume(null);
    },
    post: () => void finish("submit"),
  });
  const discard = () => {
    storage.clear();
    setResume(null);
  };

  const engineValue: EngineContextValue = useMemo(
    () => ({ values, predicates, customComponents: vertical.customComponents, mode: "wizard", goToStep, readiness }),
    [values, predicates, vertical.customComponents, goToStep, readiness],
  );

  if (!hydrated) return <ShellSkeleton />;
  // One-page forms: the end-of-form card is the action area on every screen size; no preview.
  const onePage = layout === "steps" && visibleSteps.length === 1;

  const required = step ? getRequiredFieldsForStep(step, values, { predicates }) : [];
  const missing = step ? missingRequiredForStep(step, values, { predicates }) : [];
  const submitItemsMissing = readiness.items.filter((i) => i.level === "SUBMIT" && !i.done);
  // Last step: name what is still missing, each a link to where it is filled in (no separate review step needed).
  const missingNote = (
    <>
      <span className="block">
        {submitItemsMissing.length} required {submitItemsMissing.length === 1 ? "item" : "items"} left. Tap one to fill it in:
      </span>
      <span className="mt-1.5 flex flex-wrap gap-1.5">
        {submitItemsMissing.map((i) => (
          <button
            key={i.id}
            type="button"
            onClick={() => goToStep(i.stepId, i.fieldPath)}
            className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-emerald-400 hover:text-emerald-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-slate-300" /> {i.label}
          </button>
        ))}
      </span>
    </>
  );
  const statusPill = <SaveStatusPill status={autosave.status} lastSavedAt={autosave.lastSavedAt} onRetry={() => void autosave.flush()} held={vertical.deferSaves?.() ?? false} />;

  const CustomStep = step?.kind === "custom" && step.component ? vertical.customComponents[step.component] : undefined;

  const resumeBanner = resume && (
    <div role="region" aria-label="Unsaved draft" className="mb-4 flex flex-col gap-3 rounded-2xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-900 dark:border-sky-900 dark:bg-sky-950/50 dark:text-sky-100 sm:flex-row sm:items-center">
      <History className="hidden h-5 w-5 shrink-0 sm:block" />
      <p className="min-w-0 flex-1">
        You have unsaved changes from {new Date(resume.updatedAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}. Pick up where you left off?
      </p>
      <div className="flex gap-2">
        <button type="button" onClick={restore} className="h-10 rounded-xl bg-sky-900 px-4 text-sm font-semibold text-white dark:bg-sky-200 dark:text-sky-950">
          Restore
        </button>
        <button type="button" onClick={discard} className="h-10 rounded-xl px-3 text-sm font-medium hover:bg-sky-100 dark:hover:bg-sky-900">
          Discard
        </button>
      </div>
    </div>
  );

  const issuesBox = issues.length > 0 && (
    <div role="alert" className="mb-4 rounded-2xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
      <div className="flex items-start gap-2">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">
            {issues.length === 1 ? "1 thing to fix" : `${issues.length} things to fix`} before continuing
          </p>
          <ul className="mt-1 space-y-0.5">
            {issues.slice(0, 6).map((i) => (
              <li key={i.path}>
                <button type="button" onClick={() => scrollToPath(i.path)} className="text-left underline-offset-2 hover:underline">
                  {i.message}
                </button>
              </li>
            ))}
          </ul>
        </div>
        <button type="button" aria-label="Dismiss" onClick={() => setIssues([])} className="rounded p-1 hover:bg-rose-100 dark:hover:bg-rose-900">
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );

  const stepContent = (
    <div className="space-y-4">
      {step?.kind === "custom" ? (
        CustomStep ? (
          <div data-requires={(step.requires ?? []).map((r) => r.path).join(" ")}>
            <CustomStep values={values} form={form} mode="wizard" goToStep={goToStep} readiness={readiness} section={{ id: step.id, title: step.title, fields: [] }} />
          </div>
        ) : (
          <MissingComponent name={step.component} />
        )
      ) : (
        step?.sections?.map((sec) => <SectionRenderer key={sec.id} section={sec} />)
      )}
    </div>
  );

  const previewButton = vertical.renderPreview && (
    <button type="button" onClick={() => setPreviewOpen(true)} className={cn("inline-flex h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800", layout === "rail" && "xl:hidden")}>
      <Eye className="h-4 w-4" />
      <span className="max-sm:sr-only">Preview</span>
    </button>
  );

  /** Mobile only: the bar is inline on desktop already, right under the form. */
  const endCard = (
    <StepEndCard
      innerRef={endRef}
      className={onePage ? undefined : "lg:hidden"}
      step={idx + 1}
      total={visibleSteps.length}
      isLast={isLast}
      onBack={back}
      title={isLast ? (readiness.canSubmit ? "All set? Post your listing" : "Post your listing") : undefined}
      hint={isLast ? (readiness.canSubmit ? "Review the details, then post." : missingNote) : undefined}
      primary={
        isLast
          ? { label: submitLabel, onClick: () => void finish("submit"), busy: busy === "submit", disabled: busy !== null }
          : { label: layout === "steps" ? "Save & continue" : "Next", onClick: next }
      }
      secondary={
        isLast && readiness.canSubmit && publishLabel !== submitLabel
          ? { label: publishLabel, onClick: () => void finish("publish"), busy: busy === "publish", disabled: !readiness.canPublish || busy !== null }
          : onePage
            ? { label: "Save draft", onClick: () => void autosave.flush().then(() => toast.success("Draft saved")) }
            : undefined
      }
    />
  );

  const actionBar = (
    <StickyActionBar
      mobileHidden={endInView}
      onBack={back}
      status={statusPill}
      tone={layout === "steps" ? "brand" : "neutral"}
      extra={
        <>
          {!onePage && previewButton}
          {exitHref && (
            <Link href={exitHref} onClick={() => void autosave.flush()} className="hidden h-11 items-center rounded-xl px-3 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800 sm:inline-flex">
              Save &amp; exit
            </Link>
          )}
        </>
      }
      primary={
        isLast
          ? {
              label: submitLabel,
              onClick: () => void finish("submit"),
              busy: busy === "submit",
              disabled: busy !== null,
              icon: "none",
            }
          : { label: layout === "steps" ? "Save & continue" : "Next", onClick: next }
      }
      secondary={
        isLast && readiness.canSubmit && publishLabel !== submitLabel
          ? { label: publishLabel, onClick: () => void finish("publish"), busy: busy === "publish", disabled: !readiness.canPublish || busy !== null }
          : undefined
      }
    />
  );

  const previewSheet = vertical.renderPreview && (
    <Sheet open={previewOpen} onOpenChange={setPreviewOpen}>
      <SheetContent side="bottom" className="max-h-[85vh] overflow-y-auto">
        <SheetHeader>
          <SheetTitle>Preview</SheetTitle>
        </SheetHeader>
        <div className="px-4 pb-6">{previewOpen ? vertical.renderPreview(values) : null}</div>
      </SheetContent>
    </Sheet>
  );

  if (layout === "steps") {
    return (
      <FormProvider {...form}>
        <ListingEngineProvider value={engineValue}>
          <div data-listing-form className={cn(pageBg, "overflow-x-clip")}>
            <div className="mx-auto w-full max-w-3xl px-4 pb-32 pt-3 sm:px-6 lg:pb-12 lg:pt-8">
              {topNav && (
                <div
                  className="pb-4"
                  onClickCapture={(e) => {
                    if ((e.target as HTMLElement).closest("a, button")) void autosave.flush();
                  }}
                >
                  {topNav}
                </div>
              )}
              {heading && (
                <div className="mb-5 flex items-center gap-3 rounded-2xl bg-gradient-to-r from-slate-900 to-rose-950 p-4 text-white">
                  {bannerIcon && <span className="shrink-0 text-amber-300">{bannerIcon}</span>}
                  <div className="min-w-0">
                    <p className="text-sm font-bold">{heading}</p>
                    {subheading && <p className="text-xs text-slate-300">{subheading}</p>}
                  </div>
                </div>
              )}

              {/* Numbered steps with names (mobile + desktop); visited steps are tappable. */}
              {visibleSteps.length > 1 && (
                <div className="mb-5 rounded-2xl border border-slate-200 bg-white p-2 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                  <StepTrack steps={visibleSteps} current={idx} maxVisited={maxVisited} onNavigate={goToIndex} errorStepId={errorStepId} />
                </div>
              )}

              {resumeBanner}

              <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-7 dark:border-slate-800 dark:bg-slate-900">
                {step && (
                  <header className="mb-6">
                    {visibleSteps.length > 1 && (
                      <p className="text-xs font-semibold uppercase tracking-wider text-rose-600">
                        Step {idx + 1} of {visibleSteps.length}
                      </p>
                    )}
                    <h1 className="mt-1 text-xl font-black tracking-tight text-slate-950 sm:text-2xl dark:text-white">{step.title ?? step.label}</h1>
                    {step.description && <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{step.description}</p>}
                  </header>
                )}
                {issuesBox}
                {stepContent}
              </section>

              {endCard}
              {onePage ? <div className="lg:hidden">{actionBar}</div> : actionBar}
              {!onePage && isLast && !readiness.canSubmit && <div className="mt-2 hidden text-center text-xs text-slate-500 sm:block">{missingNote}</div>}
              {exitHref && (
                <p className="mt-3 text-center text-xs text-slate-500 sm:hidden">
                  <Link href={exitHref} onClick={() => void autosave.flush()} className="font-semibold underline underline-offset-2">
                    Finish later
                  </Link>{" "}
                  — your progress is saved.
                </p>
              )}
            </div>
          </div>
          {!onePage && previewSheet}
        </ListingEngineProvider>
      </FormProvider>
    );
  }

  return (
    <FormProvider {...form}>
      <ListingEngineProvider value={engineValue}>
        <div data-listing-form className={cn(pageBg, "overflow-x-clip")}>
          <div className="mx-auto w-full max-w-6xl px-4 pb-32 pt-0 sm:px-6 lg:pb-12 lg:pt-8">
            {topNav && (
              // Leaving through a breadcrumb/back link saves pending edits first, like the exit link.
              <div
                className="pt-3 lg:pt-0 lg:pb-4"
                onClickCapture={(e) => {
                  if ((e.target as HTMLElement).closest("a, button")) void autosave.flush();
                }}
              >
                {topNav}
              </div>
            )}
            <MobileStepBar steps={visibleSteps} phases={vertical.phases} current={idx} maxVisited={maxVisited} score={score} onNavigate={goToIndex} right={statusPill} />

            <div className="mt-4 grid gap-6 lg:mt-0 lg:grid-cols-[230px_minmax(0,1fr)] xl:grid-cols-[240px_minmax(0,1fr)_320px]">
              <aside className="hidden lg:block">
                <div className={cn("sticky space-y-4", belowSiteHeader ? "top-24" : "top-6")}>
                  {heading && <p className="px-2 text-xs font-semibold uppercase tracking-wide text-rose-500">{heading}</p>}
                  <Stepper steps={visibleSteps} phases={vertical.phases} current={idx} maxVisited={maxVisited} onNavigate={goToIndex} statusFor={statusFor} errorStepId={errorStepId} />
                  {exitHref && (
                    <Link href={exitHref} onClick={() => void autosave.flush()} className="block px-2 text-xs font-medium text-slate-500 underline underline-offset-2 hover:text-slate-800">
                      Save & exit
                    </Link>
                  )}
                </div>
              </aside>

              <main className="min-w-0">
                {resume && (
                  <div role="region" aria-label="Unsaved draft" className="mb-4 flex flex-col gap-3 rounded-2xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-900 dark:border-sky-900 dark:bg-sky-950/50 dark:text-sky-100 sm:flex-row sm:items-center">
                    <History className="hidden h-5 w-5 shrink-0 sm:block" />
                    <p className="min-w-0 flex-1">
                      You have unsaved changes from {new Date(resume.updatedAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}. Pick up where you left off?
                    </p>
                    <div className="flex gap-2">
                      <button type="button" onClick={restore} className="h-10 rounded-xl bg-sky-900 px-4 text-sm font-semibold text-white dark:bg-sky-200 dark:text-sky-950">
                        Restore
                      </button>
                      <button type="button" onClick={discard} className="h-10 rounded-xl px-3 text-sm font-medium hover:bg-sky-100 dark:hover:bg-sky-900">
                        Discard
                      </button>
                    </div>
                  </div>
                )}

                {step && (
                  <header className="mb-4 space-y-1">
                    {step.caption && <p className="hidden text-xs font-semibold uppercase tracking-wide text-rose-500 lg:block">{step.caption}</p>}
                    {subheading && idx === 0 && <p className="text-sm text-slate-500">{subheading}</p>}
                    <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white sm:text-2xl">{step.title ?? step.label}</h1>
                    {step.description && <p className="text-sm text-slate-600 dark:text-slate-400">{step.description}</p>}
                  </header>
                )}

                {issues.length > 0 && (
                  <div role="alert" className="mb-4 rounded-2xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold">
                          {issues.length === 1 ? "1 thing to fix" : `${issues.length} things to fix`} before continuing
                        </p>
                        <ul className="mt-1 space-y-0.5">
                          {issues.slice(0, 6).map((i) => (
                            <li key={i.path}>
                              <button type="button" onClick={() => scrollToPath(i.path)} className="text-left underline-offset-2 hover:underline">
                                {i.message}
                              </button>
                            </li>
                          ))}
                        </ul>
                      </div>
                      <button type="button" aria-label="Dismiss" onClick={() => setIssues([])} className="rounded p-1 hover:bg-rose-100 dark:hover:bg-rose-900">
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                )}

                <div className="space-y-4">
                  {step?.kind === "custom" ? (
                    CustomStep ? (
                      <div data-requires={(step.requires ?? []).map((r) => r.path).join(" ")}>
                        <CustomStep values={values} form={form} mode="wizard" goToStep={goToStep} readiness={readiness} section={{ id: step.id, title: step.title, fields: [] }} />
                      </div>
                    ) : (
                      <MissingComponent name={step.component} />
                    )
                  ) : (
                    step?.sections?.map((sec) => <SectionRenderer key={sec.id} section={sec} />)
                  )}
                </div>

                {endCard}
                <StickyActionBar
                  mobileHidden={endInView}
                  onBack={back}
                  status={statusPill}
                  extra={
                    <>
                      {vertical.renderPreview && (
                        <button type="button" onClick={() => setPreviewOpen(true)} className="inline-flex h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800 xl:hidden">
                          <Eye className="h-4 w-4" />
                          <span className="max-sm:sr-only">Preview</span>
                        </button>
                      )}
                      {exitHref && (
                        <Link href={exitHref} onClick={() => void autosave.flush()} className="hidden h-11 items-center rounded-xl px-3 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800 sm:inline-flex">
                          Save &amp; exit
                        </Link>
                      )}
                    </>
                  }
                  primary={
                    isLast
                      ? {
                          label: submitLabel,
                          onClick: () => void finish("submit"),
                          busy: busy === "submit",
                          disabled: !readiness.canSubmit || busy !== null,
                          icon: "none",
                        }
                      : { label: "Next", onClick: next }
                  }
                  secondary={
                    isLast && readiness.canSubmit
                      ? { label: publishLabel, onClick: () => void finish("publish"), busy: busy === "publish", disabled: !readiness.canPublish || busy !== null }
                      : undefined
                  }
                />
                {isLast && !readiness.canSubmit && <p className="mt-2 text-center text-xs text-slate-500 lg:text-right">{missingNote}</p>}
                {exitHref && (
                  <p className="mt-3 text-center sm:hidden">
                    <Link href={exitHref} onClick={() => void autosave.flush()} className="text-xs font-medium text-slate-500 underline underline-offset-2">
                      Save & exit
                    </Link>
                  </p>
                )}
              </main>

              <aside className="hidden space-y-4 xl:block">
                <div className={cn("sticky space-y-4 overflow-y-auto", belowSiteHeader ? "top-24 max-h-[calc(100vh-7.5rem)]" : "top-6 max-h-[calc(100vh-3rem)]")}>
                  <ScoreCard score={score} />
                  {vertical.renderPreview ? (
                    <section aria-label="Live preview" className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                      <p className="border-b border-slate-100 px-4 py-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:border-slate-800">Live preview</p>
                      <div className="p-3">{vertical.renderPreview(values)}</div>
                    </section>
                  ) : null}
                  <MandatoryFieldsTracker required={required} missing={missing} onJump={scrollToPath} />
                </div>
              </aside>
            </div>
          </div>
        </div>
        {vertical.renderPreview && (
          <Sheet open={previewOpen} onOpenChange={setPreviewOpen}>
            <SheetContent side="bottom" className="max-h-[85vh] overflow-y-auto">
              <SheetHeader>
                <SheetTitle>Preview</SheetTitle>
              </SheetHeader>
              <div className="px-4 pb-6">{previewOpen ? vertical.renderPreview(values) : null}</div>
            </SheetContent>
          </Sheet>
        )}
      </ListingEngineProvider>
    </FormProvider>
  );
}

function ShellSkeleton() {
  return (
    <div className={pageBg} aria-busy="true" aria-label="Loading">
      <div className="mx-auto max-w-3xl space-y-4 px-4 py-8">
        <div className="h-6 w-40 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
        <div className="h-8 w-72 max-w-full animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-40 animate-pulse rounded-2xl bg-white/80 dark:bg-slate-900" />
        ))}
      </div>
    </div>
  );
}
