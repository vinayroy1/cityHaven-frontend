"use client";

// Posting a finished listing when the account (or its email code) is still missing: used by every listing form.
//   signUpToPost       - keeps the form in this browser, opens the signup / code popup, true when it can be posted
//   useWaitingListing  - on opening the form: brings a kept listing back and carries on with posting it
//   listingPosted      - the server has it: forget the copy
// Storage and rules: ./store.

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { API_ENDPOINTS } from "@/constants/api-endpoints";
import { clearListingDrafts } from "@/lib/auth/listingDrafts";
import { dropDeadStagedUrls, restageUpload, stagedPhotosIn, walk, withUploadedUrls, type StagedPhoto } from "@/lib/deferredUpload";
import { reportFieldProblem, type ListingFormKind } from "@/lib/listingFunnel";
import { needsAccountToPost, requestListingSignup, type QuickSignupRequest } from "@/lib/quickSignup";
import { forgetWaitingListing, isStillWaiting, keepListing, postingFailed, readListing, takeToPost, waitingListing } from "./store";

/** The kept listing this page's form is showing. */
let current: string | null = null;
let saving: Promise<boolean> = Promise.resolve(false);

function sayOtherTab() {
  const message = "Your listing is already being posted from your other tab.";
  toast.info(message);
  reportFieldProblem("listing_other_tab", message);
}

function keep(id: string, form: ListingFormKind, values: unknown) {
  // Plain data only, and photos that are uploaded already by their public address.
  const clean = JSON.parse(JSON.stringify(withUploadedUrls(values))) as unknown;
  saving = saving.catch(() => false).then(() => keepListing(id, form, clean, stagedPhotosIn(clean)));
  return saving;
}

/** The form is complete and `needsAccountToPost()`. Resolves true when the caller should post now. */
export async function signUpToPost(
  form: ListingFormKind,
  values: unknown,
  opts: { what?: string; fallbackHref: string; prefill?: QuickSignupRequest["prefill"] },
): Promise<boolean> {
  const id = current ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  current = id;
  const kept = keep(id, form, values); // not awaited: the popup opens at once
  if (!(await requestListingSignup(opts.what ?? "your listing", opts.fallbackHref, opts.prefill, true))) return false;
  if (!(await kept) || (await takeToPost(id))) return true;
  sayOtherTab();
  return false;
}

/** Call once the listing exists on the server. */
export function listingPosted() {
  if (!current) return;
  if (isStillWaiting(current)) void forgetWaitingListing();
  current = null;
}

async function uploadKept({ file, target }: StagedPhoto): Promise<string> {
  const [{ apiFetch }, { gateImageForUpload }] = await Promise.all([import("@/lib/api/query"), import("@/lib/utils/imageCompression")]);
  const { endpoint, shrink, fileName, contentType, ...where } = target;
  const body = shrink ? await gateImageForUpload(new File([file], fileName, { type: contentType })) : file;
  const type = shrink ? body.type : contentType;
  const signed = await apiFetch<{ uploadUrl: string; publicUrl: string }>({
    url: endpoint === "projects" ? API_ENDPOINTS.projects.presignMediaUpload : API_ENDPOINTS.propertyListing.presignMediaUpload,
    init: { method: "POST", body: JSON.stringify({ fileName: shrink ? (body as File).name : fileName, contentType: type, ...where }) },
  });
  const res = await fetch(signed.uploadUrl, { method: "PUT", headers: { "Content-Type": type }, body });
  if (!res.ok) throw new Error("Upload failed. Please try again.");
  return signed.publicUrl;
}

/** Kept values with a new preview (and upload) for every kept photo. */
function revive(values: unknown, photos: StagedPhoto[]): unknown {
  const fresh = new Map(photos.map((p) => [p.url, restageUpload(p.file, () => uploadKept(p), p.target)]));
  return dropDeadStagedUrls(walk(values, (s) => fresh.get(s) ?? s));
}

async function startOver() {
  await forgetWaitingListing();
  clearListingDrafts();
  window.location.reload();
}

/**
 * On opening form `form`, a listing kept by signUpToPost is put back with `restore`. If its owner has signed up,
 * `post` (the form's own Post button) runs next: it asks for the code when that is still missing, then posts.
 * `enabled`: new listings by the public only, and once the form is ready to be filled.
 */
export function useWaitingListing<T>(
  form: ListingFormKind,
  { enabled, values, restore, post }: { enabled: boolean; values: T; restore: (values: T) => void; post: () => void },
) {
  const [postNow, setPostNow] = useState(false);
  const started = useRef(false);
  const mounted = useRef(false);
  const latest = useRef({ restore, post });
  useEffect(() => {
    latest.current = { restore, post };
  });

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      current = null;
      void postingFailed(); // nothing to do once it is posted
    };
  }, []);

  useEffect(() => {
    if (!enabled || started.current) return;
    started.current = true;
    void (async () => {
      const mark = waitingListing();
      if (mark?.form !== form) return;
      const kept = await readListing(mark.id);
      if (!kept) return void forgetWaitingListing(); // the browser dropped the data
      if (!mounted.current || current) return;
      let auto = Boolean(mark.userId) && kept.state === "free";
      // No code needed any more: signUpToPost won't run, so take it here.
      const lost = auto && !needsAccountToPost() && !(await takeToPost(mark.id, true));
      if (lost || kept.state === "posting") return sayOtherTab();
      if (!mounted.current) return;
      auto = auto && isStillWaiting(mark.id);
      current = mark.id;
      latest.current.restore(revive(kept.values, kept.photos) as T);
      toast.success("We kept your listing.", {
        description: auto && needsAccountToPost() ? "Enter the code from your email and it is posted." : kept.state === "tried" ? "It may not have been posted. Check it and post it again." : undefined,
        action: { label: "Start over", onClick: () => void startOver() },
        duration: 8000,
      });
      if (auto) setPostNow(true);
    })();
  }, [enabled, form]);

  // Its own render: `post` must see the restored values.
  useEffect(() => {
    if (!postNow) return;
    const t = setTimeout(() => {
      setPostNow(false);
      latest.current.post();
    }, 400);
    return () => clearTimeout(t);
  }, [postNow]);

  // Edits made after the popup was closed are kept too.
  const json = enabled && current ? JSON.stringify(values) : "";
  useEffect(() => {
    if (!json) return;
    const id = current;
    const t = setTimeout(() => {
      if (id && id === current && isStillWaiting(id)) void keep(id, form, JSON.parse(json));
    }, 800);
    return () => clearTimeout(t);
  }, [json, form]);
}
