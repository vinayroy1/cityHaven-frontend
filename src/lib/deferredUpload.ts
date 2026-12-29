"use client";

// Upload at publish: picking a photo doesn't upload it. The form gets a local preview URL (blob:) and the
// real upload is remembered here. When a save is sent (lib/api/baseQueryWithReauth, lib/api/query), any
// staged URLs in the request body are uploaded first and swapped for their public URLs. A visitor who
// leaves without saving leaves nothing behind in storage.

import { toast } from "sonner";
import { reportPhotoAdded, reportPhotoError } from "@/lib/listingFunnel";

type StagedUpload = () => Promise<string>;
/** Where a photo goes, so it can still be uploaded after a reload (lib/waitingListing keeps the file). */
export type StagedTarget = {
  fileName: string;
  contentType: string;
  category?: string;
  subFolder?: string;
  entityId?: number | string;
  /** Which presign endpoint; default the shared one. */
  endpoint?: "projects";
  /** The original file was staged: shrink it before uploading. */
  shrink?: boolean;
};
export type StagedPhoto = { url: string; file: Blob; target: StagedTarget };

const staged = new Map<string, StagedUpload>();
const files = new Map<string, StagedPhoto>();
const done = new Map<string, string>(); // blob URL -> public URL, so a retried save doesn't upload twice

export const isStagedUrl = (v: unknown): v is string =>
  typeof v === "string" && v.startsWith("blob:");

/** Keep `file` in the browser; returns a preview URL that `upload` replaces when the form is saved. */
export function stageUpload(file: Blob, upload: StagedUpload, target?: StagedTarget): string {
  const url = restageUpload(file, upload, target);
  if (file.type.startsWith("image/")) reportPhotoAdded();
  return url;
}

/** Same, for a photo picked before a reload: it was already counted when it was picked. */
export function restageUpload(file: Blob, upload: StagedUpload, target?: StagedTarget): string {
  const url = URL.createObjectURL(file);
  staged.set(url, upload);
  if (target) files.set(url, { url, file, target });
  return url;
}

/**
 * Wrap an uploader `(file, ...rest) => Promise<url>` so it stages instead of uploading now.
 * Same signature, so photo pickers don't change.
 */
export function deferUpload<A extends unknown[]>(
  upload: (file: File, ...rest: A) => Promise<string>,
) {
  return (file: File, ...rest: A): Promise<string> =>
    Promise.resolve(stageUpload(file, () => upload(file, ...rest)));
}

/** Copy of `value` with every text in it passed through `visit`. */
export function walk(value: unknown, visit: (s: string) => string): unknown {
  if (typeof value === "string") return visit(value);
  if (Array.isArray(value)) return value.map((v) => walk(v, visit));
  if (
    value &&
    typeof value === "object" &&
    Object.getPrototypeOf(value) === Object.prototype
  ) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) out[k] = walk(v, visit);
    return out;
  }
  return value;
}

/** Does this request body carry photos that still need uploading? */
export function hasStagedUploads(body: unknown): boolean {
  let found = false;
  walk(body, (s) => {
    if (isStagedUrl(s) && (staged.has(s) || done.has(s))) found = true;
    return s;
  });
  return found;
}

/** The photos in `value` that are still only in this browser. */
export function stagedPhotosIn(value: unknown): StagedPhoto[] {
  const found = new Map<string, StagedPhoto>();
  walk(value, (s) => {
    const f = isStagedUrl(s) && !done.has(s) ? files.get(s) : undefined;
    if (f) found.set(s, f);
    return s;
  });
  return [...found.values()];
}

/** `value` with the public URL of every photo that has been uploaded already. */
export const withUploadedUrls = <T,>(value: T): T => walk(value, (s) => done.get(s) ?? s) as T;

/** Upload every staged photo in `body` (3 at a time, with a progress toast) and return the body with public URLs. */
export async function uploadStagedInBody<T>(body: T): Promise<T> {
  const urls = new Set<string>();
  walk(body, (s) => {
    if (isStagedUrl(s) && staged.has(s) && !done.has(s)) urls.add(s);
    return s;
  });
  const list = [...urls];
  if (list.length) {
    const id = "staged-upload-progress";
    let n = 0;
    const show = () =>
      toast.loading(`Uploading photos ${n}/${list.length}…`, { id });
    show();
    try {
      for (let i = 0; i < list.length; i += 3) {
        await Promise.all(
          list.slice(i, i + 3).map(async (u) => {
            done.set(u, await staged.get(u)!());
            n += 1;
            show();
          }),
        );
      }
      toast.dismiss(id);
    } catch (e) {
      reportPhotoError("Some photos couldn't upload. Check your connection and try again.");
      toast.error(
        "Some photos couldn't upload. Check your connection and try again.",
        { id },
      );
      throw e;
    }
  }
  return walk(body, (s) => (isStagedUrl(s) ? (done.get(s) ?? s) : s)) as T;
}

/**
 * Drop preview URLs that no longer point anywhere (a restored draft after a reload): removed from
 * lists, blanked in single fields.
 */
export function dropDeadStagedUrls<T>(value: T): T {
  const dead = (s: unknown) => isStagedUrl(s) && !staged.has(s) && !done.has(s);
  const clean = (v: unknown): unknown => {
    if (Array.isArray(v)) {
      return v
        .filter(
          (x) =>
            !dead(x) &&
            !(
              x &&
              typeof x === "object" &&
              Object.values(x).some((y) => dead(y))
            ),
        )
        .map(clean);
    }
    if (
      v &&
      typeof v === "object" &&
      Object.getPrototypeOf(v) === Object.prototype
    ) {
      const out: Record<string, unknown> = {};
      for (const [k, x] of Object.entries(v)) out[k] = dead(x) ? "" : clean(x);
      return out;
    }
    return v;
  };
  return clean(value) as T;
}
