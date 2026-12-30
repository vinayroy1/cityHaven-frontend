"use client";

// The one "Buy credits" popup: opened by requestBuyCredits() (lib/buyCredits) whenever a paid action runs out
// of credits — listing posts and renewals, boosts, contact views, site visits. Shows what the action needs
// against the balance, the credit packs, and takes the payment in place (Cashfree), so the visitor never
// loses the page they were on. Mounted once in Providers.

import { formatPlanPrice } from "@/lib/billing/planPrice";
import { useCountryCode } from "@/lib/country/useCountry";
import React from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Coins } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PlanSelectionStep } from "@/app/propertySearch/components/ContactUnlockDialog";
import { PaymentProcessingModal, type PaymentFlowStatus, type PaymentSuccessData } from "@/components/payment/PaymentProcessingModal";
import {
  useCreateBillingOrderMutation,
  useGetCreditPlatformConfigQuery,
  useGetPlansQuery,
  useVerifyBillingPaymentMutation,
} from "@/features/contactVerify/api";
import { authApi, useMeQuery } from "@/features/auth/api";
import { useAppDispatch } from "@/store/hooks";
import { launchCheckout, needsCheckout } from "@/lib/payments/launchCheckout";
import { planHeadline, sellableInThisClient } from "@/lib/appStorePlans";
import { markBuyCreditsMounted, onBuyCreditsOpen, type BuyCreditsRequest } from "@/lib/buyCredits";
import { isLoggedIn } from "@/lib/quickSignup";
import { DISPLAY_LOCALE } from "@/lib/locale";

