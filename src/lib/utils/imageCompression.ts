/**
 * Client-side image compression: THE gate every image passes before it is uploaded to R2.
 *
 * Built so it can never break an upload and never freeze or crash a phone:
 * - One image at a time, app-wide (a single queue), so memory peaks at one photo however many are picked.
 * - Work runs in a background Web Worker (OffscreenCanvas) so the page never freezes; browsers without
 *   it use the main-thread path.
 * - Photos are decoded straight at the target size when the header says they are larger, so a
 *   50-108 MP camera photo never sits in memory at full size.
 * - Every bitmap is released (close()) as soon as it has been drawn.
 * - Any failure, timeout or a result that is not smaller -> the original file is used. Nothing throws.
 *
 * Output: WebP (JPEG where the browser cannot encode WebP, e.g. Safari), max 1920px, quality 0.82.
 * GIF / SVG / non-images and files under 50 KB pass through unchanged.
 */

export interface CompressionOptions {
  /** Maximum width or height in pixels. Default 1920. */
  maxDimension?: number;
  /** Quality 0..1. Default 0.82. */
  quality?: number;
  /** Files under this many bytes are not touched. Default 50 KB. */
  thresholdBytes?: number;
  /** Preferred output. Default WebP, JPEG where WebP cannot be encoded. */
  preferredMimeType?: "image/webp" | "image/jpeg";
}

export interface CompressionResult {
  file: File;
  originalSize: number;
  compressedSize: number;
  savedBytes: number;
  savedPercentage: number;
  width: number;
  height: number;
  wasCompressed: boolean;
}

const DEFAULT_OPTIONS: Required<CompressionOptions> = {
  maxDimension: 1920,
  quality: 0.82,
  thresholdBytes: 50 * 1024, // 50 KB: smaller files gain almost nothing
  preferredMimeType: "image/webp",
};

/** Never re-encoded: animation (GIF) and vector (SVG) would be lost. */
const KEEP_AS_IS = /^image\/(gif|svg\+xml)$/i;
/** A stuck decode (corrupt file, odd format) gives up after this and uploads the original. */
const WORKER_TIMEOUT_MS = 30_000;
/** The worker is closed after this long without work, freeing its memory. */
const WORKER_IDLE_MS = 30_000;

/**
 * THE upload gate: call it before asking for the presigned URL (the URL is signed for the file's type).
 * Always resolves, never rejects.
 */
export async function gateImageForUpload(file: File, options?: CompressionOptions): Promise<File> {
  try {
    if (!file.type.startsWith("image/")) return file;
    return (await compressImageWithStats(file, options)).file;
  } catch {
    return file;
  }
}

export async function compressImage(file: File, options?: CompressionOptions): Promise<File> {
  return (await compressImageWithStats(file, options)).file;
}

/** Compresses one image and reports the savings. Never rejects: on any problem it returns the original. */
export function compressImageWithStats(file: File, customOptions?: CompressionOptions): Promise<CompressionResult> {
  const opts = { ...DEFAULT_OPTIONS, ...customOptions };
  return serial(async () => {
    try {
      return await compress(file, opts);
    } catch (err) {
      console.warn("Image compression skipped, uploading original:", err);
      return unchanged(file);
    }
  });
}

/** Compresses files one after another (never in parallel: memory) with progress. */
export async function compressImages(
  files: File[],
  options?: CompressionOptions,
  onProgress?: (completed: number, total: number) => void,
): Promise<CompressionResult[]> {
  const out: CompressionResult[] = [];
  for (const file of files) {
    out.push(await compressImageWithStats(file, options));
    try {
      onProgress?.(out.length, files.length);
    } catch {
      /* a progress callback must not stop the batch */
    }
  }
  return out;
}

/** Proportional size that fits inside maxDimension (never upscales). */
export function calculateTargetDimensions(srcWidth: number, srcHeight: number, maxDimension: number): { width: number; height: number } {
  if (srcWidth <= maxDimension && srcHeight <= maxDimension) return { width: srcWidth, height: srcHeight };
  const scale = maxDimension / Math.max(srcWidth, srcHeight);
  return { width: Math.max(1, Math.round(srcWidth * scale)), height: Math.max(1, Math.round(srcHeight * scale)) };
}

