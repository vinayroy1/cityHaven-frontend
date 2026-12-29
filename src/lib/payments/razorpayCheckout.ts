"use client";

// Razorpay's payment window. Its script is loaded only when somebody pays. What it returns is a hint:
// the backend asks Razorpay itself before adding credits.
import type { CheckoutResult } from "@/lib/cashfree/cashfreeCheckout";

const SCRIPT_URL = "https://checkout.razorpay.com/v1/checkout.js";

export interface RazorpayCheckoutData {
  kind: "razorpay";
  keyId: string;
  razorpayOrderId: string;
  /** In the smallest unit of the currency (paise, cents, fils). */
  amount: number;
  currency: string;
  description: string;
  prefill: { name: string; email: string; contact: string };
}

/** Sent to our verify endpoint as it is; the backend checks the signature. */
export interface RazorpayProof {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

interface RazorpayOptions {
  key: string;
  order_id: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  prefill: RazorpayCheckoutData["prefill"];
  theme: { color: string };
  handler: (r: RazorpayProof) => void;
  modal: { ondismiss: () => void; confirm_close: boolean };
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => {
      open: () => void;
      on: (event: "payment.failed", cb: (r: { error?: { description?: string } }) => void) => void;
    };
  }
}

let loading: Promise<void> | null = null;

function loadScript(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  loading ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = SCRIPT_URL;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      // Let the next try load it again.
      s.remove();
      loading = null;
      reject(new Error("script"));
    };
    document.head.appendChild(s);
  });
  return loading;
}

/** Our open popups switch off clicks on the rest of the page, which would freeze Razorpay's window too. */
function keepClickable() {
  if (document.getElementById("razorpay-clickable")) return;
  const style = document.createElement("style");
  style.id = "razorpay-clickable";
  style.textContent = ".razorpay-container{pointer-events:auto!important}";
  document.head.appendChild(style);
}

export async function launchRazorpayCheckout(c: RazorpayCheckoutData): Promise<CheckoutResult> {
  try {
    await loadScript();
  } catch {
    return { status: "FAILED", error: "The payment window could not be loaded. Check your internet connection and try again." };
  }
  const Razorpay = window.Razorpay;
  if (!Razorpay) return { status: "FAILED", error: "The payment window could not be loaded. Please try again." };
  keepClickable();
  return new Promise((resolve) => {
    // Razorpay lets the buyer try again after a failed attempt, so it only matters if they then close the window.
    let lastError: string | undefined;
    try {
      const rzp = new Razorpay({
        key: c.keyId,
        order_id: c.razorpayOrderId,
        amount: c.amount,
        currency: c.currency,
        name: "Awasio",
        description: c.description,
        prefill: c.prefill,
        theme: { color: "#e11d48" },
        handler: (r) => resolve({ status: "COMPLETED", paymentDetails: { paymentId: r.razorpay_payment_id, proof: r } }),
        modal: { ondismiss: () => resolve(lastError ? { status: "FAILED", error: lastError } : { status: "CLOSED" }), confirm_close: true },
      });
      rzp.on("payment.failed", (r) => {
        lastError = r?.error?.description || "The payment did not go through.";
      });
      rzp.open();
    } catch (err) {
      resolve({ status: "FAILED", error: (err as Error)?.message || "The payment window could not be opened." });
    }
  });
}
