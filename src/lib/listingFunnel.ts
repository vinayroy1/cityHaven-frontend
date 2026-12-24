"use client";
/**
 * Listing-form funnel tracking: where people give up while posting a listing.
 *
 * Every listing form calls useListingFunnel(form, { steps, stepIndex }). The hook records the form opening,
 * each step shown / finished (with seconds spent), and leaving; the form adds publish / error calls.
 * Error toasts shown while a form is open (the forms' own validation messages, e.g. "Please select a city")
 * are recorded as that step's blockers, so no form has to repeat its validation rules here.
 *
 * Events are anonymous (a random id per attempt, the user id only when logged in), batched, and sent with
 * fetch keepalive so they still go out when the tab closes. Tracking never throws and never blocks the form.
 */
import React from "react";
import { toast } from "sonner";
import { API_ENDPOINTS } from "@/constants/api-endpoints";
import { APP_CONFIG } from "@/constants/app-config";

export type ListingFormKind = "property" | "flatmate" | "project" | "stay" | "interior" | "construction" | "architect" | "pandit" | "advisor";

type FunnelEvent = {
  sessionId: string;
  form: ListingFormKind;
  event: string;
  step?: string;
  stepIndex?: number;
  stepCount?: number;
  data?: Record<string, unknown>;
  path?: string;
  device?: string;
  source?: string;
};

const ENDPOINT = API_ENDPOINTS.analytics.listingEvents;
const SESSION_TTL_MS = 2 * 60 * 60 * 1000;

const queue: FunnelEvent[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;

function flush() {
  if (timer) clearTimeout(timer);
  timer = null;
  if (!queue.length || typeof window === "undefined") return;
  const events = queue.splice(0, 30);
  try {
    const token = localStorage.getItem(APP_CONFIG.AUTH.TOKEN_KEY);
    void fetch(ENDPOINT, {
      method: "POST",
      keepalive: true,
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ events }),
    }).catch(() => undefined);
  } catch {
    // ignore
  }
  if (queue.length) flush();
}

function enqueue(e: FunnelEvent, now = false) {
  queue.push(e);
  if (now) return flush();
  if (!timer) timer = setTimeout(flush, 3000);
}

if (typeof window !== "undefined") {
  window.addEventListener("pagehide", flush);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flush();
  });
}

const device = () => {
  if (typeof window === "undefined") return undefined;
  const w = window.innerWidth;
  return w < 640 ? "mobile" : w < 1024 ? "tablet" : "desktop";
};

/** Where the visitor came from: utm_source, else the referring site (google, whatsapp, …), else "direct" / "internal". */
function source() {
  try {
    const utm = new URLSearchParams(window.location.search).get("utm_source");
    if (utm) return utm.toLowerCase().slice(0, 40);
    if (!document.referrer) return "direct";
    const host = new URL(document.referrer).hostname.replace(/^www\./, "");
    if (host === window.location.hostname.replace(/^www\./, "")) return "internal";
    const known = ["google", "bing", "whatsapp", "facebook", "instagram", "youtube", "linkedin", "chatgpt", "perplexity"].find((k) => host.includes(k));
    return (known ?? host).slice(0, 40);
  } catch {
    return undefined;
  }
}

