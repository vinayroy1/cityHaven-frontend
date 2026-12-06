"use client";

import { useCallback } from "react";
import { signupRedirectPath } from "@/lib/signupRedirect";
import { isCreditGateError, requestQuickSignup } from "@/lib/quickSignup";
import { projectDetailPath } from "@/app/new-projects/lib/projectUrls";
import { usePathname } from "next/navigation";
import { toast } from "sonner";
import { APP_CONFIG } from "@/constants/app-config";
import type { ProjectListing } from "@/types/project.types";
import { useRequestProjectCallbackMutation, useRevealProjectContactMutation } from "./api";

/** salesPhone = primary; salesPhones = extra numbers (site office, NRI desk, ...). One email. */
export type ProjectContact = { salesPhone: string; salesPhones: string[]; salesEmail: string };

/** Primary first, then the extras. */
export function allSalesPhones(c: { salesPhone?: string | null; salesPhones?: string[] | null } | null | undefined): string[] {
  if (!c) return [];
  return [c.salesPhone || "", ...(c.salesPhones || [])].filter(Boolean);
}

/** True when the project has a sales contact to show (hidden in public responses, so check the flags too). */
export function projectHasContact(p: Pick<ProjectListing, "salesPhone" | "salesEmail" | "hasSalesPhone" | "hasSalesEmail">) {
  return Boolean(p.hasSalesPhone || p.hasSalesEmail || p.salesPhone || p.salesEmail);
}

/**
 * Sales desk contact behind login, like interiors and property owner contacts: logged-out visitors go to
 * signup (signupRedirectPath, which links to login); logged-in ones get the number from POST /projects/:id/contact.
 */
export function useProjectContact() {
  const pathname = usePathname();
  const [trigger, { isLoading }] = useRevealProjectContactMutation();

  const reveal = useCallback(
    async (project: Pick<ProjectListing, "id" | "slug" | "countryCode">): Promise<ProjectContact | null> => {
      const token = typeof window !== "undefined" ? window.localStorage.getItem(APP_CONFIG.AUTH.TOKEN_KEY) : null;
      // Signed-out: sign up in a popup here, then carry on (full signup page only as a fallback).
      if (
        !token &&
        !(await requestQuickSignup({
          what: "the builder's contact",
          fallbackHref: project.slug
            ? signupRedirectPath(projectDetailPath(project), { autoReveal: true })
            : signupRedirectPath(pathname || "/new-projects"),
        }))
      ) {
        return null;
      }
      try {
        const data = await trigger(project.id).unwrap();
        return { salesPhone: data.salesPhone || "", salesPhones: data.salesPhones || [], salesEmail: data.salesEmail || "" };
      } catch (err) {
        const status = (err as { status?: number })?.status;
        // 403 VERIFY_REQUIRED opens the verify popup (baseQueryWithReauth), no toast needed.
        if (status !== 401 && !isCreditGateError((err as { data?: unknown })?.data)) {
          toast.error((err as { data?: { message?: string } })?.data?.message || "Couldn't load the contact. Please try again.");
        }
        return null;
      }
    },
    [pathname, trigger],
  );

  return { reveal, loading: isLoading };
}

/**
 * "Get price & callback" on every project (no number, or a wrong / unanswered one). Signed-out visitors sign up in the quick popup (mobile number),
 * then the request is saved as a ProjectInquiry lead the builder sees once they claim the project.
 */
export function useProjectCallback() {
  const pathname = usePathname();
  const [trigger, { isLoading }] = useRequestProjectCallbackMutation();

  const request = useCallback(
    async (project: Pick<ProjectListing, "id" | "slug" | "countryCode">): Promise<boolean> => {
      const token = typeof window !== "undefined" ? window.localStorage.getItem(APP_CONFIG.AUTH.TOKEN_KEY) : null;
      if (
        !token &&
        !(await requestQuickSignup({
          what: "the price",
          fallbackHref: project.slug ? signupRedirectPath(projectDetailPath(project)) : signupRedirectPath(pathname || "/new-projects"),
        }))
      ) {
        return false;
      }
      try {
        await trigger(project.id).unwrap();
        toast.success("Request sent. You'll get the price and a callback on your mobile.");
        return true;
      } catch (err) {
        const status = (err as { status?: number })?.status;
        if (status !== 401) {
          toast.error((err as { data?: { message?: string } })?.data?.message || "Couldn't send the request. Please try again.");
        }
        return false;
      }
    },
    [pathname, trigger],
  );

  return { request, loading: isLoading };
}
