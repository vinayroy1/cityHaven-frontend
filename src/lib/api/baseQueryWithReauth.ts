import { handleVerifyRequired, parseInsufficientCredits, parseVerifyRequired, requestListingSignup, requestQuickSignup, requestVerifyAccount } from "@/lib/quickSignup";
import { requestBuyCredits } from "@/lib/buyCredits";
import { hasStagedUploads, uploadStagedInBody } from "@/lib/deferredUpload";
import { isListingFormPath } from "@/lib/listingFormPath";
import { fetchBaseQuery, type BaseQueryFn, type FetchArgs, type FetchBaseQueryError } from "@reduxjs/toolkit/query/react";
import { toast } from "sonner";
import { loginUrlForCurrentPage } from "@/lib/auth/loginRedirect";
import { getApiErrorMessage } from "@/lib/api/apiErrorMessage";
import { APP_CONFIG } from "@/constants/app-config";
import { API_ENDPOINTS } from "@/constants/api-endpoints";
import { getAuthToken, isAssistedActive } from "@/lib/auth/assistedSession";
import { attributionHeader } from "@/lib/attribution";

let refreshPromise: Promise<string | null> | null = null;

const getAccessToken = () => getAuthToken();
const getRefreshToken = () => (typeof window !== "undefined" ? localStorage.getItem(APP_CONFIG.AUTH.REFRESH_TOKEN_KEY) : null);

const setTokens = (accessToken?: string | null, refreshToken?: string | null) => {
  if (typeof window === "undefined") return;
  if (accessToken) localStorage.setItem(APP_CONFIG.AUTH.TOKEN_KEY, accessToken);
  if (refreshToken) localStorage.setItem(APP_CONFIG.AUTH.REFRESH_TOKEN_KEY, refreshToken);
};

const clearTokens = () => {
  if (typeof window === "undefined") return;
  localStorage.removeItem(APP_CONFIG.AUTH.TOKEN_KEY);
  localStorage.removeItem(APP_CONFIG.AUTH.REFRESH_TOKEN_KEY);
  localStorage.removeItem(APP_CONFIG.AUTH.USER_KEY);
};

const rawBaseQuery = fetchBaseQuery({
  baseUrl: `${APP_CONFIG.API.BASE_URL}/v1`,
  credentials: "include",
  prepareHeaders: (headers) => {
    const token = getAccessToken();
    if (token) headers.set("authorization", `Bearer ${token}`);
    else {
      // Logged out: send first-touch attribution so a signup on this request can be tagged.
      const attr = attributionHeader();
      if (attr) headers.set("x-awasio-attr", attr);
    }
    return headers;
  },
});

const refreshAccessToken = async (): Promise<string | null> => {
  const refreshToken = getRefreshToken();
  const result = await rawBaseQuery(
    {
      url: API_ENDPOINTS.auth.refreshToken,
      method: "POST",
      body: refreshToken ? { refreshToken } : {},
    },
    {} as any,
    {} as any,
  );
  if (result.error) {
    clearTokens();
    return null;
  }
  const payload = result.data as any;
  const tokens = payload?.data ?? payload ?? {};
  if (tokens.accessToken) {
    setTokens(tokens.accessToken, tokens.refreshToken);
    return tokens.accessToken;
  }
  // When using HttpOnly cookies, successful 200 response means cookies were updated
  return "cookie-valid";
};

