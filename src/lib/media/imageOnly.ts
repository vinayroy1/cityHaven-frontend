import { toast } from "sonner";
import { isVideoUrl } from "./isVideoUrl";

/** `accept` for photo pickers. Only a hint (some Android pickers and drag-drop ignore it), so also filter with imagesOnly(). */
export const IMAGE_ACCEPT = "image/jpeg,image/png,image/webp,image/heic,image/heif,image/avif";

/** Photo, judged by MIME type, or by extension when the browser gives no type (some Android pickers). */
export function isImageFile(file: File): boolean {
  if (file.type) return file.type.startsWith("image/");
  return /\.(jpe?g|png|webp|heic|heif|avif|gif)$/i.test(file.name) && !isVideoUrl(file.name);
}

/**
 * Keep only photos; tells the user once if videos or other files were skipped.
 * Use in every photo picker's onChange / onDrop: `const files = imagesOnly(e.target.files); if (!files.length) return;`
 */
export function imagesOnly(list: FileList | File[] | null | undefined): File[] {
  const all = Array.from(list ?? []);
  const images = all.filter(isImageFile);
  const skipped = all.length - images.length;
  if (skipped > 0) {
    const hasVideo = all.some((f) => !isImageFile(f) && (f.type.startsWith("video/") || isVideoUrl(f.name)));
    toast.error(
      hasVideo
        ? `Videos can't be added here — only photos (JPG, PNG, WEBP).${images.length ? ` ${images.length} photo${images.length > 1 ? "s" : ""} added.` : ""}`
        : `Only photos (JPG, PNG, WEBP) can be added here.${images.length ? ` ${skipped} file${skipped > 1 ? "s" : ""} skipped.` : ""}`,
    );
  }
  return images;
}
