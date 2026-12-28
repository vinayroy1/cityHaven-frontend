"use client";

// One way to open any gateway's payment page. The backend picks the gateway (admin settings + the
// buyer's country) and says how to open it in `checkout`; older responses carry only Cashfree's
// paymentSessionId.
import { launchCashfreeCheckout, type CheckoutResult } from "@/lib/cashfree/cashfreeCheckout";
import { launchRazorpayCheckout, type RazorpayCheckoutData } from "./razorpayCheckout";

export type { CheckoutResult };

export type GatewayCheckout =
  | { kind: "cashfree"; paymentSessionId: string | null; environment?: "sandbox" | "production" }
  | { kind: "redirect"; url: string }
  | { kind: "form"; action: string; fields: Record<string, string> }
  | RazorpayCheckoutData;

export interface PayableOrder {
  orderId: string;
  gateway?: string | null;
  checkout?: GatewayCheckout | null;
  paymentSessionId?: string | null;
}

/** Hosts a checkout may send the buyer to; anything else is refused. */
const PAYMENT_HOSTS = new Set(["secure.payu.in", "test.payu.in"]);

const allowed = (url: string) => {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && PAYMENT_HOSTS.has(u.hostname);
  } catch {
    return false;
  }
};

/** The order has to be paid at a gateway (as opposed to a free plan activated without one). */
export function needsCheckout(order: PayableOrder | null | undefined): boolean {
  if (!order) return false;
  if (order.checkout) return order.checkout.kind !== "cashfree" || Boolean(order.checkout.paymentSessionId);
  return Boolean(order.paymentSessionId);
}

/**
 * Opens the payment. Cashfree and Razorpay open over the page and resolve with the result; the form and redirect
 * kinds leave the page (the gateway sends the buyer back to /payment/status) and resolve REDIRECTED.
 */
export async function launchCheckout(order: PayableOrder, options?: { redirectTarget?: "_modal" | "_self" | "_blank" }): Promise<CheckoutResult> {
  const c = order.checkout;
  if (!c || c.kind === "cashfree") {
    const session = (c?.kind === "cashfree" ? c.paymentSessionId : null) ?? order.paymentSessionId;
    if (!session) return { status: "FAILED", error: "The payment could not be started. Please try again." };
    return launchCashfreeCheckout(session, options);
  }

  if (c.kind === "razorpay") return launchRazorpayCheckout(c);

  if (c.kind === "redirect") {
    if (!allowed(c.url)) return { status: "FAILED", error: "Unexpected payment page address." };
    window.location.assign(c.url);
    return { status: "REDIRECTED" };
  }

  if (!allowed(c.action)) return { status: "FAILED", error: "Unexpected payment page address." };
  const form = document.createElement("form");
  form.method = "POST";
  form.action = c.action;
  form.style.display = "none";
  for (const [name, value] of Object.entries(c.fields)) {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = name;
    input.value = value;
    form.appendChild(input);
  }
  document.body.appendChild(form);
  form.submit();
  return { status: "REDIRECTED" };
}
