/**
 * Emailed links carry secrets in the address (password reset, email verification, newsletter
 * confirm and preferences all use `?token=`), so a page address is cleaned before it leaves the
 * browser for Vercel Web Analytics. Only campaign labels survive; everything else, including the
 * fragment, is dropped, so a new kind of link is safe without being listed here.
 */
export function scrubAnalyticsUrl(address: string): string {
  const url = new URL(address)
  const campaign = new URLSearchParams(
    [...url.searchParams].filter(([key]) => key.startsWith('utm_')),
  ).toString()
  url.search = campaign
  url.hash = ''
  return url.toString()
}
