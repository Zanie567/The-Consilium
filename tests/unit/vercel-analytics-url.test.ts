import { describe, expect, it } from 'vitest'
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
