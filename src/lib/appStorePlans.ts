import type { Plan } from "@/features/contactVerify/api";
import { isExpoWebView } from "@/lib/navigation/backNavigation";

/**
 * Inside the iOS/Android app only service packages (features.serviceBundle) are sold: Apple's
 * guideline 3.1.1 doesn't allow selling digital-only credit packs outside In-App Purchase, while
 * real-world services (site visits, photo shoots, legal checks) are paid outside it under 3.1.3(e).
 * The website keeps selling everything.
 */
export function sellableInThisClient(plan: Pick<Plan, "features">): boolean {
  return !isExpoWebView() || Boolean(plan.features?.serviceBundle);
}

/** Short label for a plan card: the first service for a package, else its credit count. */
export function planHeadline(plan: Pick<Plan, "features">, credits: number): string {
  const services = plan.features?.services;
  if (plan.features?.serviceBundle && Array.isArray(services) && services.length) {
    return services.length > 1 ? `${services[0]} + ${services.length - 1} more` : services[0];
  }
  return `${credits} verified owner contact${credits === 1 ? "" : "s"}`;
}
