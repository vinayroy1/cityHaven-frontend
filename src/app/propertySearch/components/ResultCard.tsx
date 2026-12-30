import { useEnquiryActionsEnabled } from "@/lib/featureFlags";
import { isDefaultCountry } from "@/config/countries";
import { getSelectedCountry } from "@/lib/country/countryStore";
import { formatPlanPrice } from "@/lib/billing/planPrice";
import { needsCheckout } from "@/lib/payments/launchCheckout";
import { useCountryCode } from "@/lib/country/useCountry";
import { planHeadline, sellableInThisClient } from "@/lib/appStorePlans";
import { isExpoWebView } from "@/lib/navigation/backNavigation";
import { useRouter } from "next/navigation";
import { signupRedirectPath } from "@/lib/signupRedirect";
import { parseVerifyRequired, requestQuickSignup, parseInsufficientCredits } from "@/lib/quickSignup";
import React from "react";
import { toast } from "sonner";
import { APP_CONFIG } from "@/constants/app-config";
import { useMeQuery } from "@/features/auth/api";
import { useMyOrganizationsQuery } from "@/features/organizations/api";
import {
  useGetCreditPlatformConfigQuery,
  useLazyCheckUnlockedContactQuery,
  useLazyGetBillingSummaryQuery,
  usePurchaseCreditsByPlanMutation,
  usePurchaseCreditsMutation,
  useCreateBillingOrderMutation,
  useVerifyBillingPaymentMutation,
  useUnlockPropertyContactMutation,
  BillingSummary,
} from "@/features/contactVerify/api";
import dynamic from "next/dynamic";
import type { ScopeOption } from "./ContactUnlockDialog";
import { sizedImageUrl } from "@/app/homePage/lib/homeImage";
import { ResultCardMedia } from "./ResultCardMedia";
import { ResultCardSummary, SavePropertyButton } from "./ResultCardSummary";
import { CONTACT_PLANS, FALLBACK_IMAGE, type ContactPlan, type ContactStep, type ResultCardProps } from "./resultCardTypes";
import type {
  PaymentFlowStatus,
  PaymentSuccessData,
} from "@/components/payment/PaymentProcessingModal";
import { DISPLAY_LOCALE } from "@/lib/locale";

const ScheduleVisitDialog = dynamic(
  () => import("@/components/property/ScheduleVisitDialog").then((mod) => mod.ScheduleVisitDialog),
  { ssr: false }
);
const ContactUnlockDialog = dynamic(
  () => import("./ContactUnlockDialog").then((mod) => mod.ContactUnlockDialog),
  { ssr: false }
);
const CreditWalletModal = dynamic(
  () => import("@/components/billing/CreditWalletModal").then((mod) => mod.CreditWalletModal),
  { ssr: false }
);
const PaymentProcessingModal = dynamic(
  () => import("@/components/payment/PaymentProcessingModal").then((mod) => mod.PaymentProcessingModal),
  { ssr: false }
);

