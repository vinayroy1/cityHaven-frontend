"use client";

// Wires RTK Query (server truth) into the generic VerticalConfig the
// ListingWizardShell / ManageSectionPage consume. RHF lives in the shell.

import { useCallback, useMemo, useState } from "react";
import { getAuthToken } from "@/lib/auth/assistedSession";
import { needsAccountToPost, requestListingSignup } from "@/lib/quickSignup";
import { verifyToGoLive } from "@/lib/listingReview";
import { signUpToPost } from "@/lib/waitingListing";
import { loginUrlForCurrentPage } from "@/lib/auth/loginRedirect";
import type { ComponentType } from "react";
import { accountMobile, getStoredUserContact } from "@/lib/auth/storedUser";
import { toast } from "sonner";
import { computeReadiness } from "@/lib/listingEngine/readiness";
import type { CustomStepProps, ReadinessReport, VerticalConfig } from "@/lib/listingEngine/types";
import type { InteriorProfile, InteriorWizardSection, InteriorWizardValues } from "@/types/interior.types";
import {
  parseInteriorApiError,
  useGetMyInteriorProfileQuery,
  useCreateInteriorListingMutation,
  useGetMyInteriorReadinessQuery,
  usePatchMyInteriorSectionMutation,
  setActiveInteriorProfileId,
  usePublishMyInteriorProfileMutation,
  useSubmitMyInteriorProfileMutation,
  useAddCompanyBranchMutation,
} from "../api";
import { branchDraftToPayload, formToProfilePayload, profileToForm, sectionToWizardStep } from "./mapper";
import { interiorReadinessRules } from "./readiness";
import { interiorStepSchemas, validateInteriorAll } from "./schema";
import { createInteriorVertical, interiorStorageKey } from "./vertical";
import type { ListingPlacePrefill } from "@/lib/listingPlacePrefill";

/** Setup while logged out: the phone comes from the signup popup, so it isn't a missing item yet. */
const setupReadinessRules = interiorReadinessRules.map((r) =>
  r.id === "contactPhone" ? { ...r, check: (v: InteriorWizardValues) => !getAuthToken() || r.check(v) } : r,
);

/** The account's name, number and email where none were typed. */
function withAccountContact(v: InteriorWizardValues): InteriorWizardValues {
  const me = getStoredUserContact();
  const c = v.contact;
  return {
    ...v,
    contact: {
      ...c,
      contactName: c?.contactName?.trim() ? c.contactName : me?.name || "",
      email: c?.email?.trim() ? c.email : me?.email || "",
      phone: c?.phone || accountMobile(),
    },
  };
}

/** Thrown by save/submit/publish; `fieldErrors` keys are form paths → `form.setError`. */
export class InteriorSaveError extends Error {
  status?: number | string;
  fieldErrors: Record<string, string>;
  constructor(message: string, fieldErrors: Record<string, string> = {}, status?: number | string) {
    super(message);
    this.name = "InteriorSaveError";
    this.fieldErrors = fieldErrors;
    this.status = status;
  }
}

const toSaveError = (err: unknown) => {
  if (err instanceof InteriorSaveError) return err;
  const { message, fieldErrors, status } = parseInteriorApiError(err);
  return new InteriorSaveError(message, fieldErrors, status);
};

export type UseInteriorWizardOptions = {
  profileId?: number;
  /** Public posting page: start a brand-new listing, created at the first section save. */
  startNew?: boolean;
  /** Chunk C's `interiorCustomComponents` (passed in to keep features/ free of component imports). */
  customComponents?: Record<string, ComponentType<CustomStepProps<InteriorWizardValues>>>;
  /** City / locality page: where a new listing starts. */
  prefill?: ListingPlacePrefill;
};

export type UseInteriorWizardResult = {
  vertical: VerticalConfig<InteriorWizardValues>;
  profile: InteriorProfile | null | undefined;
  /** hydrated form values (empty defaults when there is no profile yet). */
  values: InteriorWizardValues;
  isLoading: boolean;
  isError: boolean;
  refetch: () => void;
  /** client readiness for arbitrary (live) values — server report preferred when available. */
  getReadiness: (values: InteriorWizardValues) => ReadinessReport;
  serverReadiness: ReadinessReport | undefined;
  isSaving: boolean;
  isSubmitting: boolean;
  isPublishing: boolean;
};

