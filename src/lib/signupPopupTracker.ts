// What happens inside the signup popup while a listing form is open: which screen was shown, which boxes were
// touched, the button pressed, the message seen, and how it ended. Part of that form's funnel visit
// (lib/listingFunnel), so nothing is recorded for popups opened elsewhere (e.g. "View contact").
//
// PRIVACY: only the NAMES of boxes and fixed messages are ever sent, never what was typed into them.

import { reportSignupPopup } from "@/lib/listingFunnel";

export type PopupScreen = "signup" | "login" | "verify";
export type PopupField = "name" | "mobile" | "email" | "password" | "code";
type Ending = "closed" | "skipped" | "left_page" | "forgot_password" | "opened_terms";
type Success = "account_created" | "logged_in" | "account_exists" | "code_sent" | "verified";

/** Server messages may repeat an email or a number: take both out. */
export const withoutPersonalDetails = (message: string) =>
  message
    .replace(/[^\s@]+@[^\s@]+/g, "…")
    .replace(/\+?\d[\d\s().-]{2,}\d/g, "…")
    .slice(0, 160);

let screen: PopupScreen = "signup";
let shownAt = 0;
let touched = new Set<string>();

export const signupPopup = {
  /** A screen came up; `filled` = boxes that already had something in them. */
  shown(next: PopupScreen, filled: PopupField[]) {
    if (!shownAt) shownAt = Date.now();
    screen = next;
    touched = new Set();
    reportSignupPopup({ action: "shown", screen, filled });
  },
  /** First change in a box, once per screen. */
  typing(field: string | undefined) {
    if (!field || touched.has(field)) return;
    touched.add(field);
    reportSignupPopup({ action: "typing", screen, field });
  },
  submit: () => reportSignupPopup({ action: "submit", screen }),
  error: (message: string) => reportSignupPopup({ action: "error", screen, message: withoutPersonalDetails(message) }),
  success: (action: Success) => reportSignupPopup({ action, screen }, true),
  ended(action: Ending, filled: PopupField[]) {
    if (!shownAt) return;
    reportSignupPopup({ action, screen, filled, seconds: Math.round((Date.now() - shownAt) / 1000) }, true);
    shownAt = 0;
  },
  /** The popup is off the screen: the next one is timed afresh. */
  reset() {
    shownAt = 0;
  },
};