/* -------------------------------------------------------------------------- */
/* Pipeline                                                                    */
/* -------------------------------------------------------------------------- */

function unchanged(file: File, width = 0, height = 0): CompressionResult {
  return { file, originalSize: file.size, compressedSize: file.size, savedBytes: 0, savedPercentage: 0, width, height, wasCompressed: false };
}

/** App-wide queue: one image is decoded / encoded at a time. */
let queue: Promise<unknown> = Promise.resolve();
function serial<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task, task);
  queue = run.catch(() => undefined);
  return run;
}

type Encoded = { blob: Blob; width: number; height: number };

async function compress(file: File, opts: Required<CompressionOptions>): Promise<CompressionResult> {
  if (!file.type.startsWith("image/") || KEEP_AS_IS.test(file.type)) return unchanged(file);
  if (file.size <= opts.thresholdBytes) return unchanged(file);
  if (typeof window === "undefined" || typeof document === "undefined") return unchanged(file);

  const types = opts.preferredMimeType === "image/webp" ? ["image/webp", "image/jpeg"] : ["image/jpeg"];
  const encoded =
    (await encodeInWorker(file, opts.maxDimension, opts.quality, types)) ??
    (await encodeOnMainThread(file, opts.maxDimension, opts.quality, types));
  if (!encoded || !encoded.blob.size || encoded.blob.size >= file.size) return unchanged(file, encoded?.width, encoded?.height);

  const ext = encoded.blob.type === "image/webp" ? ".webp" : ".jpg";
  const base = file.name.replace(/\.[^/.]+$/, "") || "photo";
  const out = new File([encoded.blob], `${base}${ext}`, { type: encoded.blob.type, lastModified: Date.now() });
  const savedBytes = file.size - out.size;
  return {
    file: out,
    originalSize: file.size,
    compressedSize: out.size,
    savedBytes,
    savedPercentage: Math.round((savedBytes / file.size) * 100),
    width: encoded.width,
    height: encoded.height,
    wasCompressed: true,
  };
}

/* -------------------------------------------------------------------------- */
/* Background worker (OffscreenCanvas)                                         */
/* -------------------------------------------------------------------------- */

/**
 * Plain JS (not bundled, so no build tool can rewrite it). Reads the pixel size from the file header,
 * decodes straight at the target size, draws, releases the bitmap, encodes.
 */
