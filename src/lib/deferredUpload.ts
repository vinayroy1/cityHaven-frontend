"use client";

// Upload at publish: picking a photo doesn't upload it. The form gets a local preview URL (blob:) and the
// real upload is remembered here. When a save is sent (lib/api/baseQueryWithReauth, lib/api/query), any
// staged URLs in the request body are uploaded first and swapped for their public URLs. A visitor who
// leaves without saving leaves nothing behind in storage.

import { toast } from "sonner";
import { reportPhotoAdded, reportPhotoError } from "@/lib/listingFunnel";

type StagedUpload = () => Promise<string>;
const staged = new Map<string, StagedUpload>();
const done = new Map<string, string>(); // blob URL -> public URL, so a retried save doesn't upload twice

export const isStagedUrl = (v: unknown): v is string =>
  typeof v === "string" && v.startsWith("blob:");

/** Keep `file` in the browser; returns a preview URL that `upload` replaces when the form is saved. */
export function stageUpload(file: Blob, upload: StagedUpload): string {
  const url = URL.createObjectURL(file);
  staged.set(url, upload);
  if (file.type.startsWith("image/")) reportPhotoAdded();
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

function walk(value: unknown, visit: (s: string) => string): unknown {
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
