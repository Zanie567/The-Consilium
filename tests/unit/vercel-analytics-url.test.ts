import { describe, expect, it } from 'vitest'
import { VercelAnalytics } from '../../src/components/ui/VercelAnalytics'
import { vercelAnalyticsEnabled } from '../../src/lib/vercelAnalyticsEnabled'
import { scrubAnalyticsUrl } from '../../src/lib/scrubAnalyticsUrl'

const SITE = 'https://www.theconsilium.co.uk'

describe('scrubAnalyticsUrl', () => {
  it.each([
    '/reset-password',
    '/editorial/reset-password',
    '/verify-email',
    '/newsletter/confirm',
    '/newsletter/preferences',
  ])('removes the emailed token from %s', (path) => {
    expect(scrubAnalyticsUrl(`${SITE}${path}?token=secret`)).toBe(`${SITE}${path}`)
  })

  it('keeps campaign labels and drops every other parameter', () => {
    expect(
      scrubAnalyticsUrl(`${SITE}/?utm_source=insta&q=private&utm_campaign=launch&token=secret`),
    ).toBe(`${SITE}/?utm_source=insta&utm_campaign=launch`)
  })

  it('drops the fragment', () => {
    expect(scrubAnalyticsUrl(`${SITE}/articles/a#token=secret`)).toBe(`${SITE}/articles/a`)
  })

  it('leaves a plain page address unchanged', () => {
    expect(scrubAnalyticsUrl(`${SITE}/articles/a`)).toBe(`${SITE}/articles/a`)
  })
})

describe('VercelAnalytics page views', () => {
  it('sends a /reset-password?token=... page view without the token', () => {
    const { beforeSend } = VercelAnalytics().props

    expect(beforeSend?.({ type: 'pageview', url: `${SITE}/reset-password?token=secret` })).toEqual({
      type: 'pageview',
      url: `${SITE}/reset-password`,
    })
  })

  it('drops sign-in codes and search terms', () => {
    const { beforeSend } = VercelAnalytics().props

    expect(beforeSend?.({ type: 'pageview', url: `${SITE}/search?q=private&code=secret` })).toEqual({
      type: 'pageview',
      url: `${SITE}/search`,
    })
  })
})

// /_vercel/insights/script.js is served by Vercel only. Anywhere else (CI's `next start`, a local
// production build) it is a 404 plus a MIME-type refusal, which the E2E suites rightly report as
// console errors, so the script is only requested on Vercel deployments.
describe('vercelAnalyticsEnabled', () => {
  it.each(['production', 'preview'])('is on for a Vercel %s deployment', (VERCEL_ENV) => {
    expect(vercelAnalyticsEnabled({ VERCEL_ENV })).toBe(true)
  })

  it.each([
    ['CI and local production builds', {}],
    ['`vercel dev`', { VERCEL_ENV: 'development' }],
    ['an unknown value', { VERCEL_ENV: '1' }],
    ['an empty value', { VERCEL_ENV: '' }],
  ])('is off for %s', (_label, env) => {
    expect(vercelAnalyticsEnabled(env)).toBe(false)
  })
})
