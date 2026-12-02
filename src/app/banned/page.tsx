import Link from 'next/link'
import type { Metadata } from 'next'
import { CONTACT_EMAIL } from '@/lib/constants'

export const metadata: Metadata = {
  title: 'Account Suspended',
  robots: { index: false, follow: false },
}

export default function BannedPage() {
  return (
    <div className="bg-[var(--bg)] px-4 pt-16 pb-24">
      <div className="mx-auto max-w-md">

        <h1
          className="page-title mb-3"
        >
          Account Suspended
        </h1>

        <p className="text-[var(--fg-muted)] text-sm leading-relaxed mb-2">
          Your account on The Consilium has been suspended and you are unable to access the site.
        </p>
        <p className="text-[var(--fg-muted)] text-sm leading-relaxed mb-8">
          If you believe this is an error or would like to appeal, please contact us at{' '}
          <a
            href={`mailto:${CONTACT_EMAIL}`}
            className="text-accent-ink hover:underline"
          >
            {CONTACT_EMAIL}
          </a>
          .
        </p>

        <div className="flex flex-col gap-3 items-center">
          <Link
            href="/api/auth/signout"
            className="button"
          >
            Sign Out
          </Link>
          <Link
            href="/"
            className="text-[var(--fg-faint)] text-xs hover:text-accent-ink transition-colors"
          >
            Return to home page
          </Link>
        </div>
      </div>
    </div>
  )
}