export function BuyCreditsModal() {
  const dispatch = useAppDispatch();
  const [open, setOpen] = React.useState(false);
  const [request, setRequest] = React.useState<BuyCreditsRequest>({});
  const resolveRef = React.useRef<((bought: boolean) => void) | null>(null);
  const [selectedPlanId, setSelectedPlanId] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [payOpen, setPayOpen] = React.useState(false);
  const [payStatus, setPayStatus] = React.useState<PaymentFlowStatus>("INITIALIZING");
  const [payError, setPayError] = React.useState<string | null>(null);
  const [paySuccess, setPaySuccess] = React.useState<PaymentSuccessData | null>(null);

  React.useEffect(() => {
    markBuyCreditsMounted(true);
    const off = onBuyCreditsOpen(({ request: r, resolve }) => {
      resolveRef.current?.(false);
      resolveRef.current = resolve;
      setRequest(r);
      setError(null);
      setOpen(true);
    });
    return () => {
      off();
      markBuyCreditsMounted(false);
    };
  }, []);

  const { data: me } = useMeQuery(undefined, { skip: !open || !isLoggedIn() });
  const { data: config } = useGetCreditPlatformConfigQuery(undefined, { skip: !open });
  const purchaseEnabled = config?.data?.flags.find((f) => f.key === "CREDIT_PURCHASES_ENABLED")?.isEnabled ?? true;
  const pricingCountry = useCountryCode();
  const plansQuery = useGetPlansQuery({ country: pricingCountry }, { skip: !open });
  const plans = (plansQuery.data?.data ?? [])
    .filter((p) => (Number(p.contactCredits) > 0 || Number(p.features?.creditsIncluded) > 0) && p.price > 0 && p.isActive !== false && sellableInThisClient(p))
    .map((p) => {
      const credits = p.contactCredits ?? Number(p.features?.creditsIncluded) ?? 1;
      return {
        dbId: p.id,
        id: String(p.id),
        name: p.name,
        description: p.tagline || p.description || "",
        credits,
        contacts: planHeadline(p, credits),
        priceValue: p.price,
        price: formatPlanPrice(p.price, p.currencyCode || "INR"),
        currency: p.currencyCode || "INR",
        popular: Boolean(p.isPopular || p.features?.popular),
      };
    });
  const credits = request.credits ?? me?.credits ?? 0;
  const needed = request.needed;
  const short = needed != null ? Math.max(0, needed - credits) : 0;
  // Start on the smallest pack that covers what's missing.
  const fitting = plans.filter((p) => p.credits >= short).sort((a, b) => a.priceValue - b.priceValue)[0];
  const currentPlan = plans.find((p) => p.id === selectedPlanId) ?? fitting ?? plans[0];

  const [createBillingOrder] = useCreateBillingOrderMutation();
  const [verifyBillingPayment] = useVerifyBillingPaymentMutation();

  const finish = (bought: boolean) => {
    resolveRef.current?.(bought);
    resolveRef.current = null;
    setOpen(false);
    setSelectedPlanId("");
  };

  const buy = async () => {
    if (!currentPlan || busy) return;
    setBusy(true);
    setError(null);
    setPayStatus("INITIALIZING");
    setPayError(null);
    setPaySuccess(null);
    setPayOpen(true);
    try {
      const order = (await createBillingOrder({ planId: currentPlan.dbId, countryCode: pricingCountry, target: "USER" }).unwrap()).data;
      if (needsCheckout(order)) {
        setPayStatus("CONNECTING_GATEWAY");
        const checkout = await launchCheckout(order, { redirectTarget: "_modal" });
        if (checkout.status === "CLOSED" || checkout.status === "FAILED") {
          setPayStatus("FAILED");
          setPayError(checkout.status === "CLOSED" ? "The payment window was closed before completing checkout." : checkout.error || "Payment was not completed by the gateway or bank.");
          return;
        }
        if (checkout.status === "REDIRECTED") return;
        setPayStatus("VERIFYING");
        const paymentId = checkout.paymentDetails?.paymentId ? String(checkout.paymentDetails.paymentId) : undefined;
        const verified = (await verifyBillingPayment({ orderId: order.orderId, cfPaymentId: paymentId, ...checkout.paymentDetails?.proof }).unwrap()).data;
        setPaySuccess({
          orderId: order.orderId,
          cfPaymentId: paymentId,
          planName: verified?.planName || currentPlan.name,
          creditsAdded: verified?.creditsAdded ?? currentPlan.credits,
          newBalance: verified?.credits,
          amountPaid: currentPlan.priceValue,
        });
      } else {
        setPaySuccess({ planName: currentPlan.name, creditsAdded: currentPlan.credits, amountPaid: currentPlan.priceValue });
      }
      setPayStatus("SUCCESS");
      dispatch(authApi.util.invalidateTags(["Me"]));
    } catch (err) {
      const msg = (err as { data?: { message?: string } })?.data?.message || (err as Error)?.message;
      setPayStatus("FAILED");
      setPayError(msg || "Payment failed. If money was deducted, the credits are added automatically within a few minutes.");
    } finally {
      setBusy(false);
    }
  };

  const title = request.what ? `Buy credits to ${request.what}` : "Buy credits";
  const description =
    needed != null
      ? `This needs ${needed} credits and you have ${credits}. Pick a pack below: the credits are added straight away and never expire.`
      : request.message || "You don't have enough credits for this. Pick a pack below: the credits are added straight away and never expire.";

  return (
    <>
      {/* Hidden while paying: an open dialog switches off taps on the payment screens above it. */}
      <Dialog open={open && !payOpen} onOpenChange={(o) => !o && finish(false)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Coins className="h-5 w-5 text-amber-500" /> {title}
            </DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>
          {!purchaseEnabled ? (
            <p className="py-4 text-center text-sm text-slate-600 dark:text-slate-300">
              Credit packs aren&apos;t on sale right now. See{" "}
              <Link href="/pricing" className="font-semibold text-rose-600 underline" onClick={() => finish(false)}>
                pricing
              </Link>{" "}
              for other ways to get credits.
            </p>
          ) : plansQuery.isFetching && !plans.length ? (
            <p className="py-8 text-center text-sm text-slate-500">Loading credit packs...</p>
          ) : currentPlan ? (
            <PlanSelectionStep
              plansList={plans}
              selectedPlan={currentPlan.id}
              currentPlan={currentPlan}
              contactError={error}
              loading={busy}
              userCredits={credits}
              contactCost={needed}
              purchaseEnabled
              onSelectedPlanChange={setSelectedPlanId}
              onPurchasePlan={() => void buy()}
              payLabel="continue"
            />
          ) : (
            <p className="py-4 text-center text-sm text-slate-500">
              No credit packs are available right now.{" "}
              <Link href="/pricing" className="font-semibold text-rose-600 underline" onClick={() => finish(false)}>
                See pricing
              </Link>
            </p>
          )}
        </DialogContent>
      </Dialog>
      <PaymentProcessingModal
        isOpen={payOpen}
        status={payStatus}
        plan={currentPlan ? { name: currentPlan.name, price: currentPlan.priceValue, currency: currentPlan.currency, contactCredits: currentPlan.credits } : null}
        errorMessage={payError}
        successData={paySuccess}
        inPlace
        onRetry={() => void buy()}
        onClose={() => {
          setPayOpen(false);
          if (payStatus === "SUCCESS") {
            toast.success("Credits added.");
            finish(true);
          }
        }}
      />
    </>
  );
}
