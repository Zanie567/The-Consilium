'use client'

import { Analytics } from '@vercel/analytics/next'
import { scrubAnalyticsUrl } from '@/lib/scrubAnalyticsUrl'

// A client wrapper because `beforeSend` is a function, which the server layout cannot pass down.
export function VercelAnalytics() {
  return <Analytics beforeSend={(event) => ({ ...event, url: scrubAnalyticsUrl(event.url) })} />
}
