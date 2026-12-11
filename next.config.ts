import type { NextConfig } from 'next'

// 'unsafe-eval' is only required by the dev HMR / React Refresh runtime — it must
// never reach production, where it would let an injected string become executable
// code. 'unsafe-inline' is still required for Next's inline bootstrap, next-themes'
// anti-flash script, and the JSON-LD blocks; migrating to a nonce-based CSP (which
// removes 'unsafe-inline') is the recommended follow-up and needs browser verification.
const scriptSrc =
  process.env.NODE_ENV === 'production'
    ? "script-src 'self' 'unsafe-inline'"
    : "script-src 'self' 'unsafe-inline' 'unsafe-eval'"

// Existing test-only image allowance: explicit switch and exact loopback URL.
// Never accept arbitrary schemes/credentials, even in a test configuration.
const localStorage = (() => {
  if (process.env.NEXT_IMAGE_ALLOW_LOCAL_STORAGE !== '1') return null
  try {
    const url = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? '')
    return url.protocol === 'http:' && !url.username && !url.password &&
      ['127.0.0.1', 'localhost'].includes(url.hostname) ? url : null
  } catch {
    return null
  }
})()
// Direct Tiptap figures also need to render against the local emulator. Keep
// production CSP unchanged; allow only this exact origin with both test flags.
const localImageSource = process.env.TEST_HARNESS === '1' && localStorage
  ? ` ${localStorage.origin}`
  : ''

const securityHeaders = [
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  {
    key: 'Content-Security-Policy',
    value: [
      "default-src 'self'",
      scriptSrc,
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com",
      `img-src 'self' data: blob: https:${localImageSource}`,
      "connect-src 'self' https:",
      "media-src 'self'",
      // Frames this site may EMBED: only Google Forms, for the Pot Noodle Index
      // form (https://docs.google.com/forms/...). Without this, frames
      // fall back to default-src 'self'. frame-ancestors below is unrelated: it still
      // forbids any other site from embedding The Consilium.
      "frame-src 'self' https://docs.google.com",
      "frame-ancestors 'none'",
    ].join('; '),
  },
]

