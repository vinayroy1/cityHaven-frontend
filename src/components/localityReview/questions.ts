/** Locality review questions: every answer is predefined, so reviews stay structured and clean. */

export type Tone = "good" | "mid" | "bad" | "unknown";
export type Option = { value: string; label: string; tone: Tone };
export type Question = { id: string; icon: string; label: string; options: Option[] };

const o = (value: string, label: string, tone: Tone): Option => ({ value, label, tone });

export const LIVING_QUESTIONS: Question[] = [
  { id: "safety", icon: "🛡️", label: "Safety at night", options: [o("SAFE", "Safe", "good"), o("OK", "Mostly OK", "mid"), o("UNSAFE", "Unsafe", "bad")] },
  { id: "water", icon: "💧", label: "Water supply", options: [o("24X7", "24×7", "good"), o("FIXED", "Fixed hours", "mid"), o("POOR", "Shortage", "bad")] },
  { id: "power", icon: "⚡", label: "Power cuts", options: [o("RARE", "Rare", "good"), o("SOME", "Sometimes", "mid"), o("DAILY", "Daily", "bad")] },
  { id: "monsoon", icon: "🌧️", label: "Monsoon roads", options: [o("DRY", "No issue", "good"), o("SOME", "Some water", "mid"), o("FLOOD", "Waterlogged", "bad")] },
  { id: "traffic", icon: "🚗", label: "Peak traffic", options: [o("SMOOTH", "Smooth", "good"), o("OK", "Slow", "mid"), o("JAM", "Jams", "bad")] },
  { id: "amenities", icon: "🏫", label: "Schools & hospitals", options: [o("NEAR", "Nearby", "good"), o("SOME", "A few", "mid"), o("FAR", "Far", "bad")] },
  { id: "cleanliness", icon: "🧹", label: "Cleanliness", options: [o("CLEAN", "Clean", "good"), o("OK", "Average", "mid"), o("DIRTY", "Dirty", "bad")] },
];

export const LEGAL_QUESTIONS: Question[] = [
  { id: "colonyStatus", icon: "🏛️", label: "Colony status", options: [o("APPROVED", "Approved", "good"), o("PENDING", "Regularisation pending", "mid"), o("UNAPPROVED", "Unapproved", "bad"), o("NOT_SURE", "Not sure", "unknown")] },
  { id: "registry", icon: "📜", label: "Property registry", options: [o("REGISTRY", "Proper registry", "good"), o("GPA", "Only GPA / agreement", "bad"), o("NOT_SURE", "Not sure", "unknown")] },
  { id: "bankLoan", icon: "🏦", label: "Bank home loans", options: [o("YES", "Available", "good"), o("HARD", "Difficult", "mid"), o("NO", "Not available", "bad"), o("NOT_SURE", "Not sure", "unknown")] },
  { id: "civic", icon: "🚰", label: "Municipal water & sewer", options: [o("FULL", "Yes, both", "good"), o("PARTIAL", "Only some", "mid"), o("NONE", "None", "bad"), o("NOT_SURE", "Not sure", "unknown")] },
];

export const RELATIONS = [
  { value: "OWNER", label: "Owner" },
  { value: "TENANT", label: "Tenant" },
  { value: "EX_RESIDENT", label: "Lived here before" },
] as const;

export const BEST_FOR = ["Families", "Students", "Working professionals", "Senior citizens", "Bachelors"] as const;

export const RECOMMEND: Option[] = [o("YES", "Yes 😊", "good"), o("MAYBE", "Maybe 😐", "mid"), o("NO", "No 😞", "bad")];

export const NOTE_MAX = 300;
/** Blocks phone numbers, emails and links in the free-text box. */
export function noteProblem(text: string): string | null {
  const t = text.trim();
  if (!t) return null;
  if (/(?:\+?\d[\s-]?){8,}/.test(t)) return "Please don't add phone numbers.";
  if (/[^\s@]+@[^\s@]+\.[a-z]{2,}/i.test(t)) return "Please don't add email addresses.";
  if (/(https?:\/\/|www\.|\.(com|in|net|org)\b)/i.test(t)) return "Please don't add links.";
  return null;
}