const WORKER_SOURCE = `
"use strict";
const u16be = (b, i) => (b[i] << 8) | b[i + 1];
const u16le = (b, i) => b[i] | (b[i + 1] << 8);
const u24le = (b, i) => b[i] | (b[i + 1] << 8) | (b[i + 2] << 16);

async function headerSize(file) {
  const b = new Uint8Array(await file.slice(0, 512 * 1024).arrayBuffer());
  if (b.length > 24 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) {
    const dv = new DataView(b.buffer);
    return { w: dv.getUint32(16), h: dv.getUint32(20) };
  }
  if (b.length > 30 && b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45) {
    const fourcc = String.fromCharCode(b[12], b[13], b[14], b[15]);
    if (fourcc === "VP8 ") return { w: u16le(b, 26) & 0x3fff, h: u16le(b, 28) & 0x3fff };
    if (fourcc === "VP8L") return { w: 1 + (((b[22] & 0x3f) << 8) | b[21]), h: 1 + (((b[24] & 0x0f) << 10) | (b[23] << 2) | ((b[22] & 0xc0) >> 6)) };
    if (fourcc === "VP8X") return { w: 1 + u24le(b, 24), h: 1 + u24le(b, 27) };
    return null;
  }
  if (b.length > 4 && b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) return null;
      const m = b[i + 1];
      if (m === 0xff) { i++; continue; }
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { h: u16be(b, i + 5), w: u16be(b, i + 7) };
      if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { i += 2; continue; }
      i += 2 + u16be(b, i + 2);
    }
  }
  return null;
}

const fits = (bmp, max) => bmp.width <= max && bmp.height <= max;

async function decode(file, max) {
  let size = null;
  try { size = await headerSize(file); } catch (e) { size = null; }
  if (size && size.w > 0 && size.h > 0) {
    if (Math.max(size.w, size.h) <= max) return await createImageBitmap(file);
    // Decode straight at the target size. Camera EXIF rotation can swap the sides, so try the
    // header's long side first and check the result.
    const first = size.w >= size.h ? { resizeWidth: max } : { resizeHeight: max };
    const second = size.w >= size.h ? { resizeHeight: max } : { resizeWidth: max };
    for (const dim of [first, second]) {
      let bmp = null;
      try { bmp = await createImageBitmap(file, Object.assign({ resizeQuality: "high" }, dim)); } catch (e) { bmp = null; }
      if (bmp && fits(bmp, max)) return bmp;
      if (bmp) bmp.close();
    }
  }
  // Unknown header: full decode, then scale.
  const full = await createImageBitmap(file);
  if (fits(full, max)) return full;
  const s = max / Math.max(full.width, full.height);
  try {
    return await createImageBitmap(full, { resizeWidth: Math.max(1, Math.round(full.width * s)), resizeHeight: Math.max(1, Math.round(full.height * s)), resizeQuality: "high" });
  } finally {
    full.close();
  }
}

async function encode(file, max, quality, types) {
  const bmp = await decode(file, max);
  const w = bmp.width, h = bmp.height;
  try {
    for (const type of types) {
      const canvas = new OffscreenCanvas(w, h);
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;
      if (type === "image/jpeg") { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h); }
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(bmp, 0, 0, w, h);
      const blob = await canvas.convertToBlob({ type, quality });
      canvas.width = canvas.height = 0;
      if (blob && blob.type === type && blob.size > 0) return { blob, width: w, height: h };
    }
    return null;
  } finally {
    bmp.close();
  }
}

self.onmessage = async (e) => {
  const { id, file, max, quality, types } = e.data || {};
  try {
    self.postMessage({ id, result: await encode(file, max, quality, types) });
  } catch (err) {
    self.postMessage({ id, error: String((err && err.message) || err) });
  }
};
`;

let worker: Worker | null = null;
let workerUrl: string | null = null;
let workerDisabled = false;
let workerFailures = 0;
let idleTimer: ReturnType<typeof setTimeout> | null = null;
let nextJobId = 0;

function canUseWorker(): boolean {
  return (
    !workerDisabled &&
    typeof Worker !== "undefined" &&
    typeof OffscreenCanvas !== "undefined" &&
    typeof Blob !== "undefined" &&
    typeof URL !== "undefined" &&
    typeof URL.createObjectURL === "function"
  );
}

function closeWorker() {
  if (idleTimer) clearTimeout(idleTimer);
  idleTimer = null;
  try {
    worker?.terminate();
  } catch {
    /* already gone */
  }
  worker = null;
  if (workerUrl) {
    try {
      URL.revokeObjectURL(workerUrl);
    } catch {
      /* ignore */
    }
  }
  workerUrl = null;
}

function getWorker(): Worker | null {
  if (!canUseWorker()) return null;
  if (worker) return worker;
  try {
    workerUrl = URL.createObjectURL(new Blob([WORKER_SOURCE], { type: "text/javascript" }));
    worker = new Worker(workerUrl);
    return worker;
  } catch {
    workerDisabled = true; // e.g. a strict CSP: use the main-thread path from now on
    closeWorker();
    return null;
  }
}

