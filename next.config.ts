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
      // Old / misspelt city names on listing landing pages go to the one canonical city slug.
      ...Object.entries({
        bangalore: "bengaluru", banglore: "bengaluru", gurgaon: "gurugram", bombay: "mumbai", calcutta: "kolkata", madras: "chennai",
        vizag: "visakhapatnam", mysore: "mysuru", trivandrum: "thiruvananthapuram",
        baroda: "vadodara", cochin: "kochi",
        // Second copies of the same city, removed from the lists.
        "birmingham-west-midlands": "birmingham-england", "bristol-south-west-england": "bristol-england",
        "edinburgh-midlothian-scotland": "edinburgh-scotland", "leeds-west-yorkshire": "leeds-england",
        "london-greater-london": "london-england", "manchester-greater-manchester": "manchester-england",
        "redford-duplicate-of-https-www-geonames-org-5006917-redford-html-mi": "redford-mi",
      }).flatMap(([from, to]) => [{
        source: `/flatmates/post/${from}/:rest*`,
        destination: `/flatmates/post/${to}/:rest*`,
        permanent: true,
      }, {
        source: `/:section(post-property-free|sell-property-online|rent-out-flat|rent-out-house|list-1rk-studio|list-builder-floor|list-commercial-property|list-coworking-space|list-farmhouse|list-industrial-property|list-office-space|list-pg-hostel|list-plot-for-sale|list-shop-for-rent|list-warehouse-godown|list-architect-naksha-business|list-interior-business|list-your-hotel|list-construction-company|list-pandit-services|become-property-advisor|post-project)/${from}/:rest*`,
        destination: `/:section/${to}/:rest*`,
        permanent: true,
      }]),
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
        // Public HTML / RSC: Cloudflare keeps a copy for 5 minutes only, so a first visit (and Googlebot) skips the
        // ~3s origin render. Short on purpose: an edge copy can't be expired by /api/revalidate, so a stale page (new
        // or edited listing) lasts at most 5 min; Jenkins purges the whole zone after every deploy.
        // Needs a Cloudflare Cache Rule marking HTML eligible for cache. Cloudflare honours this header over
        // Cache-Control. Static assets (/_next/static, /_next/image, files with an extension) are not matched here.
        source: "/((?!_next/static|_next/image|.*\\.[a-zA-Z0-9]{2,5}$).*)",
        headers: [{ key: "Cloudflare-CDN-Cache-Control", value: "max-age=300" }],
      },
      {
        // "List with Awasio" landing pages (and their city pages): content comes from code (constants/listingSeo,
        // propertyListingPages), so it only changes on deploy, and Jenkins purges Cloudflare after every deploy.
        source:
          "/:page(post-property-free|rent-out-flat|rent-out-house|sell-property-online|post-project|become-property-advisor|list-[a-z0-9-]+)/:city*",
        headers: [{ key: "Cloudflare-CDN-Cache-Control", value: "max-age=86400" }],
      },
      {
        source: "/flatmates/post",
        headers: [{ key: "Cloudflare-CDN-Cache-Control", value: "max-age=86400" }],
      },
      {
        // Private, per-user or cookie-dependent routes are never cached at the edge (last matching rule wins).
        source:
          "/:section(api|admin|dashboard|auth|login|signup|payment|claim|favorites|nearby|sentry-example-page)/:path*",
        headers: [{ key: "Cloudflare-CDN-Cache-Control", value: "no-store" }],
      },
      // Sitemaps: 1 day at Cloudflare. They only change with a deploy (new cities, localities, pages), and
      // Jenkins purges the whole zone after every deploy. nginx rewrites their Cache-Control (1h for browsers)
      // but passes this header through. After the no-store rule on purpose: /nearby/sitemap*.xml must win.
      ...["/:file(sitemap\\.xml|sitemap_index\\.xml)", "/sitemaps/:file*", "/nearby/sitemap.xml", "/nearby/sitemaps/:file*"].map(
        (source) => ({ source, headers: [{ key: "Cloudflare-CDN-Cache-Control", value: "max-age=86400" }] }),
      ),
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
