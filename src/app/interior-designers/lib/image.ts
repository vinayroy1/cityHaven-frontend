/**
 * Hosts configured in next.config `images.remotePatterns`. Anything else is
 * rendered unoptimized so next/image never throws on an unknown host.
 * SVG is excluded (ui-avatars.com serves only SVG): the optimizer rejects it with a 400.
 */
const OPTIMIZABLE_HOST = /(^|\.)r2\.dev$|^img\.awasio\.com$|^images\.unsplash\.com$/i;

export function isOptimizableImage(src?: string | null): boolean {
  if (!src) return false;
  if (src.startsWith("/") && !src.startsWith("//")) return true;
  try {
    const { hostname, pathname } = new URL(src);
    return OPTIMIZABLE_HOST.test(hostname) && !/\.svg$/i.test(pathname);
  } catch {
    return false;
  }
}