export const baseQueryWithReauth: BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError> = async (
  args,
  api,
  extraOptions,
) => {
  // Photos picked in a form upload only when it's saved (lib/deferredUpload): sign up first if
  // needed, then upload them and send the save with their public URLs.
  if (typeof args !== "string" && args.body && hasStagedUploads(args.body)) {
    if (!getAccessToken() && !(await requestListingSignup("your listing", loginUrlForCurrentPage()))) {
      return { error: { status: "CUSTOM_ERROR", error: "Sign up to publish your listing." } };
    }
    try {
      args = { ...args, body: await uploadStagedInBody(args.body) };
    } catch {
      return { error: { status: "CUSTOM_ERROR", error: "Some photos couldn't upload. Please try again." } };
    }
  }

  let result = await rawBaseQuery(args, api, extraOptions);
  if (result?.error && result?.error?.status === 401) {
    const url = typeof args === "string" ? args : args.url;

    // Assisted (staff-for-owner) sessions never refresh or touch the staff member's own login.
    if (isAssistedActive()) {
      toast.error("The owner session has expired. Start a new one from Create listing.");
      return result;
    }

    // Do NOT trigger reauth or window reload on login, register, verify-otp, or refresh endpoints
    const isAuthEndpoint =
      url.includes("/auth/login") ||
      url.includes("/auth/register") ||
      url.includes("/auth/signup") ||
      url.includes("/auth/send-signup-otp") ||
      url.includes("/auth/forgot-password") ||
      url.includes("/auth/reset-password") ||
      url.includes("/auth/verify-otp") ||
      url.includes("/auth/request-otp") ||
      url.includes("/auth/logout");

    if (isAuthEndpoint) {
      return result;
    }

    // don't retry refresh endpoint itself
    if (url.includes("/auth/refresh")) {
      clearTokens();
      if (typeof window !== "undefined") window.location.href = loginUrlForCurrentPage();
      return result;
    }
    if (!refreshPromise) {
      refreshPromise = refreshAccessToken();
    }
    const newToken = await refreshPromise;
    refreshPromise = null;
    if (newToken) {
      const retryArgs =
        typeof args === "string"
          ? {
              url: args,
              ...(newToken !== "cookie-valid" ? { headers: { authorization: `Bearer ${newToken}` } } : {}),
            }
          : {
              ...args,
              headers: {
                ...(args.headers || {}),
                ...(newToken !== "cookie-valid" ? { authorization: `Bearer ${newToken}` } : {}),
              },
            };
      result = await rawBaseQuery(retryArgs, api, extraOptions);
    } else {
      clearTokens();
      if (typeof window !== "undefined") {
        const method = (typeof args === "string" ? "GET" : args.method || "GET").toUpperCase();
        // A tap (view contact, enquiry...) with an expired session: sign in again in the popup, on this
        // page. Page loads still go to the login page.
        if (method !== "GET") {
          // Signed in in the popup: send the same request again, so the save / tap goes through.
          const onListingForm = isListingFormPath(window.location.pathname);
          const ok = await requestQuickSignup({ fallbackHref: loginUrlForCurrentPage(), ...(onListingForm ? { what: "your listing", purpose: "listing" as const } : {}) });
          if (ok) return baseQueryWithReauth(args, api, extraOptions);
        } else window.location.href = loginUrlForCurrentPage();
      }
    }
  }

  // Posting / paying from an unverified account (reason ACTION): verify in the popup, then send the
  // same request again, so "Publish" completes without a second tap.
  if (result?.error && result.error.status === 403 && typeof window !== "undefined") {
    const req = parseVerifyRequired(result.error.data);
    const method = (typeof args === "string" ? "GET" : args.method || "GET").toUpperCase();
    if (req?.reason === "ACTION" && method !== "GET") {
      if (await requestVerifyAccount(req)) return rawBaseQuery(args, api, extraOptions);
      return result;
    }
  }

  // Posting a listing without enough credits: buy them in the popup, then send the same request again, so the
  // listing is posted without a second tap.
  if (result?.error && result.error.status === 402 && typeof window !== "undefined" && isListingFormPath(window.location.pathname)) {
    const low = parseInsufficientCredits(result.error.data);
    const method = (typeof args === "string" ? "GET" : args.method || "GET").toUpperCase();
    if (low && method !== "GET") {
      if (!(await requestBuyCredits({ needed: low.needed, credits: low.credits, message: low.message, what: "post your listing" }))) return result;
      const retried = await rawBaseQuery(args, api, extraOptions);
      if (retried.error) toast.error(getApiErrorMessage(retried.error, "Your credits are added. Please press Post again."));
      return retried;
    }
  }

  // An unverified quick-signup account hit a limit: open the verify popup instead of an error toast.
  if (result?.error && (result.error.status === 403 || result.error.status === 402) && typeof window !== "undefined" && handleVerifyRequired(result.error.data)) {
    return result;
  }

  // Display toast popup for API mutation errors or server failures (deduplicated by message id)
  if (result?.error && typeof window !== "undefined") {
    const method = (typeof args === "string" ? "GET" : (args.method || "GET")).toUpperCase();
    const isMutation = ["POST", "PUT", "PATCH", "DELETE"].includes(method);
    const status = result.error.status;

    // Avoid popping up floating error toasts on silent background GET queries (such as 401 unauthenticated, 403 forbidden, or 404 not found)
    // Only display toast for user-initiated mutations, network fetch failures, or 500 server errors
    if (isMutation || status === 500 || status === "FETCH_ERROR") {
      const message = getApiErrorMessage(
        result.error,
        status === "FETCH_ERROR" ? "Network error. Please check your connection." : "Something went wrong. Please try again."
      );

      // Ignore cancellations: RTK Query aborts in-flight requests when their args change or the
      // component unmounts (e.g. switching country). Those surface as FETCH_ERROR "AbortError"
      // and must not show "Network error".
      const aborted =
        api.signal?.aborted ||
        (status === "FETCH_ERROR" && /abort/i.test(String((result.error as { error?: unknown }).error ?? "")));
      if (status !== "PARSING_ERROR" && !aborted && message) {
        toast.error(message, {
          id: message,
          duration: 3500,
        });
      }
    }
  }

  return result;
};
