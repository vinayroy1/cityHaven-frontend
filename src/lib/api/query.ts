import { handleVerifyRequired, requestListingSignup } from "@/lib/quickSignup";
import { hasStagedUploads, uploadStagedInBody } from "@/lib/deferredUpload";
import { loginUrlForCurrentPage } from "@/lib/auth/loginRedirect";
import { isListingFormPath } from "@/lib/listingFormPath";
import { getAuthToken } from "@/lib/auth/assistedSession";
import { APP_CONFIG } from "@/constants/app-config";
import { notifyCreditsChanged } from "@/lib/creditsEvents";

type FetchParams = {
  url: string;
  params?: Record<string, any>;
  init?: RequestInit;
};

export function resolveClientUrl(rawUrl: string): string {
  if (typeof window === "undefined") return rawUrl;
  try {
    const currentHost = window.location.hostname;
    const parsed = new URL(rawUrl, window.location.origin);
    // When running in the browser on localhost or 127.0.0.1, guarantee that API calls target the local backend on port 4000
    if (currentHost === "localhost" || currentHost === "127.0.0.1") {
      if (parsed.hostname !== "localhost" && parsed.hostname !== "127.0.0.1") {
        parsed.protocol = "http:";
        parsed.hostname = "localhost";
        parsed.port = "4000";
        return parsed.toString();
      }
    } else if (currentHost) {
      if (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1" || parsed.hostname.includes("onrender.com")) {
        parsed.hostname = currentHost;
        parsed.protocol = window.location.protocol;
        parsed.port = window.location.port;
        return parsed.toString();
      }
    }
  } catch {
    // fallback
  }
  return rawUrl;
}

// Basic fetcher that attaches bearer token if present and returns unwrapped data
export async function apiFetch<T = any>({ url, params, init }: FetchParams): Promise<T> {
  const search = params
    ? Object.entries(params).reduce((acc, [key, value]) => {
        if (value === undefined || value === null || value === "") return acc;
        acc.append(key, String(value));
        return acc;
      }, new URLSearchParams())
    : null;

  // A save from a public posting form while logged out: sign up in the popup first.
  const method = (init?.method ?? "GET").toUpperCase();
  if (method !== "GET" && typeof window !== "undefined" && !getAuthToken() && isListingFormPath(window.location.pathname)) {
    if (!(await requestListingSignup("your listing", loginUrlForCurrentPage()))) {
      throw new Error(JSON.stringify({ message: "Sign up to save your listing." }));
    }
  }
  // Photos picked in a form upload only when it's saved (lib/deferredUpload).
  if (init?.body && typeof init.body === "string" && init.body.includes('"blob:')) {
    const parsed = JSON.parse(init.body) as unknown;
    if (hasStagedUploads(parsed)) {
      if (!getAuthToken() && !(await requestListingSignup("your listing", loginUrlForCurrentPage()))) {
        throw new Error(JSON.stringify({ message: "Sign up to publish your listing." }));
      }
      init = { ...init, body: JSON.stringify(await uploadStagedInBody(parsed)) };
    }
  }
  const targetUrl = resolveClientUrl(url);
  const token = getAuthToken();
  const res = await fetch(search ? `${targetUrl}?${search.toString()}` : targetUrl, {
    credentials: "include",
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers ?? {}),
    },
  });

  if (!res.ok) {
    const text = await res.text();
    // An unverified quick-signup account hit a limit: open the verify popup (callers still get the error).
    if ((res.status === 403 || res.status === 402) && typeof window !== "undefined") handleVerifyRequired(text);
    throw new Error(text || `Request failed with status ${res.status}`);
  }

  const json = await res.json();
  // A successful contact reveal / unlock may have spent credits: refresh the header balance.
  if ((init?.method ?? "GET").toUpperCase() === "POST" && /\/(contact|reveal|unlock)/i.test(targetUrl)) notifyCreditsChanged();
  return (json?.data as T) ?? (json as T);
}