const nextConfig: NextConfig = {
  // Next adds generated type directories to the selected tsconfig during builds.
  // Keep isolated builds from editing the shared development configuration.
  ...(process.env.E2E_ISOLATED === '1' && process.env.NEXT_DIST_DIR
    ? { typescript: { tsconfigPath: `${process.env.NEXT_DIST_DIR}.tsconfig.json` } }
    : {}),
  // The isolated E2E stack builds into its own directory so a build made with
  // production env values (which Next inlines for NEXT_PUBLIC_*) can never be
  // served by the test launcher, and the test build never clobbers `next dev`.
  ...(process.env.NEXT_DIST_DIR ? { distDir: process.env.NEXT_DIST_DIR } : {}),
  images: {
    dangerouslyAllowLocalIP: localStorage !== null,
    // Vercel bills a transformation and a cache write for every new variant AND every time a
    // cached one expires. Uploads never overwrite a file (each gets a new name), so an optimised
    // copy can be kept for 31 days instead of the 4 hour default. To drop a cached copy sooner:
    // `vercel cache invalidate --srcimg <url>`.
    minimumCacheTTL: 2678400,
    // Every width listed here is another variant each picture can be billed for. These nine cover
    // the layouts: small ones for thumbnails and avatars, large ones for cards and banners.
    deviceSizes: [640, 828, 1200, 1920, 2560],
    imageSizes: [64, 128, 256, 384],
    // Restrict server-side image fetches to Supabase Storage (where uploads live)
    // instead of any https host, closing the /_next/image SSRF + optimizer-DoS
    // surface. If cover images are ever served from another host, add it here.
    // Allowlist of hosts the /_next/image optimizer may fetch from. Keep this in
    // sync with the image hosts editors actually use for cover images and in-body
    // figures — a host NOT listed here returns 400 from the optimizer and the
    // image silently fails to render. Current usage (verified against the live DB):
    //   *.supabase.co            — uploaded cover/figure images (public Storage buckets only)
    //   images.unsplash.com      — externally-sourced cover/figure images
    //   lh3.googleusercontent.com — Google OAuth profile avatars
    // If an editor needs a new external host, add it here (a specific hostname,
    // never '**', which would re-open the optimizer SSRF/DoS surface).
    // (The same hosts are listed in src/lib/coverImageSource.ts, which decides in the browser
    // whether a cover may go through the optimiser; a unit test keeps the two lists equal.)
    remotePatterns: [
      { protocol: 'https', hostname: '*.supabase.co', pathname: '/storage/v1/object/public/**' },
      { protocol: 'https', hostname: 'images.unsplash.com' },
      { protocol: 'https', hostname: 'lh3.googleusercontent.com' },
      ...(localStorage
        ? [{ protocol: 'http' as const, hostname: localStorage.hostname, port: localStorage.port }]
        : []),
    ],
  },
  // sharp's .node binary loads libvips through an rpath (dlopen), which the file
  // tracer cannot see: without this the function ships the .node but not
  // libvips-cpp.so, and /api/upload dies with ERR_DLOPEN_FAILED on Vercel.
  // Narrow glob: only the libvips package installed for the build platform.
  outputFileTracingIncludes: {
    '/api/upload': ['./node_modules/@img/sharp-libvips-*/lib/**/*'],
  },
  // npm installs sharp's WebAssembly build (@img/sharp-wasm32, ~9 MB, no CPU restriction in the
  // lockfile) on every platform, and the tracer copies it next to the native build. It only
  // loads if the native binding fails, which scripts/verify-sharp-runtime.mjs already treats as a
  // broken package, so it is dead weight in every deployment. Vercel stores each deployment's
  // function bundles (Functions Storage), so it was paid for once per retained deployment.
  // scripts/verify-sharp-trace.mjs fails the build if it is traced again.
  outputFileTracingExcludes: {
    '/api/upload': ['./node_modules/@img/sharp-wasm32/**/*'],
  },
  experimental: {
    // Every isolated run starts fresh. Avoid cache flush/compaction stalls in
    // this workspace's dev server; ordinary development keeps Next's default.
    ...(process.env.E2E_ISOLATED === '1' ? { turbopackFileSystemCacheForDev: false } : {}),
  },
  async rewrites() {
    // Testing-mode builds render the CDN-cached routes per request through their twins in
    // src/app/testing-dynamic (the root layout reads the session there, which a cached route cannot).
    const prefix = process.env.TESTING_MODE_ENABLED === '1' ? '/testing-dynamic' : ''
    return {
      // The homepage is rendered by src/app/(home)/home-section/[category]: the "All" view at / as the
      // reserved segment `_`, and each category tab (/?category=<slug>) as its slug. One route with a
      // path parameter, so every view is cached at the CDN (ISR) and rendered on its first request,
      // never at build time (preview builds have no database). A page that reads searchParams would
      // be rendered for every request instead. A rewrite is applied by Vercel's routing before any
      // function runs, and the visitor's URL is unchanged. An empty ?category= keeps the "All" view,
      // as before. Pinned by tests/unit/public-page-caching.test.ts.
      beforeFiles: [
        {
          source: '/',
          has: [{ type: 'query' as const, key: 'category', value: '(?<category>.+)' }],
          destination: `${prefix}/home-section/:category`,
        },
        { source: '/', destination: `${prefix}/home-section/_` },
        // /archive and /author/<slug> are cached too, one copy per path. Their filtered views depend
        // on the query string, so those requests go to per-request routes instead. In testing mode the
        // same split applies: a filtered view must be a different route from the page it filters,
        // or Next's client router keeps the old page when a filter is clicked.
        ...['q', 'category', 'page', 'tag'].map((key) => ({
          source: '/archive',
          has: [{ type: 'query' as const, key }],
          destination: `${prefix}/archive/filtered`,
        })),
        {
          source: '/author/:slug',
          has: [{ type: 'query' as const, key: 'category' }],
          destination: `${prefix}/author/:slug/filtered`,
        },
        ...(prefix
          ? ['/articles/:slug', '/category/:slug', '/tag/:slug', '/team', '/archive', '/author/:slug']
              .map((source) => ({ source, destination: `${prefix}${source}` }))
          : []),
      ],
    }
  },
  async redirects() {
    return [
      { source: '/news',       destination: '/category/news',      permanent: true },
      { source: '/opinion',    destination: '/category/opinion',   permanent: true },
      { source: '/analysis',   destination: '/category/analysis',  permanent: true },
      { source: '/interviews', destination: '/category/interviews', permanent: true },
      { source: '/debate',     destination: '/opinion-debate',     permanent: true },
      // The Trading Challenge page is retired; old shared links land on the homepage.
      { source: '/trading-challenge', destination: '/', permanent: false },
    ]
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [...securityHeaders, ...(process.env.TESTING_MODE_ENABLED === '1' ? [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }] : [])],
      },
    ]
  },
}

export default nextConfig