/** null = the worker could not do it (unsupported, failed, timed out): the caller falls back. */
function encodeInWorker(file: File, max: number, quality: number, types: string[]): Promise<Encoded | null> {
  const w = getWorker();
  if (!w) return Promise.resolve(null);
  if (idleTimer) clearTimeout(idleTimer);
  idleTimer = null;
  const id = ++nextJobId;

  return new Promise<Encoded | null>((resolve) => {
    let settled = false;
    const finish = (value: Encoded | null, broken = false) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      w.removeEventListener("message", onMessage);
      w.removeEventListener("error", onError);
      if (broken) {
        // A crashed or hung worker is discarded; after two, stop using workers in this tab.
        if (worker === w) closeWorker();
        workerFailures += 1;
        if (workerFailures >= 2) workerDisabled = true;
      } else {
        idleTimer = setTimeout(closeWorker, WORKER_IDLE_MS);
      }
      resolve(value);
    };
    const onMessage = (e: MessageEvent) => {
      const data = e.data as { id?: number; result?: Encoded | null; error?: string } | undefined;
      if (!data || data.id !== id) return;
      if (data.error) return finish(null); // this image only (e.g. HEIC on Chrome); the worker is fine
      const r = data.result;
      finish(r && r.blob instanceof Blob ? r : null);
    };
    const onError = () => finish(null, true);
    const timer = setTimeout(() => finish(null, true), WORKER_TIMEOUT_MS);
    w.addEventListener("message", onMessage);
    w.addEventListener("error", onError);
    try {
      w.postMessage({ id, file, max, quality, types });
    } catch {
      finish(null, true);
    }
  });
}

/* -------------------------------------------------------------------------- */
/* Main-thread fallback (no OffscreenCanvas in workers, or the worker failed)  */
/* -------------------------------------------------------------------------- */

async function encodeOnMainThread(file: File, max: number, quality: number, types: string[]): Promise<Encoded | null> {
  let source: Drawable | null = null;
  let canvas: HTMLCanvasElement | null = null;
  try {
    source = await openScaled(file, max);
    if (!source) return null;
    const natW = "naturalWidth" in source ? source.naturalWidth || source.width : source.width;
    const natH = "naturalHeight" in source ? source.naturalHeight || source.height : source.height;
    if (!natW || !natH) return null;
    const { width, height } = calculateTargetDimensions(natW, natH, max);
    canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    for (const type of types) {
      ctx.clearRect(0, 0, width, height);
      if (type === "image/jpeg") {
        ctx.fillStyle = "#fff"; // JPEG has no alpha: transparent PNG areas would turn black
        ctx.fillRect(0, 0, width, height);
      }
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(source, 0, 0, width, height);
      const c = canvas;
      const blob = await new Promise<Blob | null>((resolve) => {
        try {
          c.toBlob((b) => resolve(b), type, quality);
        } catch {
          resolve(null);
        }
      });
      // Browsers that cannot encode a type silently return PNG: only accept what was asked for.
      if (blob && blob.type === type && blob.size > 0) return { blob, width, height };
    }
    return null;
  } catch {
    return null;
  } finally {
    if (source && "close" in source && typeof source.close === "function") source.close();
    if (canvas) canvas.width = canvas.height = 0; // free the canvas memory now
  }
}

type Drawable = ImageBitmap | HTMLImageElement;

/** Decoded image already at (or near) the target size; the full-size bitmap is released at once. */
async function openScaled(file: File, max: number): Promise<Drawable | null> {
  if (typeof createImageBitmap === "function") {
    let full: ImageBitmap | null = null;
    try {
      full = await createImageBitmap(file);
      const t = calculateTargetDimensions(full.width, full.height, max);
      if (t.width === full.width && t.height === full.height) {
        const keep = full;
        full = null;
        return keep;
      }
      try {
        return await createImageBitmap(full, { resizeWidth: t.width, resizeHeight: t.height, resizeQuality: "high" });
      } catch {
        const keep = full; // resize options unsupported: the canvas scales it
        full = null;
        return keep;
      }
    } catch {
      /* fall through to <img> */
    } finally {
      full?.close();
    }
  }
  return loadImageElement(file);
}

function loadImageElement(file: File): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    let url = "";
    try {
      url = URL.createObjectURL(file);
    } catch {
      return resolve(null);
    }
    const img = new Image();
    const done = (ok: boolean) => {
      URL.revokeObjectURL(url);
      resolve(ok ? img : null);
    };
    img.onload = () => done(true);
    img.onerror = () => done(false);
    img.src = url;
  });
}
