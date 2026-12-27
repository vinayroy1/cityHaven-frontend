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
import { ChevronDown } from "lucide-react";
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
import { listingSteps } from "@/features/propertyListing/formConfig/steps";
import { withCoworkingText } from "@/features/propertyListing/formConfig/coworkingScope";
import { predicates } from "@/features/propertyListing/formConfig/conditions";
import { computeListingScore } from "@/features/propertyListing/formConfig/scoring";
import { listingLayout } from "@/features/propertyListing/formConfig/layout";
import {
  requiredPathsForStep,
  unmetAnySections,
  getRequiredFieldsForStep,
  estimateMinutesLeft,
  isFieldFilled,
} from "@/features/propertyListing/formConfig/validation";
import { suggestTitle, suggestDescription } from "@/features/propertyListing/formConfig/derive";
import { APP_CONFIG } from "@/constants/app-config";
import type { PropertyListingFormValues, PropertyLocationBlock } from "@/types/propertyListing.types";
import type { FieldPath } from "react-hook-form";
import dynamic from "next/dynamic";
import { PROPERTY_SUBTYPES } from "@/constants/backend-schema";
import { ListingProgressBar } from "./ListingProgress";
import { GuidedQuestions, type QuestionOutcomes } from "./GuidedQuestions";
import { TitleDescCard } from "./TitleDescCard";
import { MoreDetails } from "./MoreDetails";
import { SectionRenderer } from "./SectionRenderer";
import { ShowMissingContext } from "./showMissing";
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
 * A separate copy of the answers for the store or a save. The store locks whatever it is given: handing it the form's
 * own values left the form read-only after "Save draft" or a failed post, and the next edit crashed the page.
 * (Same JSON the saved draft uses; structuredClone is missing on older iPhones.)
 */
