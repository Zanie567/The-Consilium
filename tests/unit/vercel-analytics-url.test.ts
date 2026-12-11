import { describe, expect, it } from 'vitest'
import { VercelAnalytics } from '../../src/components/ui/VercelAnalytics'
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
