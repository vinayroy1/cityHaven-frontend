import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";

const nextConfig: NextConfig = {
  output: "standalone",
  // Max time caches (Cloudflare, browsers) may serve a stale ISR page while refreshing it.
  // Next's default is 1 year, which let Cloudflare keep serving pre-deploy HTML for a long time.
  expireTime: 3600,
  turbopack: {
    root: __dirname,
  },
  // The app does not depend on compiler-specific semantics. Enabling the React
  // Compiler transforms every component and substantially increases CI time.
  reactCompiler: false,
  // experimental.inlineCss was tried and removed: the full Tailwind stylesheet (~406 KB raw)
  // inlined into every page made first paint slower in Lighthouse (1.1s → 1.3s mobile).
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**.r2.dev",
      },
      {
        protocol: "https",
        hostname: "pub-47ad872a9b3848e190cdf10b7ad7a298.r2.dev",
      },
      {
        protocol: "https",
        hostname: "img.awasio.com",
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "ui-avatars.com",
      },
    ],
    formats: ["image/webp"],
    minimumCacheTTL: 86400,
  },
  async redirects() {
    return [
      // Listing forms live on their landing pages (form on top, search copy below): one URL per type.
      { source: "/stays/post", destination: "/list-your-hotel", permanent: true },
      { source: "/construction-companies/post", destination: "/list-construction-company", permanent: true },
      { source: "/architects/post", destination: "/list-architect-naksha-business", permanent: true },
      { source: "/pandit-vastu/post", destination: "/list-pandit-services", permanent: true },
      { source: "/interior-designers/post", destination: "/list-interior-business", permanent: true },
      {
        // Locality guide city pages moved from /nearby/city/{city} to /nearby/{city}.
        source: "/nearby/city/:city",
        destination: "/nearby/:city",
        permanent: true,
      },
      {
        // Post-property page moved to a keyword URL. Query (?id=, ?duplicateOf=, ?orgId=) is passed through.
        source: "/propertyListing",
        destination: "/post-property-free",
        permanent: true,
      },
      {
        source: "/propertylisting",
        destination: "/post-property-free",
        permanent: true,
      },
      {
        source: "/post-property",
        destination: "/post-property-free",
        permanent: true,
      },
      {
        source: "/homePage",
        destination: "/",
        permanent: true,
      },
      {
        source: "/flatmates",
        destination: "/flatmate",
        permanent: true,
      },
    ];
  },
  async rewrites() {
    return [
      {
        source: "/r2-cdn/:path*",
        destination: "https://pub-47ad872a9b3848e190cdf10b7ad7a298.r2.dev/:path*",
      },
    ];
  },
  async headers() {
    return [
      {
        // HTML / RSC / API responses: Cloudflare must not cache them. The origin's ISR cache already serves them fast
        // and is expired on writes (/api/revalidate); an edge copy kept serving stale pages (e.g. a listing built empty
        // during a deploy, or a new listing) for up to an hour. Cloudflare honours this header over Cache-Control.
        // Static assets (/_next/static, /_next/image, files with an extension) stay cached at the edge.
        source: "/((?!_next/static|_next/image|.*\\.[a-zA-Z0-9]{2,5}$).*)",
        headers: [{ key: "Cloudflare-CDN-Cache-Control", value: "no-store" }],
      },
      {
        source: "/:path*",
        headers: [
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "X-Frame-Options",
            value: "SAMEORIGIN",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Cross-Origin-Opener-Policy",
            value: "same-origin-allow-popups",
          },
        ],
      },
    ];
  },
};

export default withSentryConfig(nextConfig, {
  // For all available options, see:
  // https://www.npmjs.com/package/@sentry/webpack-plugin#options

  org: "vinay-mp",

  project: "awasio-frontend",

  // Only print logs for uploading source maps in CI
  silent: !process.env.CI,

  // For all available options, see:
  // https://docs.sentry.io/platforms/javascript/guides/nextjs/manual-setup/

  // Upload a larger set of source maps for prettier stack traces (increases build time)
  // Wider source-map uploads add substantial work and network transfer to
  // every production build. Opt in only for a dedicated diagnostic build.
  widenClientFileUpload: process.env.SENTRY_WIDEN_SOURCE_MAPS === "true",

  // Route browser requests to Sentry through a Next.js rewrite to circumvent ad-blockers.
  // This can increase your server load as well as your hosting bill.
  // Note: Check that the configured route will not match with your Next.js middleware, otherwise reporting of client-
  // side errors will fail.
  tunnelRoute: "/monitoring",

  webpack: {
    // Enables automatic instrumentation of Vercel Cron Monitors. (Does not yet work with App Router route handlers.)
    // See the following for more information:
    // https://docs.sentry.io/product/crons/
    // https://vercel.com/docs/cron-jobs
    automaticVercelMonitors: true,

    // Tree-shaking options for reducing bundle size
    treeshake: {
      // Automatically tree-shake Sentry logger statements to reduce bundle size
      removeDebugLogging: true,
      // Replay records no iframes or shadow DOM in this app.
      excludeReplayIframe: true,
      excludeReplayShadowDOM: true,
    },
  },
});