const copyOf = (v: PropertyListingFormValues) => JSON.parse(JSON.stringify(v)) as PropertyListingFormValues;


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
const PHOTO_ERROR = "Please add at least 1 photo of the property.";
const CONTACT_ERROR = "Please add your name, mobile number and email.";
/** How far down the page people get, for the funnel (one page, so these stand in for steps). */
const FUNNEL_PARTS = ["Type", "Location", "Size & price", "Photos", "Ready to post"];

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
  /** Ask logged-out posters for name, mobile and email above the Post button. Off on /post-property-free (people left on seeing it). */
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
  const { data: existing, isError: existingFailed } = useGetPropertyQuery(propertyId as string, { skip: !propertyId });
  // The listing as it was opened for editing, so an update can tell which answers were removed.
  const originalRef = useRef<PropertyListingFormValues | undefined>(undefined);
  const { data: duplicateSource } = useGetPropertyQuery(duplicateOf as string, { skip: !duplicateOf });
  const [duplicateFrom, setDuplicateFrom] = useState<{ id: string; title: string; flatNumber?: string; houseNumber?: string; price?: number } | null>(null);
  const [hasToken, setHasToken] = useState(false);
  useEffect(() => {
    if (typeof window !== "undefined") {
      setHasToken(Boolean(localStorage.getItem(APP_CONFIG.AUTH.TOKEN_KEY)));
    }
  }, []);
  const { data: myOrganizations = [] } = useMyOrganizationsQuery(undefined, { skip: !hasToken });

  // Set when Post finds gaps: missing fields stay outlined in red until filled.
  const [showMissing, setShowMissing] = useState(false);
  const [published, setPublished] = useState<PublishedListing | null>(null);
  // Photos, location and area boxes read the form once, when they appear. Whenever a listing, copy or draft is
  // loaded into the form they are redrawn, so they show it (and never save their empty start over it).
  const [formKey, setFormKey] = useState(0);
  const [resume, setResume] = useState<{ form: PropertyListingFormValues } | null>(null);
  // Category page + a saved draft of another category: the page's category is shown; the draft is only offered.
  const [draftOffer, setDraftOffer] = useState<{ form: PropertyListingFormValues } | null>(null);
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
      originalRef.current = mapped;
      prevClassificationRef.current = {
        listingType: mapped.context?.listingType,
        resCom: mapped.context?.resCom,
        subType: mapped.context?.propertySubTypeSlug,
      };
      pendingHydrationRef.current = prevClassificationRef.current;
      form.reset(mapped);
      setFormKey((k) => k + 1);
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
    setFormKey((k) => k + 1);
    dispatch(hydrateDraft(copy));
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
    takeFormCrash(); // clears the mark; the draft below brings everything back
    const draftMatchesPreset =
      !preset ||
      (Object.keys(preset) as (keyof ListingPreset)[]).every(
        (k) => (persisted?.form?.context?.[k] ?? "") === (preset[k] ?? ""),
      );
    if (persisted?.form && !draftMatchesPreset) {
      // Opened /list-pg-hostel with a "flat for rent" draft saved: start with this page's category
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
      setFormKey((k) => k + 1);
      dispatch(hydrateDraft(restoredForm));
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
      setFormKey((k) => k + 1);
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
      persistDraft({ form: v as PropertyListingFormValues }, storageKey);
    });
    return () => sub.unsubscribe();
  }, [form, storageKey, propertyId]);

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
  const page = displaySteps[0];
  // One-by-one questions are for people posting something new; staff, edits and copies see every box.
  const guided = !propertyId && !duplicateOf && !adminMode;
  const layout = useMemo(() => listingLayout(page, values ?? {}, { guided }), [page, values, guided]);
  // The sticky bar hides while the end-of-step block is on screen (one clear Post button at a time).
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
  // Logged-out posters give their name, mobile + email: pre-fills the signup popup at publish (only a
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

  /** Everything required that is still empty, in page order. The title writes itself once there's a city. */
  const gapsIn = (v: PropertyListingFormValues): { id: string; label: string; message?: string }[] => {
    const typeIds = new Set(layout.first.flatMap((sec) => sec.fields.map((f) => f.id)));
    const place = (id: string) => (typeIds.has(id) ? 0 : id.startsWith("location.") ? 1 : 2);
    const empty = getRequiredFieldsForStep(page, v)
      .filter((f) => !isFieldFilled(v, f.id))
      .sort((a, b) => place(a.id) - place(b.id));
    const titlePending = !v.location?.cityName;
    return [
      ...empty.filter((f) => !(f.id === "meta.title" && titlePending)),
      ...unmetAnySections(page, v)
        .filter((m) => !empty.some((f) => f.id === m.id))
        .map((m) => ({ id: m.id, label: m.id.startsWith("details.") && /area/i.test(m.label) ? "Area" : m.label, message: m.label })),
      ...(hasPhoto(v) ? [] : [{ id: PHOTO_FIELD, label: "1 photo", message: PHOTO_ERROR }]),
    ];
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- depends only on the page and its values
  const gaps = useMemo(() => gapsIn(values ?? form.getValues()), [page, values]);
  const contactMissing = askContact && !("ok" in checkListingContact(contact, contactCountry()));
  const left = gaps.length + (contactMissing ? 1 : 0);
  const totalRequired = useMemo(() => getRequiredFieldsForStep(page, values ?? {}).length + 1, [page, values]);
  const minutesLeft = useMemo(() => estimateMinutesLeft(listingSteps, 0, values ?? {}), [values]);
  const ready = left === 0;
  // The quick questions appear once, when the listing is complete, and stay even if a required box is edited after.
  const [unlocked, setUnlocked] = useState(false);
  if (ready && guided && !unlocked) setUnlocked(true);
  const [outcomes, setOutcomes] = useState<QuestionOutcomes>({});
  const answeredCount = layout.questions.filter((q) => outcomes[q.id] === "answered").length;
  const strength = answeredCount === 0 ? "Good" : answeredCount < layout.questions.length ? "Very good" : "Excellent";
  // Rooms, area, price…: anything missing that isn't type, location, photo or title.
  const partDone = (() => {
    const inFirst = new Set(layout.first.flatMap((sec) => sec.fields.map((f) => f.id)));
    const has = (test: (id: string) => boolean) => gaps.some((g) => test(g.id));
    const type = !has((id) => inFirst.has(id));
    return [
      type,
      !has((id) => id.startsWith("location.")),
      type && !has((id) => !inFirst.has(id) && !id.startsWith("location.") && id !== PHOTO_FIELD && id !== "meta.title"),
      !has((id) => id === PHOTO_FIELD),
    ];
  })();
  // Everything else opens by itself after the last quick question (once: closing it again is respected).
  const [detailsOpen, setDetailsOpen] = useState(!guided);
  const [detailsShown, setDetailsShown] = useState(false);
  const questionsDone = layout.questions.every((q) => outcomes[q.id]);
  if (unlocked && questionsDone && !detailsShown) {
    setDetailsShown(true);
    setDetailsOpen(true);
  }

  // Funnel tracking for new listings by the public (not edits, admin or staff-assisted listings).
  const reached = partDone.includes(false) ? partDone.indexOf(false) : partDone.length;
  const [furthest, setFurthest] = useState(0);
  if (reached > furthest) setFurthest(reached);
  const funnel = useListingFunnel("property", { steps: FUNNEL_PARTS, stepIndex: furthest, disabled: adminMode || isAssisted || Boolean(propertyId) });

  // Keyed on the missing ids as text, so typing in a field doesn't give the context a new value (and
  // redraw every field that reads it) unless the set of missing fields actually changed.
  // (The photo box says so itself.)
  const missingKey = showMissing ? gaps.filter((f) => f.id !== PHOTO_FIELD).map((f) => f.id).join("|") : "";
  const missingCtx = useMemo(
    () => ({ show: showMissing, ids: new Set(missingKey ? missingKey.split("|") : []) as ReadonlySet<string> }),
    [showMissing, missingKey],
  );

  const scrollToId = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  /** The box for a required field; the whole location block stands in for its parts. */
  const fieldBox = (id: string) => document.getElementById(`field-container-${id}`) ?? (id.startsWith("location.") ? document.getElementById("field-container-location.cityName") : null);
  const scrollToField = (fieldId: string) => {
    const el = fieldBox(fieldId);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: el.offsetHeight > window.innerHeight * 0.6 ? "start" : "center" });
    el.classList.add("ring-2", "ring-rose-500", "ring-offset-2", "bg-rose-50/50");
    setTimeout(() => {
      el.classList.remove("ring-2", "ring-rose-500", "ring-offset-2", "bg-rose-50/50");
    }, 2500);
  };

  /**
   * Photos upload and publishing need an account. Logged out: save the draft and open the signup popup
   * here; once signed in, `onSignedIn` carries on. Returns true when the caller should stop for now.
   */
  const redirectToLoginIfNeeded = (onSignedIn?: () => void) => {
    if (adminMode || typeof window === "undefined" || localStorage.getItem(APP_CONFIG.AUTH.TOKEN_KEY)) return false;
    persistDraft({ form: form.getValues() }, storageKey);
    // Login page (back to this page, where the saved draft restores) only if the popup can't open.
    const fallback = `/login?redirect=${encodeURIComponent(window.location.pathname || "/post-property-free")}`;
    void requestListingSignup("your property", fallback, { name: contact.name.trim(), mobile: contact.mobile, email: contact.email, country: contactCountry() }).then((ok) => {
      if (ok) onSignedIn?.();
    });
    return true;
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
        toast.error(`Please enter a valid ${ownerCountry.phoneDigits}-digit ${ownerCountry.name} mobile number for the owner at the top.`);
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
    }

    // Everything missing is marked in one go (fields, photo and contact), and the page goes to the first one.
    const paths = requiredPathsForStep(page, form.getValues()) as FieldPath<PropertyListingFormValues>[];
    const valid = await form.trigger(paths);
    const missing = gapsIn(form.getValues());
    const contactCheck = askContactAllowed && !isLoggedIn() ? checkListingContact(contact, contactCountry()) : null;
    const contactOk = !contactCheck || "ok" in contactCheck;
    if (contactCheck && !("ok" in contactCheck)) setContactErrors(contactCheck);
    if (missing.length || !contactOk || !valid) {
      setShowMissing(true);
      const top = (id: string) => fieldBox(id)?.getBoundingClientRect().top ?? Infinity;
      const inOrder = [...missing].sort((a, b) => top(a.id) - top(b.id));
      if (inOrder.length) scrollToField(inOrder[0].id);
      else if (!contactOk) document.getElementById("listing-contact")?.scrollIntoView({ behavior: "smooth", block: "center" });
      const count = missing.length + (contactOk ? 0 : 1);
      if (count === 0) toast.error("Please check the highlighted details.");
      else if (count === 1) toast.error(contactOk ? (inOrder[0].message ?? `Please fill in: ${inOrder[0].label}`) : CONTACT_ERROR);
      else {
        const labels = [...inOrder.map((g) => g.label), ...(contactOk ? [] : ["Your contact details"])];
        toast.error(`${count} details are missing: ${labels.slice(0, 3).join(", ")}${count > 3 ? ` (+${count - 3} more)` : ""}`);
      }
      return;
    }
    if (contactCheck && "ok" in contactCheck) {
      const key = `${contactCheck.ok}|${contact.email.trim().toLowerCase()}`;
      if (sentContactRef.current !== key) {
        sentContactRef.current = key;
        funnel.contact(contactCheck.ok, contact.email.trim(), contact.name.trim());
      }
    }
    // Only once the listing is complete: nobody creates an account just to be told a photo is missing.
    if (redirectToLoginIfNeeded(() => void handlePublish())) return;
    const payload = copyOf(form.getValues());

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
        scrollToId("part-location");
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
        // The link may hold the listing's slug; saving needs its number.
        const listingId = (existing as { id?: number } | undefined)?.id ?? propertyId;
        await updateProperty({ id: listingId, formValues: payload, original: originalRef.current }).unwrap();
        // Bust the ISR-cached public detail page (reachable by id or slug).
        const slug = (existing as { slug?: string } | undefined)?.slug;
        await fetch("/api/properties/revalidate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ keys: [String(listingId), slug].filter(Boolean) }),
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
          funnel.published(Number(created?.id) || undefined, {
            answered: Object.keys(outcomes).filter((q) => outcomes[q] === "answered"),
            skipped: Object.keys(outcomes).filter((q) => outcomes[q] === "skipped"),
          });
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
    setFormKey((k) => k + 1);
    dispatch(hydrateDraft(d.form));
    setDraftOffer(null);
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
    doneRef.current = false; // "Post another": save this new draft as they type again
    form.reset(fresh);
    setLocationKey((k) => k + 1);
    dispatch(hydrateDraft(fresh));
    clearPersistedDraft(storageKey);
    prevClassificationRef.current = {
      listingType: preset?.listingType ?? initialPropertyListingFormValues.context?.listingType,
      resCom: preset?.resCom ?? initialPropertyListingFormValues.context?.resCom,
      subType: preset?.propertySubTypeSlug ?? initialPropertyListingFormValues.context?.propertySubTypeSlug,
    };
    setShowMissing(false);
    setUnlocked(false);
    setOutcomes({});
    setDetailsShown(false);
    setDetailsOpen(!guided);
    setFormKey((k) => k + 1);
    window.scrollTo({ top: 0, behavior: "smooth" });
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

  if (propertyId && existingFailed && !existing) {
    return (
      <div className={cn(panel, "p-6 text-center sm:p-10")}>
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">We couldn&apos;t open this listing</h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">It may have been removed, or the connection dropped.</p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <Button type="button" variant="outline" onClick={() => window.location.reload()}>Try again</Button>
          <Button type="button" onClick={() => router.push(adminMode ? "/admin/properties" : "/dashboard/properties")}>Go to my listings</Button>
        </div>
      </div>
    );
  }

  const saveDraftNow = () => {
    const currentVals = copyOf(form.getValues());
    dispatch(saveDraft(currentVals));
    if (!propertyId) persistDraft({ form: currentVals }, storageKey);
    toast.success("Draft saved.");
  };
  const primaryLabel = busy ? "Saving…" : propertyId ? "Update listing" : "Post listing";
  const primaryDisabled = busy || isViewerInSelectedOrg;
  const primaryClass =
    "bg-rose-600 font-bold text-white shadow-xs hover:bg-rose-700 dark:bg-rose-600 dark:text-white dark:hover:bg-rose-700";
  const jumpTo = (g: { id: string }) => {
    setShowMissing(true);
    scrollToField(g.id);
  };
  /** End of the page: what's left, or that it can be posted. */
  const finishCard = (
    <div
      ref={setEndEl}
      id="listing-finish"
      className={cn(
        "rounded-2xl border-2 p-4 sm:p-5",
        ready
          ? "border-emerald-300 bg-emerald-50/70 dark:border-emerald-900/60 dark:bg-emerald-950/20"
          : "border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900",
      )}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="text-base font-bold text-slate-900 dark:text-white">
            {ready ? (propertyId ? "Ready to update" : "Your listing is ready") : `${left} ${left === 1 ? "detail" : "details"} left`}
          </p>
          {ready ? (
            <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
              {guided && layout.questions.length > 0 ? (
                <>
                  Listing strength: <b className="text-emerald-700 dark:text-emerald-400">{strength}</b>.{" "}
                  {questionsDone ? "Post it now." : "Post it now, or answer the quick questions above first."}
                </>
              ) : (
                "Check the details, then post."
              )}
            </p>
          ) : (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {gaps.slice(0, 6).map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => jumpTo(g)}
                  className="inline-flex min-h-9 items-center rounded-full border border-slate-300 bg-white px-3 text-sm font-medium text-slate-800 transition hover:border-rose-500 hover:text-rose-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  {g.label}
                </button>
              ))}
              {gaps.length > 6 && <span className="self-center text-sm text-slate-500">+{gaps.length - 6} more</span>}
              {contactMissing && gaps.length <= 6 && (
                <button
                  type="button"
                  onClick={() => document.getElementById("listing-contact")?.scrollIntoView({ behavior: "smooth", block: "center" })}
                  className="inline-flex min-h-9 items-center rounded-full border border-slate-300 bg-white px-3 text-sm font-medium text-slate-800 transition hover:border-rose-500 hover:text-rose-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  Your contact details
                </button>
              )}
            </div>
          )}
        </div>
        <div className="flex w-full shrink-0 gap-2 sm:w-auto">
          <Button type="button" variant="outline" onClick={saveDraftNow} className="h-11 flex-1 sm:flex-none">
            Save draft
          </Button>
          <Button type="button" onClick={handlePublish} disabled={primaryDisabled} className={cn(primaryClass, "h-11 flex-[2] sm:flex-none sm:px-8")}>
            {primaryLabel}
          </Button>
        </div>
      </div>
    </div>
  );

  return (
    <FormProvider {...form}>
    <ShowMissingContext.Provider value={missingCtx}>
      <ListingProgressBar title={propertyId ? "Edit your listing" : "List your property"} total={totalRequired + (askContact ? 1 : 0)} left={left} minutes={minutesLeft} />

      <div className="pb-24 pt-4 lg:pb-6 lg:pt-0">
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
            {/* On phones the heading is in the bar at the top. */}
            <div className="hidden items-start justify-between gap-3 lg:flex">
              <div>
                <h2 className="text-2xl font-bold text-slate-900 dark:text-white">{propertyId ? "Edit your listing" : page.title}</h2>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  {ready ? "Everything required is filled in." : `${left} ${left === 1 ? "detail" : "details"} left · About ${minutesLeft} min`}
                </p>
              </div>
              <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">0% commission</span>
            </div>

            <form key={formKey} data-listing-form onSubmit={(e) => e.preventDefault()} className="space-y-4">
              {adminMode && !isAssisted && <AdminOwnerSourcingCard />}

              {!adminMode && (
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

              <div id="part-type" className="scroll-mt-24 space-y-4">
                {layout.first.map((section) => (
                  <SectionRenderer key={section.id} section={section} values={values ?? {}} />
                ))}
              </div>

              <div id="part-location" className="scroll-mt-24">
                <div id="field-container-location.cityName" className="scroll-mt-24 space-y-3 rounded-2xl">
                  <h3 className="pt-1 text-base font-semibold text-slate-900 dark:text-white">Where is the property?</h3>
                  {adminMode && <AdminDeduplicationAlert />}
                  <LocationStep key={locationKey} />
                </div>
              </div>

              <div id="part-price" className="scroll-mt-24 space-y-4">
                {layout.main.map((section) => (
                  <SectionRenderer key={section.id} section={section} values={values ?? {}} />
                ))}
                {layout.about && <SectionRenderer key={layout.about.id} section={layout.about} values={values ?? {}} />}
                {layout.key && <SectionRenderer key={layout.key.id} section={layout.key} values={values ?? {}} />}
              </div>

              <div id="part-photos" className="scroll-mt-24 space-y-4">
                {layout.photos && <SectionRenderer section={layout.photos} values={values ?? {}} />}
                {layout.titleDesc && (
                  <TitleDescCard
                    section={layout.titleDesc}
                    values={values ?? {}}
                    title={values?.meta?.title ?? ""}
                    description={values?.meta?.description ?? ""}
                    missing={showMissing && gaps.some((g) => g.id === "meta.title")}
                    startOpen={!guided}
                  />
                )}
              </div>

              {askContact && <ListingContactCard value={contact} onChange={setContact} country={contactCountry()} errors={contactErrors} />}

              {guided && unlocked && layout.questions.length > 0 && (
                // A different kind of property has different questions: start them over.
                <GuidedQuestions key={`${listingType}:${subType}`} questions={layout.questions} values={values ?? {}} onChange={setOutcomes} />
              )}

              {guided && layout.rest.length > 0 && (
                <MoreDetails sections={layout.rest} values={values ?? {}} open={detailsOpen} onOpenChange={setDetailsOpen} />
              )}
              {!guided && layout.rest.length > 0 && (
                <div className="space-y-4">
                  <button
                    type="button"
                    aria-expanded={detailsOpen}
                    onClick={() => setDetailsOpen((o) => !o)}
                    className="flex min-h-12 w-full items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-left transition hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <span>
                      <span className="block text-base font-semibold text-slate-900 dark:text-white">All other details</span>
                      <span className="block text-sm text-slate-500 dark:text-slate-400">All optional.</span>
                    </span>
                    <ChevronDown className={cn("h-4 w-4 shrink-0 text-slate-500 transition", detailsOpen && "rotate-180")} aria-hidden />
                  </button>
                  {detailsOpen && layout.rest.map((section) => <SectionRenderer key={section.id} section={section} values={values ?? {}} />)}
                </div>
              )}

              {/* Last, so the optional questions are seen on the way; the bar at the bottom has Post all along. */}
              {finishCard}
            </form>
          </div>
        </div>
      </div>

      {!propertyId && !adminMode && (
        <CreditCostNote action="PROPERTY_POST" label="Posting this listing" what="post this listing" className="mt-4" />
      )}
      {/* Sticky action bar: hidden while the in-page end-of-step block is on screen, so there is one clear button. */}
      <div
        aria-hidden={endInView}
        className={cn(
          "fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/90 backdrop-blur transition-transform duration-200 dark:border-slate-800 dark:bg-slate-950/90 lg:sticky lg:bottom-4 lg:mt-4 lg:rounded-2xl lg:border",
          endInView && "pointer-events-none translate-y-full lg:hidden",
        )}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-end lg:justify-between gap-2 px-3 py-2.5 sm:gap-3 sm:px-6 sm:py-3">
          <span className={cn("mr-auto text-sm font-medium", ready ? "text-emerald-700 dark:text-emerald-400" : "text-slate-600 dark:text-slate-400")}>
            {ready ? "Ready to post" : `${left} left`}
          </span>
          <Button type="button" variant="outline" size="sm" className="h-10 px-3 sm:px-4" onClick={saveDraftNow}>
            Save draft
          </Button>
          <Button type="button" size="sm" className={cn(primaryClass, "h-10 px-5 sm:px-6")} onClick={handlePublish} disabled={primaryDisabled}>
            {primaryLabel}
          </Button>
        </div>
      </div>
    </ShowMissingContext.Provider>
    </FormProvider>
  );
}

export default PropertyListingFlow;
