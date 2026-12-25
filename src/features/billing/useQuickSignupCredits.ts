import { useActionPrice } from "./useActionPrice";
import { formatCredits } from "@/features/contactVerify/useSignupBonus";

/** Quick-signup credits from the admin config: `starter` now, `extra` after verifying, `total` both. */
export function useQuickSignupCredits() {
  const starter = useActionPrice("QUICK_SIGNUP_BONUS", { credits: 100, days: 0 }).credits;
  const extra = useActionPrice("VERIFY_BONUS", { credits: 900, days: 0 }).credits;
  const total = starter + extra;
  return { starter, extra, total, starterText: formatCredits(starter), extraText: formatCredits(extra), totalText: formatCredits(total) };
}