/**
 * The listing the posting page has created (startNew). Kept outside React state because several
 * section saves can run before the next render, and they must all share one create request.
 * `placeUnsaved`: the page's own city / locality is in the form but was never edited, so no save sends it.
 */
const creation: { id?: number; pending: Promise<number> | null; placeUnsaved?: boolean } = { pending: null };

export function useInteriorWizard(opts: UseInteriorWizardOptions = {}): UseInteriorWizardResult {
  // startNew (public posting page): no listing exists yet. It's created at the first section save,
  // so opening the form and leaving creates nothing (and needs no account until that save).
  const [createdId, setCreatedId] = useState<number | undefined>(undefined);
  const profileId = opts.profileId ?? createdId;
  // A fresh posting page starts with no listing created yet.
  useState(() => {
    creation.id = undefined;
    creation.pending = null;
    creation.placeUnsaved = !!opts.startNew && !!opts.prefill;
  });
  // Scope every /interiors/me call (saves, publish, status, billing) to this listing.
  // Set during render so it is in place before any query or mutation fires.
  setActiveInteriorProfileId(profileId);
  const notCreatedYet = !!opts.startNew && !profileId;
  const profileQuery = useGetMyInteriorProfileQuery(profileId, { skip: notCreatedYet });
  const { data: profile, refetch } = profileQuery;
  // A listing this page has just created is already on screen: waiting for (or failing) its first read must not
  // replace the filled form with a loader, which would close it and open it again empty.
  const onScreen = notCreatedYet || createdId !== undefined;
  const isLoading = !onScreen && profileQuery.isLoading;
  const isError = !onScreen && profileQuery.isError;
  const [createListing] = useCreateInteriorListingMutation();
  const { data: serverReadiness } = useGetMyInteriorReadinessQuery(undefined, { skip: !profile });
  const [patchSection, { isLoading: isSaving }] = usePatchMyInteriorSectionMutation();
  const [submitProfile, { isLoading: isSubmitting }] = useSubmitMyInteriorProfileMutation();
  const [addBranch] = useAddCompanyBranchMutation();
  const [syncedBranches] = useState(() => new Set<string>());
  const [publishProfile, { isLoading: isPublishing }] = usePublishMyInteriorProfileMutation();

  const values = useMemo(() => profileToForm(profile), [profile]);

  const serverStep = profile?.wizardStep ?? 1;

  const saveSection = useCallback(
    async (section: InteriorWizardSection, v: InteriorWizardValues) => {
      const stepNo = sectionToWizardStep(section);
      const wizardStep = Math.max(v.wizardStep || 1, stepNo, serverStep);
      try {
        // Several saves can run before the next render (back-to-back sections), so the created
        // listing is tracked in `creation` and one create request is shared: never more than one listing.
        if (notCreatedYet && !creation.id) {
          // Logged out: sign up first, with the name / phone / email from the form filled in.
          if (!getAuthToken()) {
            const c = v.contact;
            const ok = await requestListingSignup("your listing", loginUrlForCurrentPage(), {
              name: c?.contactName?.trim() || undefined,
              mobile: c?.phone || undefined,
              email: c?.email?.trim() || undefined,
            }, true);
            if (!ok) throw new InteriorSaveError("Sign up to save your listing.");
          }
          if (!creation.pending) {
            creation.pending = createListing({})
              .unwrap()
              .then((created) => {
                creation.id = created.id;
                setActiveInteriorProfileId(created.id);
                setCreatedId(created.id);
                return created.id;
              })
              .finally(() => {
                creation.pending = null;
              });
          }
          await creation.pending;
        }
        if (notCreatedYet && creation.id) setActiveInteriorProfileId(creation.id);
        if (creation.placeUnsaved && creation.id && section !== "location") {
          await patchSection({ section: "location", data: formToProfilePayload("location", v), wizardStep }).unwrap();
          creation.placeUnsaved = false;
        }
        await patchSection({ section, data: formToProfilePayload(section, v), wizardStep }).unwrap();
        if (section === "location") creation.placeUnsaved = false;
        // Locations added while signed out exist only on this device: send them once (tracked by draft id).
        for (const b of v.location?.branches ?? []) {
          if (b.serverId || syncedBranches.has(b.id)) continue;
          syncedBranches.add(b.id);
          try {
            await addBranch(branchDraftToPayload(b)).unwrap();
          } catch {
            syncedBranches.delete(b.id);
          }
        }
      } catch (err) {
        throw toSaveError(err);
      }
    },
    [patchSection, serverStep, notCreatedYet, createListing, addBranch, syncedBranches],
  );

  const submit = useCallback(
    async (v: InteriorWizardValues) => {
      const local = validateInteriorAll(v);
      if (Object.keys(local).length) throw new InteriorSaveError("Please fix the highlighted fields before submitting.", local);
      const report = computeReadiness(interiorReadinessRules, v);
      if (!report.canSubmit) throw new InteriorSaveError("Complete the items marked “Required to submit” first.");
      try {
        const sent = await submitProfile().unwrap();
        const saved = await verifyToGoLive(sent?.statusReason === "PAYMENT_DUE" && sent.status !== "PUBLISHED", sent, () => publishProfile().unwrap());
        return { live: saved?.status === "PUBLISHED" };
      } catch (err) {
        throw toSaveError(err);
      }
    },
    [submitProfile, publishProfile],
  );

  const publish = useCallback(
    async (v: InteriorWizardValues) => {
      const report = computeReadiness(interiorReadinessRules, v);
      if (!report.canPublish) throw new InteriorSaveError("Complete the items marked “Required to publish” first.");
      try {
        await publishProfile().unwrap();
      } catch (err) {
        throw toSaveError(err);
      }
    },
    [publishProfile],
  );

  /** Everything is filled in: sign up if needed, then use the account's name, number and email unless others were typed. */
  const beforeFinish = useCallback(
    async (v: InteriorWizardValues, setValue: (path: string, value: unknown) => void) => {
      if (!needsAccountToPost()) return true;
      const c = v.contact;
      const ok = await signUpToPost("interior", v, {
        fallbackHref: loginUrlForCurrentPage(),
        prefill: { name: c?.contactName?.trim() || undefined, mobile: c?.phone || undefined, email: c?.email?.trim() || undefined },
      });
      // Filled in even when the code step was closed: the contact section shows once there is an account.
      if (!getAuthToken()) return false;
      const filled = withAccountContact(v);
      const phone = filled.contact.phone;
      for (const k of ["contactName", "email", "phone"] as const) {
        if (filled.contact[k] !== c?.[k]) setValue(`contact.${k}`, filled.contact[k]);
      }
      if (!ok) return false;
      if (!phone) {
        toast.error("Add the phone number clients should call.");
        return false;
      }
      return true;
    },
    [],
  );

  const { customComponents } = opts;
  const vertical = useMemo(
    () =>
      createInteriorVertical({
        load: () => ({
          data: profile ? values : undefined,
          isLoading,
          updatedAt: profile?.updatedAt ?? null,
          // server wizardStep is 1-based (furthest saved section); the shell wants a 0-based index
          wizardStep: profile?.wizardStep ? profile.wizardStep - 1 : null,
        }),
        saveSection,
        // No account, or its email code is still missing: nothing is created until submit / publish, which asks for both.
        deferSaves: () => notCreatedYet && needsAccountToPost(),
        beforeFinish,
        // New listing on the public page: kept in the browser while the email code is missing.
        waitingForm: opts.startNew ? "interior" : undefined,
        restoreWaiting: withAccountContact,
        submit,
        publish,
        customComponents,
        readinessRules: notCreatedYet ? setupReadinessRules : interiorReadinessRules,
        // Keyed on the listing the page opened with, so creating it mid-way keeps the form's local state.
        storageKey: interiorStorageKey(opts.profileId),
        stepSchemas: interiorStepSchemas,
        prefill: profile ? undefined : opts.prefill,
      }),
    [profile, values, isLoading, saveSection, beforeFinish, notCreatedYet, submit, publish, customComponents, opts.profileId, opts.prefill, opts.startNew],
  );

  const getReadiness = useCallback((v: InteriorWizardValues) => computeReadiness(interiorReadinessRules, v), []);

  return {
    vertical,
    profile,
    values,
    isLoading,
    isError,
    refetch,
    getReadiness,
    serverReadiness,
    isSaving,
    isSubmitting,
    isPublishing,
  };
}