export function ResultCard({
  id,
  slug,
  title,
  subtitle,
  price,
  area,
  owner,
  ownerId,
  bedrooms,
  bathrooms,
  type,
  listingType,
  resCom,
  decisionDetails,
  isNew,
  isVerified,
  isBoosted,
  isSponsored,
  saleType,
  boostTier,
  posterBadge,
  images = [],
  compact = false,
  contactOnly = false,
  priority = false,
  deferImage = false,
}: ResultCardProps) {
  const router = useRouter();
  const [isNavigating, setIsNavigating] = React.useState(false);
  const detailsHref = `/properties/${slug || id}`;
  // Cards render ~400px wide: serve resized renditions, not full-size originals.
  const safeImages = React.useMemo(
    () => Array.from(new Set(images.filter(Boolean))).map((u) => sizedImageUrl(u, 640)),
    [images]
  );
  const [activeImage, setActiveImage] = React.useState(0);
  const [imageFailed, setImageFailed] = React.useState(false);
  const [contactOpen, setContactOpen] = React.useState(false);
  const [contactStep, setContactStep] = React.useState<ContactStep>("plans");
  const [checkingContact, setCheckingContact] = React.useState(false);
  /** Which card button opened the contact flow; WhatsApp puts the WhatsApp action first once revealed. */
  const [contactIntent, setContactIntent] = React.useState<"call" | "whatsapp">("call");
  const contactCheckInFlight = React.useRef(false);
  const contactUnlockInFlight = React.useRef(false);
  const getToken = () => (typeof window !== "undefined" ? localStorage.getItem(APP_CONFIG.AUTH.TOKEN_KEY) ?? "" : "");
  const { data: meData } = useMeQuery(undefined, { skip: !getToken() });
  const isMyProperty = Boolean(ownerId && meData?.id && Number(ownerId) === Number(meData.id));

  const [hasActivePlan, setHasActivePlan] = React.useState(false);
  const [credits, setCredits] = React.useState<number>(meData?.credits ?? 0);
  const [selectedScope, setSelectedScope] = React.useState<"PERSONAL" | number>("PERSONAL");
  const [personalSummary, setPersonalSummary] = React.useState<BillingSummary | null>(null);
  const [orgSummaries, setOrgSummaries] = React.useState<Record<number, BillingSummary>>({});
  const [ownerContact, setOwnerContact] = React.useState<{ name: string | null; phone: string | null } | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [contactError, setContactError] = React.useState<string | null>(null);
  const [selectedPlan, setSelectedPlan] = React.useState("credit_pack_300");
  const [walletOpen, setWalletOpen] = React.useState(false);
  const [scheduleOpen, setScheduleOpen] = React.useState(false);
  const showVisit = useEnquiryActionsEnabled(); // Visit button off until owners are active on the portal

  // Attractive Payment Modal States
  const [paymentModalOpen, setPaymentModalOpen] = React.useState(false);
  const [paymentFlowStatus, setPaymentFlowStatus] = React.useState<PaymentFlowStatus>("INITIALIZING");
  const [paymentErrorMessage, setPaymentErrorMessage] = React.useState<string | null>(null);
  const [paymentSuccessData, setPaymentSuccessData] = React.useState<PaymentSuccessData | null>(null);

  React.useEffect(() => {
    if (typeof meData?.credits === "number" && credits === 0) {
      setCredits(meData.credits);
    }
  }, [meData?.credits]);

  const openScheduleFlow = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setScheduleOpen(true);
  };

  const { data: orgsData } = useMyOrganizationsQuery(undefined, { skip: !getToken() });
  const orgs = orgsData ?? [];

  const pricingCountry = useCountryCode();
  const { data: platformResponse } = useGetCreditPlatformConfigQuery({ country: pricingCountry });
  const plansResponse = { data: platformResponse?.data?.plans ?? [] };
  const contactCost = platformResponse?.data?.actions.find((action) => action.key === "CONTACT_UNLOCK")?.creditAmount ?? 5;
  const creditPurchasesEnabled = platformResponse?.data?.flags.find((flag) => flag.key === "CREDIT_PURCHASES_ENABLED")?.isEnabled ?? false;
  const [fetchBillingSummary] = useLazyGetBillingSummaryQuery();
  const [triggerCheckUnlocked] = useLazyCheckUnlockedContactQuery();
  const [unlockPropertyContactMutation] = useUnlockPropertyContactMutation();
  const [purchaseCreditsMutation] = usePurchaseCreditsMutation();
  const [purchaseCreditsByPlanMutation] = usePurchaseCreditsByPlanMutation();
  const [createBillingOrderMutation] = useCreateBillingOrderMutation();
  const [verifyBillingPaymentMutation] = useVerifyBillingPaymentMutation();

  const plansList = React.useMemo<ContactPlan[]>(() => {
    if (plansResponse?.data?.length) {
      const buyerPlans = plansResponse.data.filter(
        (p) =>
          p.isActive !== false &&
          (p.category === "BUYER_TENANT" ||
            (!p.category && (p.contactCredits || (p.features as any)?.creditsIncluded))) &&
          p.price > 0
      );
      const targetList = (buyerPlans.length > 0 ? buyerPlans : plansResponse.data.filter((p) => p.price > 0)).filter(sellableInThisClient);
      return targetList.map((plan) => {
        const features = (plan.features ?? {}) as any;
        const credits = plan.contactCredits || features.creditsIncluded || 1;
        return {
          dbId: plan.id,
          id: plan.code || features.code || String(plan.id),
          name: plan.name,
          contacts: features.serviceBundle ? planHeadline(plan, credits) : features.contactsLabel || `${credits} verified contact${credits === 1 ? "" : "s"}`,
          credits,
          description: plan.tagline || plan.description || "",
          price: formatPlanPrice(plan.price, plan.currencyCode || "INR"),
          priceValue: plan.price,
          currency: plan.currencyCode || "INR",
          popular: Boolean(plan.isPopular || features.popular),
        };
      });
    }
    if (isExpoWebView() || !isDefaultCountry(pricingCountry)) return [];
    return CONTACT_PLANS.map((plan) => ({ ...plan, dbId: undefined, credits: 1 }));
  }, [plansResponse, pricingCountry]);

  const currentPlan = plansList.find((plan) => plan.id === selectedPlan || String(plan.dbId) === String(selectedPlan)) ?? plansList[0];
  const photoCount = safeImages.length;
  const image = !imageFailed ? safeImages[activeImage] ?? FALLBACK_IMAGE : FALLBACK_IMAGE;
  const hasCarousel = photoCount > 1;
  const contextBadge =
    listingType === "PG"
      ? "PG"
      : resCom === "COMMERCIAL"
        ? "Commercial"
        : listingType === "RENT"
          ? "For rent"
          : listingType === "SELL"
            ? "For sale"
            : null;

  const scopes = React.useMemo<ScopeOption[]>(() => {
    const personalCredits = personalSummary?.credits ?? meData?.credits ?? credits;
    const list: ScopeOption[] = [
      {
        id: "PERSONAL",
        name: "Personal Account",
        credits: personalCredits,
      },
    ];
    for (const org of orgs) {
      list.push({
        id: org.id,
        name: org.name,
        credits: orgSummaries[org.id]?.credits ?? 0,
      });
    }
    return list;
  }, [personalSummary, credits, orgs, orgSummaries, meData?.credits]);

  React.useEffect(() => {
    setActiveImage(0);
    setImageFailed(false);
  }, [safeImages]);


  const refreshScopes = React.useCallback(async () => {
    try {
      const pRes = await fetchBillingSummary({ target: "USER" }).unwrap();
      const pData = pRes.data;
      setPersonalSummary(pData);
      setCredits(pData.credits ?? 0);

      const orgMap: Record<number, BillingSummary> = {};
      for (const org of orgs) {
        try {
          const oRes = await fetchBillingSummary({ target: "ORG", organizationId: org.id }).unwrap();
          orgMap[org.id] = oRes.data;
        } catch {
          // ignore
        }
      }
      setOrgSummaries(orgMap);
      return { personal: pData, orgMap };
    } catch {
      return null;
    }
  }, [fetchBillingSummary, orgs]);

  const moveImage = (event: React.SyntheticEvent, direction: 1 | -1) => {
    if (event?.preventDefault) event.preventDefault();
    if (event?.stopPropagation) event.stopPropagation();
    if (!hasCarousel) return;
    setImageFailed(false);
    setActiveImage((current) => (current + direction + photoCount) % photoCount);
  };

  const chooseImage = (event: React.MouseEvent<HTMLButtonElement>, index: number) => {
    event.preventDefault();
    event.stopPropagation();
    setImageFailed(false);
    setActiveImage(index);
  };

  const cardTouchStartRef = React.useRef<{ x: number; y: number } | null>(null);
  const cardDraggedRef = React.useRef(false);
  const cardDragResetTimerRef = React.useRef<NodeJS.Timeout | null>(null);

  React.useEffect(() => {
    return () => {
      if (cardDragResetTimerRef.current) clearTimeout(cardDragResetTimerRef.current);
    };
  }, []);

  React.useEffect(() => {
    if (isNavigating) {
      const timer = setTimeout(() => setIsNavigating(false), 5000);
      return () => clearTimeout(timer);
    }
  }, [isNavigating]);

  const handleCardTouchStart = (e: React.TouchEvent<HTMLElement>) => {
    if (cardDragResetTimerRef.current) clearTimeout(cardDragResetTimerRef.current);
    const touch = e.touches[0];
    cardTouchStartRef.current = { x: touch.clientX, y: touch.clientY };
    cardDraggedRef.current = false;
  };

  const handleCardTouchMove = (e: React.TouchEvent<HTMLElement>) => {
    if (!cardTouchStartRef.current) return;
    const touch = e.touches[0];
    const diffX = Math.abs(touch.clientX - cardTouchStartRef.current.x);
    const diffY = Math.abs(touch.clientY - cardTouchStartRef.current.y);
    if (diffX > 8 || diffY > 8) {
      cardDraggedRef.current = true;
    }
  };

  const handleCardTouchEnd = () => {
    cardTouchStartRef.current = null;
    if (cardDraggedRef.current) {
      if (cardDragResetTimerRef.current) clearTimeout(cardDragResetTimerRef.current);
      cardDragResetTimerRef.current = setTimeout(() => {
        cardDraggedRef.current = false;
      }, 350);
    }
  };

  const openDetails = () => {
    if (isNavigating) return;
    if (cardDraggedRef.current) {
      cardDraggedRef.current = false;
      return;
    }
    setIsNavigating(true);
    router.push(detailsHref);
  };
  const handleCardKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    if (event.target !== event.currentTarget) return;
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    cardDraggedRef.current = false;
    openDetails();
  };

  const unlockContact = async (scopeToUse = selectedScope): Promise<boolean> => {
    if (contactUnlockInFlight.current) return false;
    contactUnlockInFlight.current = true;
    setLoading(true);
    setContactError(null);
    try {
      const isOrg = scopeToUse !== "PERSONAL";
      const res = await unlockPropertyContactMutation({
        propertyId: id,
        organizationId: isOrg && typeof scopeToUse === "number" ? scopeToUse : undefined,
      }).unwrap();
      setOwnerContact({ name: res.data?.ownerName ?? null, phone: res.data?.ownerPhone ?? null });
      if (typeof res.credits === "number") {
        const newCredits: number = res.credits;
        setCredits(newCredits);
        setPersonalSummary((prev) => (prev ? { ...prev, credits: newCredits } : null));
      }
      setContactStep("contact");
      return true;
    } catch (err: any) {
      if (parseVerifyRequired(err?.data)) {
        // Unverified quick-signup account over its limit: the verify popup is open (baseQueryWithReauth).
        setContactOpen(false);
        return false;
      } else if (err?.status === 401 || err?.originalStatus === 401) {
        setContactOpen(false);
        localStorage.removeItem(APP_CONFIG.AUTH.TOKEN_KEY);
        void signUpHere();
        return false;
      } else if (parseInsufficientCredits(err?.data)) {
        // The shared buy-credits popup is open (baseQueryWithReauth).
        setContactOpen(false);
        return false;
      } else if (err?.status === 402 || err?.data?.message?.includes("credits") || err?.data?.message?.includes("allowance")) {
        setContactStep("plans");
        setContactOpen(true);
        return false;
      } else {
        const errorMsg = err?.data?.message || err?.message || "Owner contact not available";
        toast.error(errorMsg);
        setContactOpen(false);
        return false;
      }
    } finally {
      contactUnlockInFlight.current = false;
      setLoading(false);
    }
  };

  /** Quick signup popup (lib/quickSignup); the signup page, coming back to unlock, only as a fallback. */
  const signUpHere = () =>
    requestQuickSignup({
      what: "the owner's number",
      fallbackHref: signupRedirectPath(`/properties/${slug || id}?autoUnlock=true`),
    });

  const openWhatsAppFlow = (event: React.MouseEvent<HTMLButtonElement>) => {
    setContactIntent("whatsapp");
    return runContactFlow(event);
  };
  const openContactFlow = (event: React.MouseEvent<HTMLButtonElement>) => {
    setContactIntent("call");
    return runContactFlow(event);
  };

  const runContactFlow = async (event: React.MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (contactCheckInFlight.current) return;
    contactCheckInFlight.current = true;
    setContactError(null);
    setOwnerContact(null);

    // Signed out: sign up in a popup on this page, then carry on unlocking.
    if (!getToken() && !(await signUpHere())) {
      contactCheckInFlight.current = false;
      return;
    }

    setCheckingContact(true);
    setLoading(true);

    if (isMyProperty) {
      setContactStep("contact");
      setContactOpen(true);
      await unlockContact();
      setCheckingContact(false);
      setLoading(false);
      contactCheckInFlight.current = false;
      return;
    }

    try {
      // 1. Check if already unlocked for this property
      const unlocked = await triggerCheckUnlocked(id).unwrap();
      const isAlreadyUnlocked = Boolean(unlocked?.unlocked || unlocked?.data?.unlocked);
      if (isAlreadyUnlocked) {
        const cData = unlocked?.data ?? (unlocked as any);
        setOwnerContact({ name: cData?.ownerName ?? null, phone: cData?.ownerPhone ?? null });
        const remaining = unlocked?.credits ?? meData?.credits ?? personalSummary?.credits;
        if (typeof remaining === "number") {
          setCredits(remaining);
        }
        setContactStep("contact");
        setContactOpen(true);
        setCheckingContact(false);
        setLoading(false);
        return;
      }

      // 2. Fetch fresh billing summaries directly from API
      const scopesData = await refreshScopes();
      const personalCredits = scopesData?.personal?.credits ?? 0;

      // Determine active scope and credits
      let scopeToUse: "PERSONAL" | number = selectedScope;
      let effectiveCredits = 0;

      if (typeof selectedScope === "number" && scopesData?.orgMap?.[selectedScope]) {
        effectiveCredits = scopesData.orgMap[selectedScope]?.credits ?? 0;
      } else {
        effectiveCredits = personalCredits;
      }

      // Smart scope fallback if current selected scope has 0 credits
      if (effectiveCredits < contactCost) {
        if (personalCredits >= contactCost) {
          scopeToUse = "PERSONAL";
          setSelectedScope("PERSONAL");
          effectiveCredits = personalCredits;
        } else if (scopesData?.orgMap) {
          const orgWithCredits = Object.entries(scopesData.orgMap).find(
            ([_, s]) => (s?.credits ?? 0) >= contactCost
          );
          if (orgWithCredits) {
            scopeToUse = Number(orgWithCredits[0]);
            setSelectedScope(scopeToUse);
            effectiveCredits = orgWithCredits[1]?.credits ?? 0;
          }
        }
      }

      setHasActivePlan(effectiveCredits >= contactCost);

      if (effectiveCredits >= contactCost) {
        // User has active credits -> unlock immediately! DO NOT SHOW PLAN/BUY POPUP!
        const success = await unlockContact(scopeToUse);
        if (success) {
          setContactStep("contact");
          setContactOpen(true);
        }
      } else {
        // Zero credits in all scopes -> open plan selection dialog to purchase
        setContactStep("plans");
        setContactOpen(true);
      }
    } catch (err: any) {
      const errorMsg = err?.data?.message || err?.message || "Owner contact not available";
      toast.error(errorMsg);
      setContactOpen(false);
    } finally {
      contactCheckInFlight.current = false;
      setCheckingContact(false);
      setLoading(false);
    }
  };

  const purchasePlan = async () => {
    setLoading(true);
    setContactError(null);
    const isOrg = selectedScope !== "PERSONAL";
    const orgId = isOrg && typeof selectedScope === "number" ? selectedScope : undefined;
    try {
      const planId = currentPlan?.dbId;
      if (!planId) {
        throw new Error("Please select a valid pack.");
      }

      setPaymentFlowStatus("INITIALIZING");
      setPaymentErrorMessage(null);
      setPaymentSuccessData(null);
      setPaymentModalOpen(true);

      const orderRes = await createBillingOrderMutation({
        planId,
        countryCode: getSelectedCountry(),
        target: isOrg ? "ORG" : "USER",
        organizationId: orgId,
      }).unwrap();

      const orderData = orderRes.data;
      if (needsCheckout(orderData)) {
        setPaymentFlowStatus("CONNECTING_GATEWAY");
        const { launchCheckout } = await import("@/lib/payments/launchCheckout");
        const checkoutResult = await launchCheckout(orderData, {
          redirectTarget: "_modal",
        });

        if (checkoutResult.status === "CLOSED") {
          setPaymentFlowStatus("FAILED");
          setPaymentErrorMessage("Payment window was closed before completing checkout.");
          return;
        }

        if (checkoutResult.status === "FAILED") {
          const msg = checkoutResult.error || "Payment was not completed by the gateway or bank.";
          setPaymentFlowStatus("FAILED");
          setPaymentErrorMessage(msg);
          return;
        }

        if (checkoutResult.status === "REDIRECTED") {
          return;
        }

        setPaymentFlowStatus("VERIFYING");
        const verifyRes = await verifyBillingPaymentMutation({
          orderId: orderData.orderId,
          ...checkoutResult.paymentDetails?.proof,
          cfPaymentId: checkoutResult.paymentDetails?.paymentId
            ? String(checkoutResult.paymentDetails.paymentId)
            : undefined,
        }).unwrap();

        const newBalance = verifyRes.data?.credits ?? 0;
        setCredits(newBalance);
        setPaymentSuccessData({
          orderId: orderData.orderId,
          cfPaymentId: checkoutResult.paymentDetails?.paymentId
            ? String(checkoutResult.paymentDetails.paymentId)
            : undefined,
          planName: verifyRes.data?.planName || currentPlan.name,
          creditsAdded: verifyRes.data?.creditsAdded ?? currentPlan.credits,
          newBalance,
        });
        setPaymentFlowStatus("SUCCESS");
      }

      setHasActivePlan(true);
      await unlockContact(selectedScope);
    } catch (err: any) {
      const msg = err?.data?.message || err?.message || "Purchase failed";
      setContactError(msg);
      setPaymentFlowStatus("FAILED");
      setPaymentErrorMessage(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <article
      tabIndex={0}
      onClick={openDetails}
      onKeyDown={handleCardKeyDown}
      onTouchStart={handleCardTouchStart}
      onTouchMove={handleCardTouchMove}
      onTouchEnd={handleCardTouchEnd}
      aria-busy={isNavigating}
      className={`group relative flex h-full cursor-pointer flex-col overflow-hidden rounded-2xl border ${
        isSponsored
          ? boostTier === "LOCALITY_SPOTLIGHT"
            ? "border-amber-400 ring-2 ring-amber-300/50 dark:border-amber-500 dark:ring-amber-900/30"
            : "border-rose-400 ring-2 ring-rose-300/40 dark:border-rose-500 dark:ring-rose-900/30"
          : "border-zinc-200 hover:border-zinc-300 dark:border-slate-800 dark:hover:border-slate-700"
      } bg-white shadow-sm transition hover:shadow-md focus:outline-none focus:ring-2 focus:ring-rose-200 dark:bg-slate-900 ${isNavigating ? "pointer-events-none scale-[0.995] opacity-80" : ""}`}
    >
      {isNavigating && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-white/80 backdrop-blur-sm dark:bg-slate-950/80"
          role="status"
          aria-live="polite"
        >
          <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-4 text-sm font-semibold text-slate-700 shadow-xl dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-rose-200 border-t-rose-600" aria-hidden="true" />
            Opening property details…
          </div>
        </div>
      )}
      <ResultCardMedia
        image={image}
        title={title}
        type={type}
        isMyProperty={isMyProperty}
        isVerified={isVerified}
        isNew={isNew}
        activeImage={activeImage}
        photoCount={photoCount}
        safeImages={safeImages}
        hasCarousel={hasCarousel}
        onImageError={() => setImageFailed(true)}
        onMoveImage={moveImage}
        onChooseImage={chooseImage}
        compact={compact}
        priority={priority}
        deferImage={deferImage}
        price={price}
        listingType={listingType}
      />
      <SavePropertyButton propertyId={id} />
      <ResultCardSummary
        title={title}
        href={detailsHref}
        subtitle={subtitle}
        price={price}
        area={area}
        owner={owner}
        bedrooms={bedrooms}
        bathrooms={bathrooms}
        type={type}
        listingType={listingType}
        saleType={saleType}
        decisionDetails={decisionDetails}
        contextBadge={contextBadge}
        posterBadge={
          // Paid placement is always disclosed. The same listing appearing in its organic
          // position later is shown as a normal card.
          isSponsored
            ? boostTier === "LOCALITY_SPOTLIGHT"
              ? "★ SPONSORED · SPOTLIGHT"
              : "✦ SPONSORED"
            : posterBadge
        }
        onContactClick={openContactFlow}
        onScheduleClick={contactOnly || !showVisit ? undefined : openScheduleFlow}
        onWhatsAppClick={openWhatsAppFlow}
        uniformContact={contactOnly}
        compact={compact}
        isContactChecking={checkingContact}
      />
      {scheduleOpen && (
        <ScheduleVisitDialog
          open={scheduleOpen}
          onOpenChange={setScheduleOpen}
          property={{
            id,
            title,
            locality: subtitle,
            price,
            ownerName: owner,
          }}
        />
      )}
      {contactOpen && !paymentModalOpen && (
        <ContactUnlockDialog
          open={contactOpen}
          onOpenChange={setContactOpen}
          contactStep={contactStep}
          hasActivePlan={hasActivePlan}
          loading={loading}
          plansList={plansList}
          selectedPlan={selectedPlan}
          currentPlan={currentPlan}
          contactError={contactError}
          ownerContact={ownerContact}
          owner={owner}
          credits={
            selectedScope === "PERSONAL"
              ? (personalSummary?.credits ?? meData?.credits ?? credits)
              : (orgSummaries[selectedScope]?.credits ?? 0)
          }
          scopes={scopes}
          selectedScope={selectedScope}
          onScopeChange={(s) => {
            setSelectedScope(s);
            if (s === "PERSONAL") {
              setCredits(personalSummary?.credits ?? meData?.credits ?? credits);
            } else {
              setCredits(orgSummaries[s]?.credits ?? 0);
            }
          }}
          onUnlockContact={() => void unlockContact(selectedScope)}
          onSelectedPlanChange={setSelectedPlan}
          onPurchasePlan={purchasePlan}
          purchaseEnabled={creditPurchasesEnabled}
          onOpenWallet={() => {
            setContactOpen(false);
            setWalletOpen(true);
          }}
          contactCost={contactCost}
          propertyId={id}
          preferWhatsApp={contactIntent === "whatsapp"}
        />
      )}
      {walletOpen && (
        <CreditWalletModal
          isOpen={walletOpen}
          onClose={() => {
            setWalletOpen(false);
            void refreshScopes();
          }}
          userProfile={meData}
        />
      )}
      {paymentModalOpen && (
        <PaymentProcessingModal
          isOpen={paymentModalOpen}
          status={paymentFlowStatus}
          plan={
            currentPlan
              ? {
                  name: currentPlan.name,
                  price: currentPlan.priceValue ?? (parseFloat(currentPlan.price.replace(/[^\d.]/g, "")) || 0),
                  currency: currentPlan.currency,
                  contactCredits: currentPlan.credits,
                }
              : null
          }
          errorMessage={paymentErrorMessage}
          successData={paymentSuccessData}
          onClose={() => setPaymentModalOpen(false)}
          onRetry={() => void purchasePlan()}
        />
      )}
    </article>
  );
}
