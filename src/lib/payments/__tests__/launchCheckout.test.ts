import { launchCheckout, needsCheckout, type PayableOrder } from "../launchCheckout";

jest.mock("@/lib/cashfree/cashfreeCheckout", () => ({ launchCashfreeCheckout: jest.fn(async () => ({ status: "COMPLETED" })) }));

const order: PayableOrder = {
  orderId: "ord_1",
  gateway: "razorpay",
  checkout: { kind: "razorpay", keyId: "rzp_test_a", razorpayOrderId: "order_X", amount: 49900, currency: "INR", description: "Basic", prefill: { name: "A", email: "", contact: "" } },
};
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let opened: any;
const install = () => {
  window.Razorpay = class {
    constructor(o: unknown) { opened = o; }
    open() {}
    on(_: string, cb: unknown) { opened.fail = cb; }
  } as unknown as typeof window.Razorpay;
};
const flush = () => new Promise((r) => setTimeout(r, 0));

beforeEach(() => { opened = undefined; delete window.Razorpay; });

test("a script that cannot load is reported, and the next try loads it again", async () => {
  const first = launchCheckout(order);
  const s1 = document.querySelector<HTMLScriptElement>('script[src*="checkout.razorpay.com"]')!;
  s1.onerror!(new Event("error"));
  expect(await first).toMatchObject({ status: "FAILED" });
  const second = launchCheckout(order);
  const s2 = document.querySelector<HTMLScriptElement>('script[src*="checkout.razorpay.com"]')!;
  expect(s2).not.toBe(s1);
  install();
  s2.onload!(new Event("load"));
  await flush();
  expect(opened).toMatchObject({ key: "rzp_test_a", order_id: "order_X", amount: 49900 });
  const proof = { razorpay_payment_id: "pay_1", razorpay_order_id: "order_X", razorpay_signature: "sig" };
  opened.handler(proof);
  expect(await second).toEqual({ status: "COMPLETED", paymentDetails: { paymentId: "pay_1", proof } });
});

test("closing Razorpay's window is a closed payment, and the window stays clickable over our popups", async () => {
  install();
  expect(needsCheckout(order)).toBe(true);
  const result = launchCheckout(order);
  await flush();
  expect(document.getElementById("razorpay-clickable")?.textContent).toContain("pointer-events:auto");
  opened.modal.ondismiss();
  expect(await result).toEqual({ status: "CLOSED" });
});

test("closing after a failed attempt tells the buyer why it failed", async () => {
  install();
  const result = launchCheckout(order);
  await flush();
  opened.fail({ error: { description: "Card declined by bank" } });
  opened.modal.ondismiss();
  expect(await result).toEqual({ status: "FAILED", error: "Card declined by bank" });
});