/** One id per attempt at a form; a new one after publishing or after 2 hours idle. */
function sessionFor(form: ListingFormKind, fresh = false) {
  const key = `awasio.lf.${form}`;
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) || "null") as { id: string; at: number } | null;
    if (!fresh && saved && Date.now() - saved.at < SESSION_TTL_MS) {
      sessionStorage.setItem(key, JSON.stringify({ id: saved.id, at: Date.now() }));
      return saved.id;
    }
    const id = (crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`).slice(0, 40);
    sessionStorage.setItem(key, JSON.stringify({ id, at: Date.now() }));
    return id;
  } catch {
    return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }
}

type Active = { report: (message: string) => void };
const active: Active[] = [];

// Error toasts while a listing form is on screen are that form's blockers ("Please select a city").
let toastPatched = false;
function patchToast() {
  if (toastPatched) return;
  toastPatched = true;
  const original = toast.error;
  const wrapped = ((message: unknown, data?: unknown) => {
    try {
      const text = typeof message === "string" ? message : typeof (data as { description?: unknown })?.description === "string" ? (data as { description: string }).description : null;
      if (text) active[active.length - 1]?.report(text);
    } catch {
      // ignore
    }
    return (original as (m: unknown, d?: unknown) => string | number)(message, data);
  }) as typeof toast.error;
  try {
    (toast as unknown as { error: typeof toast.error }).error = wrapped;
  } catch {
    // frozen export: errors are then only recorded through funnel.error()
  }
}

export type ListingFunnel = {
  /** A step was blocked (missing fields or a message). */
  error: (data: { message?: string; fields?: string[] }) => void;
  published: (listingId?: string | number) => void;
  publishError: (message: string) => void;
  loginWall: () => void;
  photo: (ok: boolean, data?: { count?: number; message?: string }) => void;
  draftResumed: () => void;
  draftSaved: () => void;
  /** Logged-out poster typed a mobile / email on the form (so a drop-off can be followed up). */
  contact: (mobile: string, email?: string, name?: string) => void;
};

/**
 * Track one listing form. `steps` = the step names in order, `stepIndex` = the step on screen
 * (omit both for single-page forms).
 */
export function useListingFunnel(
  form: ListingFormKind,
  opts: { steps?: string[]; stepIndex?: number; /** editing an existing listing, admin or staff-assisted: not tracked */ disabled?: boolean } = {},
): ListingFunnel {
  const { steps, stepIndex, disabled = false } = opts;
  const state = React.useRef({ id: "", stepAt: 0, lastIndex: -1, published: false, src: undefined as string | undefined });
  const stepsRef = React.useRef(steps);
  const disabledRef = React.useRef(disabled);
  React.useEffect(() => {
    disabledRef.current = disabled;
  }, [disabled]);
  React.useEffect(() => {
    stepsRef.current = steps;
  }, [steps]);

  const send = React.useCallback(
    (event: string, extra: Partial<FunnelEvent> = {}, now = false) => {
      const s = state.current;
      if (!s.id || typeof window === "undefined" || disabledRef.current) return;
      const idx = extra.stepIndex ?? (s.lastIndex >= 0 ? s.lastIndex : undefined);
      enqueue(
        {
          sessionId: s.id,
          form,
          event,
          step: extra.step ?? (idx !== undefined ? stepsRef.current?.[idx] : undefined),
          stepIndex: idx,
          stepCount: stepsRef.current?.length,
          path: window.location.pathname,
          device: device(),
          source: s.src,
          ...extra,
        },
        now,
      );
    },
    [form],
  );

  // Open / leave.
  React.useEffect(() => {
    if (disabled) return;
    const s = state.current;
    s.id = sessionFor(form);
    s.src = source();
    s.published = false;
    s.stepAt = Date.now();
    send("form_open");
    patchToast();
    const me: Active = { report: (message) => send("step_error", { data: { message } }) };
    active.push(me);
    const leave = () => {
      if (!state.current.published) send("form_leave", { data: { seconds: Math.round((Date.now() - state.current.stepAt) / 1000) } }, true);
    };
    window.addEventListener("pagehide", leave);
    return () => {
      window.removeEventListener("pagehide", leave);
      const i = active.indexOf(me);
      if (i >= 0) active.splice(i, 1);
      leave();
    };
  }, [form, send, disabled]);

  // Step changes: finishing the previous step (moving forward) and viewing the new one.
  React.useEffect(() => {
    if (disabled || stepIndex === undefined || !state.current.id) return;
    const s = state.current;
    if (stepIndex === s.lastIndex) return;
    const now = Date.now();
    if (s.lastIndex >= 0 && stepIndex > s.lastIndex) {
      send("step_complete", { stepIndex: s.lastIndex, step: stepsRef.current?.[s.lastIndex], data: { seconds: Math.round((now - s.stepAt) / 1000) } });
    }
    s.lastIndex = stepIndex;
    s.stepAt = now;
    send("step_view", { stepIndex, step: stepsRef.current?.[stepIndex] });
  }, [stepIndex, send, disabled]);

  return React.useMemo<ListingFunnel>(
    () => ({
      error: (data) => send("step_error", { data }),
      published: (listingId) => {
        state.current.published = true;
        send("publish_success", { data: listingId !== undefined ? { listingId: String(listingId) } : undefined }, true);
        sessionFor(form, true); // the next listing is a new attempt
      },
      publishError: (message) => send("publish_error", { data: { message } }),
      loginWall: () => send("login_wall"),
      photo: (ok, data) => send(ok ? "photo_upload" : "photo_error", { data }),
      draftResumed: () => send("draft_resume"),
      draftSaved: () => send("save_draft"),
      contact: (mobile, email, name) => send("contact_given", { data: { mobile, ...(email ? { email } : {}), ...(name ? { name } : {}) } }, true),
    }),
    [form, send],
  );
}
