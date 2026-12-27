"use client";

import { countryCodeFromName } from "@/lib/listingPlacePrefill";
import { isPhotoUploadMessage, saveErrorMessage, takeFormCrash, useListingFunnel } from "@/lib/listingFunnel";
import { requestListingSignup, isCreditGateError, isLoggedIn } from "@/lib/quickSignup";
import type { CountryCode } from "@/config/countries";
import { ListingContactCard, checkListingContact, loadListingContact, saveListingContact, type ListingContact, type ListingContactErrors } from "./ListingContactCard";
import type { ListingPreset } from "@/constants/listingSeo";
import type { ListingCity } from "@/constants/listingCities";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { FormProvider, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/utils";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { selectPropertyListing } from "@/store/store";
import {
  hydrateDraft,
  resetDraft,
  initialPropertyListingFormValues,
  saveDraft,
} from "@/features/propertyListing/slice";
import {
  useSubmitPropertyMutation,
  useUpdatePropertyMutation,
  useGetPropertyQuery,
} from "@/features/propertyListing/api";
import {
  clearPersistedDraft,
  loadPersistedDraft,
  persistDraft,
} from "@/features/propertyListing/storage";
import { mapApiToForm } from "@/features/propertyListing/apiToForm";
import { listingSteps, STEP_ALIASES } from "@/features/propertyListing/formConfig/steps";
import { withCoworkingText } from "@/features/propertyListing/formConfig/coworkingScope";
import { predicates } from "@/features/propertyListing/formConfig/conditions";
import { computeListingScore } from "@/features/propertyListing/formConfig/scoring";
import {
  requiredPathsForStep,
  unmetAnySections,
  getRequiredFieldsForStep,
  estimateMinutesLeft,
  isFieldFilled,
  type RequiredFieldMeta,
} from "@/features/propertyListing/formConfig/validation";
import { suggestTitle, suggestDescription } from "@/features/propertyListing/formConfig/derive";
import { APP_CONFIG } from "@/constants/app-config";
import type { PropertyListingFormValues, PropertyLocationBlock } from "@/types/propertyListing.types";
import type { FieldPath } from "react-hook-form";
import dynamic from "next/dynamic";
import { Stepper } from "./Stepper";
import { PROPERTY_SUBTYPES } from "@/constants/backend-schema";
import { MobileStepBar } from "./MobileStepBar";
import { PropertyScore } from "./PropertyScore";
import { SectionRenderer } from "./SectionRenderer";
import { ShowMissingContext } from "./showMissing";
import { MandatoryFieldsTracker } from "./MandatoryFieldsTracker";
import type { PublishedListing } from "./PublishSuccess";

const LocationStep = dynamic(() => import("./LocationStep").then((m) => m.LocationStep), {
  ssr: false,
  loading: () => <div className="py-12 text-center text-sm text-slate-500">Loading location picker…</div>,
});
const PublishSuccess = dynamic(() => import("./PublishSuccess").then((m) => m.PublishSuccess), {
  ssr: false,
});
import { useMyOrganizationsQuery } from "@/features/organizations/api";
import { panel } from "./theme";
import { registerBackHandler } from "@/lib/navigation/backNavigation";
import { getCountry } from "@/config/countries";
import { isValidPhone } from "@/lib/money";

// Not needed on first view: the workspace card only shows for users in an organization, and the
// admin cards only in admin mode. Loading them on demand keeps them out of the public page's bundle.
const WorkspacePicker = dynamic(() => import("./WorkspacePicker").then((m) => m.WorkspacePicker), { ssr: false });
const AdminOwnerSourcingCard = dynamic(
  () => import("./AdminOwnerSourcingCard").then((m) => m.AdminOwnerSourcingCard),
  { ssr: false },
);
const AdminDeduplicationAlert = dynamic(
  () => import("./AdminDeduplicationAlert").then((m) => m.AdminDeduplicationAlert),
  { ssr: false },
);
import { getSelectedCountry, useCountryCode } from "@/lib/country/countryStore";
import { CreditCostNote } from "@/components/billing/CreditCostNote";

const PG_SUBTYPES = ["pg-private-room", "pg-shared-room", "pg-bed"];
/** The type picker sets category + type together: keep the type when it already belongs to the new category. */
const subtypeFitsCategory = (subType: string | undefined, resCom: string | undefined) => {
  if (!subType) return false;
  const typeSlug = PROPERTY_SUBTYPES.find((s) => s.slug === subType)?.propertyTypeSlug;
  return typeSlug === (resCom === "COMMERCIAL" ? "commercial" : "residential");
};
/** Where the admin store keeps the signed-in staff profile. */
const STAFF_KEY = "awasio_admin_current_staff";


/**
 * Location pre-filled from a city / locality landing page. A locality page sets the locality, pincode and map
 * point too; a city page only the city, and clears a locality from another city left in a saved draft.
 */
function placeLocation(
  location: PropertyLocationBlock,
  city: ListingCity,
  locality?: { name: string; pincode?: string; lat?: number; lng?: number },
): PropertyLocationBlock & { state?: string; country?: string } {
  const sameCity = String(location?.cityName ?? "").toLowerCase() === city.city.toLowerCase();
  return {
    ...location,
    cityName: city.city,
    state: city.state,
    country: city.country,
    countryCode: countryCodeFromName(city.country),
    ...(locality
      ? {
          locality: locality.name,
          localityId: undefined,
          ...(locality.pincode ? { pincode: locality.pincode } : {}),
          ...(locality.lat != null && locality.lng != null ? { latitude: locality.lat, longitude: locality.lng } : {}),
        }
      : sameCity
        ? {}
        : { locality: "", localityId: undefined, pincode: "", latitude: null, longitude: null }),
  };
}


/** At least one photo (not a video, not a failed upload) is required to publish. */
const PHOTO_FIELD = "media.mediaIds";
function hasPhoto(values: PropertyListingFormValues): boolean {
  const uploads = (values.meta?.draftState as { mediaUploads?: Array<{ type?: string; error?: string }> } | undefined)?.mediaUploads;
  return Array.isArray(uploads) && uploads.some((m) => !m.error && !String(m.type || "").startsWith("video"));
}
const stepHasPhotos = (s: { sections?: Array<{ fields: Array<{ type: string }> }> }) =>
  (s.sections ?? []).some((sec) => sec.fields.some((f) => f.type === "media"));
const PHOTO_ERROR = "Please add at least 1 photo of the property.";

export function PropertyListingFlow({
  propertyId: propIdOverride,
  adminMode = false,
  onSuccessRedirect,
  assistedOwner,
  onAssistedSaved,
  preset,
  cityContext,
  localityPrefill,
  askContactOnStart = true,
}: {
  propertyId?: string;
  adminMode?: boolean;
  onSuccessRedirect?: string;
  /** Staff-assisted mode: the owner is fixed (API calls carry the owner's assisted token). */
  assistedOwner?: { id: number; name: string | null; mobileNumber: string };
  onAssistedSaved?: (created: { id?: number; slug?: string | null; title?: string | null }) => void;
  /** Category landing pages (/list-plot-for-sale…): start a NEW listing at this classification. A saved draft wins. */
  preset?: ListingPreset;
  /** City landing pages (/post-property-free/lucknow…): pre-fill location city, state & country. */
  cityContext?: ListingCity;
  /** Locality landing pages (/rent-out-flat/pune/baner): also pre-fill the locality, pincode and map point. */
  localityPrefill?: { name: string; pincode?: string; lat?: number; lng?: number };
  /** Ask logged-out posters for name, mobile and email on step 1. Off on /post-property-free (people left on seeing it). */
  askContactOnStart?: boolean;
}) {
  const isAssisted = Boolean(assistedOwner);
  const router = useRouter();
  const searchParams = useSearchParams();
  const propertyId = propIdOverride ?? searchParams.get("id") ?? undefined;
  // "Duplicate listing": prefill a NEW draft from an existing listing (never publishes on its own).
  const duplicateOf = propertyId ? undefined : (searchParams.get("duplicateOf") ?? undefined);
  const organizationIdFromQuery = searchParams.get("orgId") ?? undefined;
  const dispatch = useAppDispatch();
  // The Redux draft is only a mirror of the form; a new listing never starts from it (it would still
  // hold the last submitted or edited listing). Restoring unfinished work goes through localStorage.
  useAppSelector(selectPropertyListing);

  const storageKey = adminMode ? "adminPropertySourcingDraft" : undefined;

  useEffect(() => {
    if (typeof window !== "undefined") {
      if (adminMode && !isAssisted) {
        const adminStaff = localStorage.getItem(STAFF_KEY);
        const adminToken = localStorage.getItem("awasio_admin_token") || localStorage.getItem(APP_CONFIG.AUTH.TOKEN_KEY);
        if (!adminStaff && !adminToken) {
          router.replace(`/admin/login?redirect=/admin/properties/create`);
        }
      } else {
        // New listings can be filled in logged out (draft is saved locally); login is asked
        // before photos/publish. Editing an existing listing still needs a session.
        const token = localStorage.getItem(APP_CONFIG.AUTH.TOKEN_KEY);
        if (!token && (propertyId || duplicateOf)) {
          const redirectUrl = propertyId ? `/post-property-free?id=${propertyId}` : `/post-property-free?duplicateOf=${duplicateOf}`;
          router.replace(`/login?redirect=${encodeURIComponent(redirectUrl)}`);
        }
      }
    }
  }, [router, propertyId, duplicateOf, adminMode, isAssisted]);

  const [submitProperty, submitState] = useSubmitPropertyMutation();
  const [updateProperty, updateState] = useUpdatePropertyMutation();
  const { data: existing } = useGetPropertyQuery(propertyId as string, { skip: !propertyId });
  const { data: duplicateSource } = useGetPropertyQuery(duplicateOf as string, { skip: !duplicateOf });
  const [duplicateFrom, setDuplicateFrom] = useState<{ id: string; title: string; flatNumber?: string; houseNumber?: string; price?: number } | null>(null);
  const [hasToken, setHasToken] = useState(false);
  useEffect(() => {
    if (typeof window !== "undefined") {
      setHasToken(Boolean(localStorage.getItem(APP_CONFIG.AUTH.TOKEN_KEY)));
    }
  }, []);
  const { data: myOrganizations = [] } = useMyOrganizationsQuery(undefined, { skip: !hasToken });

  const [stepIndex, setStepIndex] = useState(0);
  // Set when Continue / Publish finds gaps: missing fields stay outlined in red until filled.
  const [showMissing, setShowMissing] = useState(false);
  const [maxVisited, setMaxVisited] = useState(adminMode ? listingSteps.length - 1 : 0);
  const [published, setPublished] = useState<PublishedListing | null>(null);
  const [resume, setResume] = useState<{ form: PropertyListingFormValues; step?: number } | null>(null);
  // Category page + a saved draft of another category: the page's category is shown; the draft is only offered.
  const [draftOffer, setDraftOffer] = useState<{ form: PropertyListingFormValues; step?: number } | null>(null);
  const hydratedRef = useRef(false);
  // Set after a successful submit/update so the autosave watcher can't write the finished listing back.
  const doneRef = useRef(false);

  const form = useForm<PropertyListingFormValues>({
    mode: "onChange",
    defaultValues: {
      ...initialPropertyListingFormValues,
      context: {
        ...initialPropertyListingFormValues.context,
        postedAs: "OWNER",
        isAssistedListing: adminMode,
        source: "GOOGLE_SOURCED",
        sendOwnerNotification: true,
      },
      publishOptions: {
        status: adminMode ? "ACTIVE" : "DRAFT",
        qcRequired: !adminMode,
      },
    },
  });

  // New listing: start in the portal country the visitor picked (still changeable on the Location step).
  useEffect(() => {
    if (propertyId || duplicateOf) return;
    if (form.getValues("location.cityName")) return;
    const portal = getSelectedCountry();
    if (portal !== (form.getValues("location.countryCode") || "IN")) form.setValue("location.countryCode", portal);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // New listing: picking another country in the header moves the form there too (its address is cleared,
  // as cities, regions and postcodes differ). Editing a listing never follows the header.
  const portalCountry = useCountryCode();
  const [locationKey, setLocationKey] = useState(0);
  const lastPortalRef = useRef(portalCountry);
  useEffect(() => {
    if (lastPortalRef.current === portalCountry) return;
    lastPortalRef.current = portalCountry;
    if (propertyId || duplicateOf) return;
    if ((form.getValues("location.countryCode") || "IN") === portalCountry) return;
    form.setValue("location", {
      ...form.getValues("location"),
      countryCode: portalCountry,
      cityName: "",
      locality: "",
      pincode: "",
      latitude: null,
      longitude: null,
      state: "",
    } as PropertyLocationBlock);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- remount the location step so its own state follows
    setLocationKey((k) => k + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [portalCountry]);

  const values = useWatch({ control: form.control }) as PropertyListingFormValues;
  const score = useMemo(() => computeListingScore(listingSteps, values ?? {}), [values]);

  const activeSelectedOrg = useMemo(() => {
    if (!values?.context?.organizationId) return null;
    return myOrganizations.find((o) => String(o.id) === String(values.context.organizationId)) || null;
  }, [myOrganizations, values?.context?.organizationId]);

  const isViewerInSelectedOrg = activeSelectedOrg?.role?.name === "VIEWER";

  // Hydrate an existing listing for editing.
  useEffect(() => {
    if (existing && !hydratedRef.current) {
      hydratedRef.current = true;
      const mapped = mapApiToForm(existing as Record<string, unknown>);
      prevClassificationRef.current = {
        listingType: mapped.context?.listingType,
        resCom: mapped.context?.resCom,
        subType: mapped.context?.propertySubTypeSlug,
      };
      pendingHydrationRef.current = prevClassificationRef.current;
      form.reset(mapped);
      dispatch(hydrateDraft(mapped));
    }
  }, [existing, form, dispatch]);

  // Duplicate: copy everything shared (location, society, amenities, rules, photos), clear what
  // differs per unit (flat/house/plot no., floor, price, available-from) and start a fresh draft.
  useEffect(() => {
    if (!duplicateOf || !duplicateSource || hydratedRef.current) return;
    hydratedRef.current = true;
    const src = mapApiToForm(duplicateSource as Record<string, unknown>);
    const uploads = (src.meta?.draftState as { mediaUploads?: Array<Record<string, unknown>> } | undefined)?.mediaUploads;
    const copy: PropertyListingFormValues = {
      ...src,
      location: { ...src.location, flatNumber: undefined, houseNumber: undefined, plotNumber: undefined, address: undefined },
      details: { ...src.details, floorNumber: undefined },
      pricing: { ...src.pricing, price: undefined, pricePerSqFt: undefined, priceInWords: undefined },
      availability: { ...src.availability, availableFrom: undefined },
      meta: {
        ...src.meta,
        title: undefined,
        draftState: uploads
          ? {
              ...(src.meta?.draftState as object),
              // Same photo files, new media rows: drop the original's media ids.
              mediaUploads: uploads.map((m) => ({ ...m, id: undefined, localId: `dup-${String(m.localId)}` })),
            }
          : src.meta?.draftState,
      },
      media: { mediaIds: undefined },
      publishOptions: { status: "DRAFT", qcRequired: !adminMode },
    } as PropertyListingFormValues;
    prevClassificationRef.current = {
      listingType: copy.context?.listingType,
      resCom: copy.context?.resCom,
      subType: copy.context?.propertySubTypeSlug,
    };
    pendingHydrationRef.current = prevClassificationRef.current;
    isTitleCustomRef.current = false;
    isDescCustomRef.current = true; // keep the owner's description
    form.reset(copy);
    dispatch(hydrateDraft(copy));
    setMaxVisited(listingSteps.length - 1);
    setDuplicateFrom({
      id: duplicateOf,
      title: String((duplicateSource as { title?: string }).title || "your listing"),
      flatNumber: src.location?.flatNumber || undefined,
      houseNumber: src.location?.houseNumber || undefined,
      price: src.pricing?.price ?? undefined,
    });
  }, [duplicateOf, duplicateSource, form, dispatch, adminMode]);

  // Immediately hydrate saved draft on mount (for a fresh "create" session).
  useEffect(() => {
    if (propertyId || duplicateOf) return;
    if (hydratedRef.current) return;
    hydratedRef.current = true;
    const persisted = loadPersistedDraft(storageKey);
    const crashed = takeFormCrash();
    const draftMatchesPreset =
      !preset ||
      (Object.keys(preset) as (keyof ListingPreset)[]).every(
        (k) => (persisted?.form?.context?.[k] ?? "") === (preset[k] ?? ""),
      );
    if (persisted?.form && !draftMatchesPreset) {
      // Opened /list-pg-hostel with a "flat for rent" draft saved: start this page's category at step 1
      // and offer the old draft instead of jumping into it.
      setDraftOffer(persisted);
    }
    if (persisted?.form && draftMatchesPreset) {
      prevClassificationRef.current = {
        listingType: persisted.form.context?.listingType,
        resCom: persisted.form.context?.resCom,
        subType: persisted.form.context?.propertySubTypeSlug,
      };
      pendingHydrationRef.current = prevClassificationRef.current;
      // A restored title/description that differs from the generated one was
      // typed by the user; don't let the auto-generator overwrite it.
      const restoredTitle = persisted.form.meta?.title;
      if (restoredTitle && restoredTitle !== suggestTitle(persisted.form)) isTitleCustomRef.current = true;
      const restoredDesc = persisted.form.meta?.description;
      if (restoredDesc && restoredDesc !== suggestDescription(persisted.form)) isDescCustomRef.current = true;
      const restoredForm = cityContext
        ? {
            ...persisted.form,
            location: placeLocation(persisted.form.location, cityContext, localityPrefill),
          }
        : persisted.form;
      form.reset(restoredForm);
      dispatch(hydrateDraft(restoredForm));
      const s = persisted.step && persisted.step > 0 ? persisted.step : 0;
      // Category pages always open on step 1 (category shown, pre-selected); filled steps stay reachable.
      // After a crash, "Try again" goes back to the step the person was on.
      setStepIndex(preset && !crashed ? 0 : s);
      setMaxVisited(adminMode ? listingSteps.length - 1 : s);
      setResume(persisted);
    } else if (preset || cityContext) {
      const current = form.getValues();
      const next = {
        ...current,
        ...(preset ? { context: { ...current.context, ...preset } } : {}),
        ...(cityContext ? { location: placeLocation(current.location, cityContext, localityPrefill) } : {}),
      };
      prevClassificationRef.current = {
        listingType: next.context.listingType,
        resCom: next.context.resCom,
        subType: next.context.propertySubTypeSlug,
      };
      pendingHydrationRef.current = prevClassificationRef.current;
      form.reset(next);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [propertyId, duplicateOf, form, dispatch, storageKey, adminMode]);

  useEffect(() => {
    if (propertyId) return;
    if (organizationIdFromQuery) {
      form.setValue("context.organizationId", organizationIdFromQuery, { shouldDirty: true });
    }
  }, [form, organizationIdFromQuery, propertyId]);

  // Autosave to localStorage + Redux (debounced) only after form has been hydrated.
  // Only for NEW listings: editing an existing one must not overwrite the "post a property" draft.
  useEffect(() => {
    if (!hydratedRef.current || propertyId) return;
    const sub = form.watch((v) => {
      if (doneRef.current) return;
      persistDraft({ form: v as PropertyListingFormValues, step: stepIndex }, storageKey);
    });
    return () => sub.unsubscribe();
  }, [form, stepIndex, storageKey, propertyId]);

  // Cross-field resets keyed on user changes to the classification fields.
  const listingType = values?.context?.listingType;
  const resCom = values?.context?.resCom;
  const subType = values?.context?.propertySubTypeSlug;
  const prevClassificationRef = useRef<{ listingType?: string; resCom?: string; subType?: string } | null>(null);
  // Set when form.reset() hydrates a draft/listing. Until the watched values
  // reflect the hydrated classification, the reset effect below must not
  // treat the stale defaults -> hydrated values transition as a user change
  // (it would wipe propertySubTypeSlug for e.g. commercial listings).
  const pendingHydrationRef = useRef<{ listingType?: string; resCom?: string; subType?: string } | null>(null);

  useEffect(() => {
    // Skip before form is hydrated
    if (!hydratedRef.current) return;

    const pending = pendingHydrationRef.current;
    if (pending) {
      if (
        (pending.listingType ?? "") === (listingType ?? "") &&
        (pending.resCom ?? "") === (resCom ?? "") &&
        (pending.subType ?? "") === (subType ?? "")
      ) {
        pendingHydrationRef.current = null;
        prevClassificationRef.current = { listingType, resCom, subType };
      }
      return;
    }

    // Skip on initial classification recording
    if (!prevClassificationRef.current) {
      prevClassificationRef.current = { listingType, resCom, subType };
      return;
    }

    const prev = prevClassificationRef.current;
    const listingTypeChanged = prev.listingType !== listingType;
    const resComChanged = prev.resCom !== resCom;
    const subTypeChanged = prev.subType !== subType;
    prevClassificationRef.current = { listingType, resCom, subType };

    if (!listingTypeChanged && !resComChanged && !subTypeChanged) {
      return;
    }

    if (listingType === "PG") {
      if (resCom !== "RESIDENTIAL") form.setValue("context.resCom", "RESIDENTIAL", { shouldDirty: true });
      if (subType && !PG_SUBTYPES.includes(subType)) {
        form.setValue("context.propertySubTypeSlug", "", { shouldDirty: true });
        form.clearErrors(["context.propertySubTypeSlug"]);
      }
      form.setValue("details.bedrooms", undefined, { shouldDirty: true });
      form.setValue("details.balconies", undefined, { shouldDirty: true });
    } else if (listingTypeChanged && subType && PG_SUBTYPES.includes(subType)) {
      form.setValue("context.propertySubTypeSlug", "", { shouldDirty: true });
      form.clearErrors(["context.propertySubTypeSlug"]);
    }

    // When property category changes (e.g. from RESIDENTIAL to COMMERCIAL or vice versa), always clear subtype and dependents
    // Residential ⇄ commercial keeps a plot a plot (plot-land-res ⇄ plot-land-com) instead of clearing the type.
    const plotSwap =
      resComChanged && subType?.includes("plot-land")
        ? resCom === "COMMERCIAL" ? "plot-land-com" : "plot-land-res"
        : null;
    if (plotSwap) {
      prevClassificationRef.current = { listingType, resCom, subType: plotSwap };
      form.setValue("context.propertySubTypeSlug", plotSwap, { shouldDirty: true });
      form.setValue("context.propertySubCategorySlug", "", { shouldDirty: true });
      form.setValue("context.locatedInsideSlug", "", { shouldDirty: true });
    } else if (resComChanged && !subtypeFitsCategory(subType, resCom)) {
      form.setValue("context.propertySubTypeSlug", "", { shouldDirty: true });
      form.setValue("context.propertySubCategorySlug", "", { shouldDirty: true });
      form.setValue("context.locatedInsideSlug", "", { shouldDirty: true });
      form.clearErrors(["context.propertySubTypeSlug", "context.propertySubCategorySlug", "context.locatedInsideSlug"]);
    }

    if (subTypeChanged && subType && !["office", "retail"].includes(subType)) {
      if (values?.context?.propertySubCategorySlug) {
        form.setValue("context.propertySubCategorySlug", "", { shouldDirty: true });
        form.clearErrors(["context.propertySubCategorySlug"]);
      }
      if (values?.context?.locatedInsideSlug) {
        form.setValue("context.locatedInsideSlug", "", { shouldDirty: true });
        form.clearErrors(["context.locatedInsideSlug"]);
      }
    }
    if (subType?.includes("plot-land")) {
      form.setValue("details.bedrooms", undefined, { shouldDirty: true });
      form.setValue("details.bathrooms", undefined, { shouldDirty: true });
      form.setValue("details.balconies", undefined, { shouldDirty: true });
      form.setValue("amenities.furnishing", undefined, { shouldDirty: true });
    }
    // Allow title and description to regenerate when classification or subType changes
    isTitleCustomRef.current = false;
    isDescCustomRef.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listingType, resCom, subType]);

  // Real-time Title & Description Auto-Generator based on user selections
  const lastAutoTitleRef = useRef<string>("");
  const lastAutoDescRef = useRef<string>("");
  const isTitleCustomRef = useRef<boolean>(false);
  const isDescCustomRef = useRef<boolean>(false);

  // Builders sell new inventory: preselect "New booking" (still editable) when nothing is chosen.
  const postedAsValue = values?.context?.postedAs;
  useEffect(() => {
    if (!hydratedRef.current) return;
    if (listingType === "SELL" && postedAsValue === "BUILDER" && !form.getValues("context.saleType")) {
      form.setValue("context.saleType", "NEW_BOOKING", { shouldDirty: true });
    }
  }, [listingType, postedAsValue, form]);

  // Watch for manual user edits on title & description to freeze auto-generation
  useEffect(() => {
    const currentTitle = form.getValues("meta.title");
    // An empty value counts as a manual edit too (select-all + delete), otherwise
    // the generator refills the field and the user's typing is appended to it.
    if (lastAutoTitleRef.current && currentTitle !== lastAutoTitleRef.current) {
      isTitleCustomRef.current = true;
    }
    const currentDesc = form.getValues("meta.description");
    if (lastAutoDescRef.current && currentDesc !== lastAutoDescRef.current) {
      isDescCustomRef.current = true;
    }
  }, [values?.meta?.title, values?.meta?.description, form]);

  // Dynamically update Title & Description in real time as user changes property config
  useEffect(() => {
    if (propertyId) return;

    if (!isTitleCustomRef.current && values?.location?.cityName) {
      const newTitle = suggestTitle(values);
      if (newTitle && newTitle !== form.getValues("meta.title")) {
        form.setValue("meta.title", newTitle, { shouldDirty: true });
        lastAutoTitleRef.current = newTitle;
      }
    }

    if (!isDescCustomRef.current && values?.location?.cityName) {
      const newDesc = suggestDescription(values);
      if (newDesc && newDesc !== form.getValues("meta.description")) {
        form.setValue("meta.description", newDesc, { shouldDirty: true });
        lastAutoDescRef.current = newDesc;
      }
    }
  }, [
    values?.context,
    values?.details,
    values?.location,
    values?.pricing,
    values?.amenities,
    propertyId,
    form,
  ]);

  // Co-working listings get their own step / section wording (same steps and fields).
  const isCoworking = predicates.isCoworking(values ?? {});
  const displaySteps = useMemo(() => (isCoworking ? withCoworkingText(listingSteps) : listingSteps), [isCoworking]);
  const step = displaySteps[stepIndex];
  const isLast = stepIndex === listingSteps.length - 1;
  // The sticky bar hides while the end-of-step block is on screen (one clear Continue at a time).
  const [endEl, setEndEl] = useState<HTMLDivElement | null>(null);
  const [endInView, setEndInView] = useState(false);
  useEffect(() => {
    const el = endEl;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setEndInView(e.isIntersecting), { threshold: 0.4 });
    io.observe(el);
    return () => {
      io.disconnect();
      setEndInView(false);
    };
  }, [endEl]);
  const stepLabels = useMemo(() => displaySteps.map((s) => s.label), [displaySteps]);
  // Funnel tracking for new listings by the public (not edits, admin or staff-assisted listings).
  const funnel = useListingFunnel("property", { steps: stepLabels, stepIndex, disabled: adminMode || isAssisted || Boolean(propertyId) });

  // Logged-out posters give their name, mobile + email on step 1: pre-fills the signup popup at publish (only a
  // password left) and lets the funnel show who stopped. Not saved on the listing.
  const askContactAllowed = askContactOnStart && !adminMode && !isAssisted && !propertyId;
  const [loggedIn, setLoggedIn] = useState(true);
  useEffect(() => {
    const sync = () => setLoggedIn(isLoggedIn());
    sync();
    window.addEventListener("auth-change", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("auth-change", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  const [contact, setContactState] = useState<ListingContact>({ name: "", mobile: "", email: "" });
  const [contactErrors, setContactErrors] = useState<ListingContactErrors>({});
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read once from this browser after mount
    setContactState(loadListingContact());
  }, []);
  const setContact = (c: ListingContact) => {
    setContactState(c);
    saveListingContact(c);
    setContactErrors({});
  };
  const askContact = askContactAllowed && !loggedIn;
  const sentContactRef = useRef("");
  const contactCountry = () => String(form.getValues("location.countryCode") || "IN").toUpperCase() as CountryCode;
  const busy = submitState.isLoading || updateState.isLoading;

  const requiredFieldsMeta = useMemo(() => {
    return getRequiredFieldsForStep(step, values ?? {});
  }, [step, values]);

  const minutesLeft = useMemo(() => estimateMinutesLeft(listingSteps, stepIndex, values ?? {}), [stepIndex, values]);

  const missingRequiredFields = useMemo(() => {
    return requiredFieldsMeta.filter((f) => !isFieldFilled(values ?? {}, f.id));
  }, [requiredFieldsMeta, values]);

  // Keyed on the missing ids as text, so typing in a field doesn't give the context a new value (and
  // redraw every field that reads it) unless the set of missing fields actually changed.
  const missingKey = showMissing ? missingRequiredFields.map((f) => f.id).join("|") : "";
  const missingCtx = useMemo(
    () => ({ show: showMissing, ids: new Set(missingKey ? missingKey.split("|") : []) as ReadonlySet<string> }),
    [showMissing, missingKey],
  );

  const scrollToField = (fieldId: string) => {
    const el = document.getElementById(`field-container-${fieldId}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      el.classList.add("ring-2", "ring-rose-500", "ring-offset-2", "bg-rose-50/50");
      setTimeout(() => {
        el.classList.remove("ring-2", "ring-rose-500", "ring-offset-2", "bg-rose-50/50");
      }, 2500);
    }
  };

  /**
   * Photos upload and publishing need an account. Logged out: save the draft and open the signup popup
   * here; once signed in, `onSignedIn` carries on. Returns true when the caller should stop for now.
   */
  const redirectToLoginIfNeeded = (resumeStep: number, onSignedIn?: () => void) => {
    if (adminMode || typeof window === "undefined" || localStorage.getItem(APP_CONFIG.AUTH.TOKEN_KEY)) return false;
    persistDraft({ form: form.getValues(), step: resumeStep }, storageKey);
    // Login page (back to this page, where the saved draft restores) only if the popup can't open.
    const fallback = `/login?redirect=${encodeURIComponent(window.location.pathname || "/post-property-free")}`;
    void requestListingSignup("your property", fallback, { name: contact.name.trim(), mobile: contact.mobile, email: contact.email, country: contactCountry() }).then((ok) => {
      if (ok) onSignedIn?.();
    });
    return true;
  };

  const goToStep = (i: number) => {
    setShowMissing(false);
    // Photos are kept in the browser until publish (lib/deferredUpload), so no account is needed to reach them.
    dispatch(saveDraft(form.getValues()));
    setStepIndex(i);
    setMaxVisited((m) => Math.max(m, i));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Intercept back presses in Expo WebView or browser when in steps > 0
  useEffect(() => {
    if (stepIndex <= 0) return;
    const unregister = registerBackHandler(() => {
      goToStep(stepIndex - 1);
      return true; // handled
    });
    return unregister;
  }, [stepIndex]);

  const handleNext = async () => {
    if (isViewerInSelectedOrg) {
      toast.error("Viewer role cannot publish listings under this organization. Please switch to My Account or update your role.");
      return;
    }
    const paths = requiredPathsForStep(step, form.getValues()) as FieldPath<PropertyListingFormValues>[];
    const triggered = paths.length === 0 || (await form.trigger(paths, { shouldFocus: true }));
    // trigger() only validates fields with registered rules; custom steps
    // (location) and some config fields have none, so check values directly.
    const unfilled = paths.filter((p) => !isFieldFilled(form.getValues(), p));
    const ok = triggered && unfilled.length === 0;
    if (!ok) {
      setShowMissing(true);
      const currentValues = form.getValues();
      if (unfilled.length > 0 && unfilled.every((p) => p.startsWith("location."))) {
        scrollToField("location.cityName");
        const labels: Record<string, string> = { "location.cityName": "City", "location.locality": "Locality" };
        toast.error(`Please complete mandatory fields: ${unfilled.map((p) => labels[p] ?? p).join(", ")}`);
        return;
      }
      const stillMissing = requiredFieldsMeta.filter((f) => !isFieldFilled(currentValues, f.id));
      if (stillMissing.length > 0) {
        scrollToField(stillMissing[0].id);
        const labels = stillMissing.map((f) => f.label).slice(0, 3).join(", ");
        const extraCount = stillMissing.length > 3 ? ` (+${stillMissing.length - 3} more)` : "";
        toast.error(`Please complete mandatory fields: ${labels}${extraCount}`);
      } else {
        toast.error("Please complete the highlighted fields.");
      }
      return;
    }
    const anyMissing = unmetAnySections(step, form.getValues());
    if (anyMissing.length > 0) {
      setShowMissing(true);
      scrollToField(anyMissing[0].id);
      toast.error(anyMissing[0].label);
      return;
    }
    if (stepHasPhotos(step) && !hasPhoto(form.getValues())) {
      setShowMissing(true);
      scrollToField(PHOTO_FIELD);
      toast.error(PHOTO_ERROR);
      return;
    }
    if (askContact && stepIndex === 0) {
      const r = checkListingContact(contact, contactCountry());
      if (!("ok" in r)) {
        setContactErrors(r);
        document.getElementById("listing-contact")?.scrollIntoView({ behavior: "smooth", block: "center" });
        toast.error("Please add your name, mobile number and email.");
        return;
      }
      const key = `${r.ok}|${contact.email.trim().toLowerCase()}`;
      if (sentContactRef.current !== key) {
        sentContactRef.current = key;
        funnel.contact(r.ok, contact.email.trim(), contact.name.trim());
      }
    }
    dispatch(saveDraft(form.getValues()));
    goToStep(Math.min(listingSteps.length - 1, stepIndex + 1));
  };

  const handlePublish = async () => {
    if (isViewerInSelectedOrg) {
      toast.error("Viewer role cannot publish listings under this organization. Please switch to My Account or update your role.");
      return;
    }

    if (adminMode && !isAssisted) {
      const ownerContact = form.getValues("context.ownerContact");
      const ownerCountry = getCountry(form.getValues("location.countryCode"));
      if (!isValidPhone(ownerContact, ownerCountry.code)) {
        toast.error(`Please enter a valid ${ownerCountry.phoneDigits}-digit ${ownerCountry.name} mobile number for the owner in Step 1.`);
        goToStep(0);
        return;
      }
    }

    const paths = listingSteps
      .flatMap((s) => requiredPathsForStep(s, form.getValues()))
      .filter((p, i, a) => a.indexOf(p) === i) as FieldPath<PropertyListingFormValues>[];
    const triggered = await form.trigger(paths, { shouldFocus: true });
    const unfilledStepIndex = listingSteps.findIndex((s) =>
      requiredPathsForStep(s, form.getValues()).some((p) => !isFieldFilled(form.getValues(), p)),
    );
    if (!triggered || unfilledStepIndex !== -1) {
      toast.error("Some required details are missing.");
      if (unfilledStepIndex !== -1 && unfilledStepIndex !== stepIndex) goToStep(unfilledStepIndex);
      setShowMissing(true);
      return;
    }
    const anyStepIndex = listingSteps.findIndex((s) => unmetAnySections(s, form.getValues()).length > 0);
    if (anyStepIndex !== -1) {
      toast.error(unmetAnySections(listingSteps[anyStepIndex], form.getValues())[0].label);
      if (anyStepIndex !== stepIndex) goToStep(anyStepIndex);
      setShowMissing(true);
      return;
    }
    if (!hasPhoto(form.getValues())) {
      const photoStep = listingSteps.findIndex(stepHasPhotos);
      toast.error(PHOTO_ERROR);
      if (photoStep !== -1 && photoStep !== stepIndex) goToStep(photoStep);
      else scrollToField(PHOTO_FIELD);
      setShowMissing(true);
      return;
    }
    // Only once the listing is complete: nobody creates an account just to be told a photo is missing.
    if (redirectToLoginIfNeeded(stepIndex, () => void handlePublish())) return;
    const payload = form.getValues();

    // Duplicate guard: same unit number and price as the original looks like a repost.
    if (duplicateFrom) {
      const sameUnit =
        (payload.location?.flatNumber || "") === (duplicateFrom.flatNumber || "") &&
        (payload.location?.houseNumber || "") === (duplicateFrom.houseNumber || "");
      const samePrice = Number(payload.pricing?.price) === Number(duplicateFrom.price);
      if (
        sameUnit &&
        samePrice &&
        !window.confirm(`This looks identical to "${duplicateFrom.title}" (same unit no. and price). Post it anyway?`)
      ) {
        goToStep(Math.max(0, listingSteps.findIndex((s) => s.id === STEP_ALIASES.location)));
        return;
      }
    }

    if (adminMode) {
      try {
        const rawStaff = localStorage.getItem(STAFF_KEY);
        if (rawStaff) {
          const staffObj = JSON.parse(rawStaff);
          if (staffObj?.id) {
            payload.context.createdById = staffObj.id;
          }
        }
      } catch {
        /* no stored staff */
      }
      payload.context.isAssistedListing = true;
      if (assistedOwner) {
        payload.context.ownerId = assistedOwner.id;
        payload.context.ownerName = assistedOwner.name || payload.context.ownerName;
        payload.context.ownerContact = assistedOwner.mobileNumber;
        // The backend applies the normal publish/QC policy for the owner's account.
        payload.publishOptions = { status: "ACTIVE", qcRequired: true };
      }
      if (!payload.publishOptions?.status) {
        payload.publishOptions = {
          status: "ACTIVE",
          qcRequired: false,
        };
      }
    } else {
      // Stamp the current user so the listing shows under "My listings".
      try {
        const raw = localStorage.getItem("awasio_user");
        const uid = raw ? (JSON.parse(raw) as { id?: number }).id : undefined;
        if (uid && !payload.context.ownerId) {
          payload.context = { ...payload.context, ownerId: uid, createdById: uid };
        }
      } catch {
        /* no stored user */
      }
      // Live vs. review is decided by the backend from the admin review policy.
      payload.publishOptions = { status: "ACTIVE", qcRequired: true };
    }

    dispatch(saveDraft(payload));
    try {
      if (propertyId) {
        await updateProperty({ id: propertyId, formValues: payload }).unwrap();
        // Bust the ISR-cached public detail page (reachable by id or slug).
        const slug = (existing as { slug?: string } | undefined)?.slug;
        await fetch("/api/properties/revalidate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ keys: [String(propertyId), slug].filter(Boolean) }),
        }).catch(() => undefined);
        doneRef.current = true;
        dispatch(resetDraft());
        toast.success("Listing updated.");
      } else {
        const res = (await submitProperty(payload).unwrap()) as unknown as Record<string, unknown>;
        const created = ((res?.data as Record<string, unknown>) ?? res) as Record<string, unknown>;
        // Listing exists on the server now: drop every local copy of the form.
        doneRef.current = true;
        clearPersistedDraft(storageKey);
        dispatch(resetDraft());
        if (isAssisted) {
          clearPersistedDraft(storageKey);
          onAssistedSaved?.({
            id: Number(created?.id) || undefined,
            slug: (created?.slug as string) ?? null,
            title: (created?.title as string) ?? payload.meta?.title ?? null,
          });
          return;
        }
        if (adminMode) {
          toast.success(
            `Property successfully listed on behalf of owner ${payload.context?.ownerContact ? `(${getCountry(payload.location?.countryCode).phoneCode} ${payload.context.ownerContact})` : ""}!`
          );
        } else {
          clearPersistedDraft(storageKey);
          funnel.published(Number(created?.id) || undefined);
          if (!Number.isFinite(Number(created?.id))) {
            toast.success("Listing submitted.");
            router.push("/dashboard/properties");
            return;
          }
          setPublished({
            id: Number(created?.id),
            slug: (created?.slug as string) ?? null,
            status: (created?.status as string) ?? null,
            title: (created?.title as string) ?? payload.meta?.title ?? null,
          });
          window.scrollTo({ top: 0, behavior: "smooth" });
          return;
        }
        clearPersistedDraft(storageKey);
      }
      router.push(adminMode ? (onSuccessRedirect || "/admin/properties") : "/dashboard/properties");
    } catch (err) {
      const msg = saveErrorMessage(err, "Could not save the listing. Please try again.");
      funnel.publishError(msg);
      if (isCreditGateError((err as { data?: unknown })?.data)) return; // verify popup / buy-credits message already shown
      if (!isPhotoUploadMessage(msg)) toast.error(msg);
    }
  };

  const continueOfferedDraft = () => {
    if (!draftOffer?.form) return;
    const d = cityContext
      ? { ...draftOffer, form: { ...draftOffer.form, location: placeLocation(draftOffer.form.location, cityContext, localityPrefill) } }
      : draftOffer;
    prevClassificationRef.current = {
      listingType: d.form.context?.listingType,
      resCom: d.form.context?.resCom,
      subType: d.form.context?.propertySubTypeSlug,
    };
    pendingHydrationRef.current = prevClassificationRef.current;
    form.reset(d.form);
    dispatch(hydrateDraft(d.form));
    const s = d.step && d.step > 0 ? d.step : 0;
    setStepIndex(s);
    setMaxVisited(adminMode ? listingSteps.length - 1 : s);
    setDraftOffer(null);
  };

  const applyResume = () => {
    if (resume?.form) {
      const resumed = cityContext
        ? { ...resume.form, location: placeLocation(resume.form.location, cityContext, localityPrefill) }
        : resume.form;
      dispatch(hydrateDraft(resumed));
      prevClassificationRef.current = {
        listingType: resume.form.context?.listingType,
        resCom: resume.form.context?.resCom,
        subType: resume.form.context?.propertySubTypeSlug,
      };
      form.reset(resumed);
      const s = resume.step && resume.step > 0 ? resume.step : 0;
      funnel.draftResumed();
      setStepIndex(s);
      setMaxVisited(adminMode ? listingSteps.length - 1 : s);
    }
    setResume(null);
  };

  const startFresh = () => {
    const fresh: PropertyListingFormValues = {
      ...initialPropertyListingFormValues,
      context: {
        ...initialPropertyListingFormValues.context,
        postedAs: "OWNER",
        isAssistedListing: adminMode,
        source: "GOOGLE_SOURCED",
        sendOwnerNotification: true,
        ...preset,
      },
      publishOptions: {
        status: adminMode ? "ACTIVE" : "DRAFT",
        qcRequired: !adminMode,
      },
      // City / locality landing pages keep their place after "start fresh".
      location: cityContext
        ? placeLocation(initialPropertyListingFormValues.location, cityContext, localityPrefill)
        : { ...initialPropertyListingFormValues.location, countryCode: getSelectedCountry() },
    };
    form.reset(fresh);
    setLocationKey((k) => k + 1);
    dispatch(hydrateDraft(fresh));
    clearPersistedDraft(storageKey);
    prevClassificationRef.current = {
      listingType: preset?.listingType ?? initialPropertyListingFormValues.context?.listingType,
      resCom: preset?.resCom ?? initialPropertyListingFormValues.context?.resCom,
      subType: preset?.propertySubTypeSlug ?? initialPropertyListingFormValues.context?.propertySubTypeSlug,
    };
    setStepIndex(0);
    setMaxVisited(adminMode ? listingSteps.length - 1 : 0);
    setResume(null);
  };

  if (published && Number.isFinite(published.id)) {
    return (
      <PublishSuccess
        listing={published}
        completeness={score.pct}
        onPostAnother={() => {
          startFresh();
          setPublished(null);
        }}
      />
    );
  }

  const saveDraftNow = () => {
    const currentVals = form.getValues();
    dispatch(saveDraft(currentVals));
    if (!propertyId) persistDraft({ form: currentVals, step: stepIndex }, storageKey);
    toast.success("Draft saved.");
  };
  const primaryLabel = isLast ? (busy ? "Saving…" : propertyId ? "Update listing" : "Post listing") : "Save & continue";
  const primaryAction = isLast ? handlePublish : handleNext;
  const primaryDisabled = isLast ? busy || isViewerInSelectedOrg : isViewerInSelectedOrg;
  const remaining = step.kind !== "custom" && !isLast ? missingRequiredFields.length : 0;
  const primaryClass =
    "bg-rose-600 font-bold text-white shadow-xs hover:bg-rose-700 dark:bg-rose-600 dark:text-white dark:hover:bg-rose-700";

  /** Buttons in the sticky bar. */
  const renderActions = () => (
    <>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={stepIndex === 0}
        onClick={() => goToStep(Math.max(0, stepIndex - 1))}
        className="hidden px-4 lg:inline-flex"
      >
        Back
      </Button>
      <div className="flex items-center gap-1.5 sm:gap-2">
        {remaining > 0 && (
          <span className="mr-1 hidden items-center gap-1.5 rounded-full border border-amber-200/90 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700 sm:inline-flex dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-500" />
            {remaining} mandatory remaining
          </span>
        )}
        <Button type="button" variant="outline" size="sm" className="px-2.5 text-xs sm:px-4 sm:text-sm" onClick={saveDraftNow}>
          Save draft
        </Button>
        <Button type="button" size="sm" className={cn(primaryClass, "px-3.5 text-xs sm:px-6 sm:text-sm")} onClick={primaryAction} disabled={primaryDisabled}>
          {primaryLabel}
        </Button>
      </div>
    </>
  );

  /** Said before they get there, so the photo isn't a surprise at the end. */
  const needsPhotoLater = !isLast && listingSteps.slice(stepIndex + 1).some(stepHasPhotos) && !hasPhoto(values ?? form.getValues());

  /** End of the step, right under the last field: where users land when they scroll down. */
  const endOfStep = (
    <div
      ref={setEndEl}
      className="mt-6 rounded-2xl border-2 border-rose-200 bg-gradient-to-br from-rose-50 via-white to-amber-50 p-4 sm:p-5 dark:border-rose-900/60 dark:from-rose-950/30 dark:via-slate-900 dark:to-slate-900"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-rose-600 dark:text-rose-400">
            Step {stepIndex + 1} of {listingSteps.length}
          </p>
          <p className="mt-0.5 text-base font-bold text-slate-900 dark:text-white">
            {isLast ? "All set? Post your listing" : "End of this step"}
          </p>
          <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
            {remaining > 0
              ? `${remaining} required ${remaining === 1 ? "field" : "fields"} left above.`
              : isLast
                ? "Review the details, then post."
                : needsPhotoLater
                  ? "Next: add at least 1 photo, then post. Keep a photo ready."
                  : "Continue to the next step."}
          </p>
        </div>
        <div className="flex w-full gap-2 sm:w-auto">
          {stepIndex > 0 && (
            <Button type="button" variant="ghost" onClick={() => goToStep(stepIndex - 1)} className="hidden sm:inline-flex">
              Back
            </Button>
          )}
          <Button type="button" variant="outline" onClick={saveDraftNow} className="flex-1 sm:flex-none">
            Save draft
          </Button>
          <Button type="button" onClick={primaryAction} disabled={primaryDisabled} className={cn(primaryClass, "flex-[2] sm:flex-none sm:px-8")}>
            {primaryLabel}
          </Button>
        </div>
      </div>
    </div>
  );

  return (
    <FormProvider {...form}>
    <ShowMissingContext.Provider value={missingCtx}>
      <MobileStepBar
        steps={displaySteps}
        current={stepIndex}
        maxVisited={maxVisited}
        score={score.pct}
        minutesLeft={minutesLeft}
        onNavigate={goToStep}
      />

      <div className="grid gap-6 pb-24 pt-4 lg:grid-cols-[264px_minmax(0,1fr)] lg:pb-6 lg:pt-0">
        <aside className="hidden space-y-4 lg:block lg:sticky lg:top-6 lg:self-start">
          <div className={cn(panel, "p-3")}>
            <Stepper
              steps={displaySteps}
              current={stepIndex}
              maxVisited={maxVisited}
              onNavigate={goToStep}
            />
          </div>
          <PropertyScore pct={score.pct} />
        </aside>

        <div className="min-w-0 space-y-5">
          {duplicateFrom && (
            <div className="rounded-2xl border border-sky-200 bg-sky-50/80 p-3.5 text-sm text-sky-900 dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-200">
              <p className="font-semibold">Copied from &ldquo;{duplicateFrom.title}&rdquo;</p>
              <p className="mt-0.5 text-xs">
                Location, amenities, details and photos are filled in. Add what&apos;s different for this unit:{" "}
                <b>flat / house no., floor, price</b> and <b>available from</b>. Replace photos if this unit looks different.
              </p>
            </div>
          )}

          {draftOffer && !resume && (
            <div className="flex flex-col gap-2 rounded-2xl border border-amber-200 bg-amber-50/80 p-3.5 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
              <span>
                You have an unfinished draft{draftOffer.form.meta?.title ? <>: <b>{draftOffer.form.meta.title}</b></> : ""}. Continue it, or carry on with this new listing.
              </span>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={continueOfferedDraft}>
                  Continue draft
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setDraftOffer(null)}>
                  Dismiss
                </Button>
              </div>
            </div>
          )}

          {resume && (
            <div className="flex flex-col gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/80 p-3.5 text-sm text-emerald-900 sm:flex-row sm:items-center sm:justify-between dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
              <span>Restored your saved draft from your previous session.</span>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={startFresh}>
                  Start fresh
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setResume(null)}>
                  Dismiss
                </Button>
              </div>
            </div>
          )}

          <div className={cn(panel, "space-y-4 p-4 sm:space-y-5 sm:p-6")}>
            {/* Heading is shown in the compact bar on mobile; full here on lg+ */}
            <div className="hidden lg:block">
              <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-rose-500">
                <span>Step {stepIndex + 1} of {listingSteps.length}</span>
                <span className="text-slate-300 dark:text-slate-700">·</span>
                <span className="text-slate-500 dark:text-slate-400 normal-case tracking-normal">{step.label}</span>
                <span className="text-slate-300 dark:text-slate-700">·</span>
                <span className="text-slate-500 dark:text-slate-400 normal-case tracking-normal">About {minutesLeft} min left</span>
                <span className="ml-auto rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold normal-case tracking-normal text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">0% commission</span>
              </div>
              <h2 className="mt-3 text-2xl font-bold text-slate-900 dark:text-white">{step.title ?? step.label}</h2>
              {step.description && <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{step.description}</p>}
            </div>

            <form data-listing-form onSubmit={(e) => e.preventDefault()} className="space-y-4">
              {adminMode && !isAssisted && stepIndex === 0 && <AdminOwnerSourcingCard />}

              {adminMode && stepIndex > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-200/90 bg-indigo-50/70 px-3.5 py-2 text-xs text-indigo-900 dark:border-indigo-800/80 dark:bg-indigo-950/40 dark:text-indigo-200">
                  <div className="flex items-center gap-2">
                    <span className="flex h-2 w-2 rounded-full bg-indigo-600 animate-pulse" />
                    <span>
                      Listing for: <strong>{values?.context?.ownerName || "Owner"}</strong>{" "}
                      {values?.context?.ownerContact ? `(${getCountry(values?.location?.countryCode).phoneCode} ${values.context.ownerContact})` : "(No phone)"}
                      {values?.context?.ownerPassword ? " · Password configured" : ""} ·
                      Channel: <strong>{values?.context?.source || "GOOGLE_SOURCED"}</strong>
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => goToStep(0)}
                    className="font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 underline underline-offset-2"
                  >
                    Edit Owner Info
                  </button>
                </div>
              )}

              {stepIndex === 0 && !adminMode && (
                <WorkspacePicker
                  selectedOrgId={values?.context?.organizationId}
                  onSelectPersonal={() => {
                    form.setValue("context.organizationId", undefined, { shouldDirty: true });
                    if (!form.getValues("context.postedAs")) {
                      form.setValue("context.postedAs", "OWNER", { shouldDirty: true });
                    }
                  }}
                  onSelectOrg={(org) => {
                    form.setValue("context.organizationId", String(org.id), { shouldDirty: true });
                  }}
                />
              )}

              {step.kind !== "custom" && !isLast && (
                <MandatoryFieldsTracker
                  totalRequired={requiredFieldsMeta.length}
                  missingFields={missingRequiredFields}
                  onJumpToField={scrollToField}
                />
              )}

              {step.kind !== "custom" &&
                (step.sections ?? []).filter((x) => !x.afterLocation).map((section, i, all) => {
                  const firstMore = section.group === "more" && !all.slice(0, i).some((x) => x.group === "more");
                  return (
                    <React.Fragment key={section.id}>
                      {firstMore && (
                        <div className="flex items-center gap-3 pt-2">
                          <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                          <span className="text-center text-xs font-semibold text-slate-500 dark:text-slate-400">
                            More details · optional
                            <span className="block font-normal text-slate-400 dark:text-slate-500">Add now or later. Complete listings get more enquiries.</span>
                          </span>
                          <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                        </div>
                      )}
                      <SectionRenderer section={section} values={values ?? {}} index={i + 1} />
                    </React.Fragment>
                  );
                })}

              {step.component === "location" && (
                <div id="field-container-location.cityName" className="scroll-mt-24 space-y-4">
                  {step.kind !== "custom" && (
                    <h3 className="flex items-center gap-2 pt-1 text-[15px] font-semibold text-slate-900 dark:text-white">
                      <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
                      Where is the property?
                    </h3>
                  )}
                  {adminMode && <AdminDeduplicationAlert />}
                  <LocationStep key={locationKey} />
                </div>
              )}

              {/* Required questions pulled into Basics from the later steps (price, BHK, photos…), after the location. */}
              {(step.sections ?? [])
                .filter((x) => x.afterLocation)
                .map((section, i, list) => (
                  <SectionRenderer key={section.id} section={section} values={values ?? {}} index={(step.sections ?? []).length - list.length + i + 1} />
                ))}

              {stepIndex === 0 && askContact && (
                <ListingContactCard value={contact} onChange={setContact} country={contactCountry()} errors={contactErrors} />
              )}

              {endOfStep}
            </form>
          </div>
        </div>
      </div>

      {isLast && !propertyId && !adminMode && (
        <CreditCostNote action="PROPERTY_POST" label="Posting this listing" what="post this listing" className="mt-4" />
      )}
      {/* Sticky action bar: hidden while the in-page end-of-step block is on screen, so there is one clear Continue. */}
      <div
        aria-hidden={endInView}
        className={cn(
          "fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/90 backdrop-blur transition-transform duration-200 dark:border-slate-800 dark:bg-slate-950/90 lg:sticky lg:bottom-4 lg:mt-4 lg:rounded-2xl lg:border",
          endInView && "pointer-events-none translate-y-full lg:hidden",
        )}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-end lg:justify-between gap-2 px-3 py-2.5 sm:gap-3 sm:px-6 sm:py-3">
          {renderActions()}
        </div>
      </div>
    </ShowMissingContext.Provider>
    </FormProvider>
  );
}

export default PropertyListingFlow;
