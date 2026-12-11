/**
 * Vercel Web Analytics loads /_vercel/insights/script.js, which only a Vercel deployment serves.
 * Anywhere else (CI's `next start`, a local production build, `next dev`) the request is a 404
 * with a MIME-type refusal, and the E2E suites fail on any console error. So the component is
 * rendered only on a deployed `production` or `preview` build, where VERCEL_ENV is set.
 */
export function vercelAnalyticsEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return env.VERCEL_ENV === 'production' || env.VERCEL_ENV === 'preview'
}
