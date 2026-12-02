import type { Metadata } from 'next'
import Link from 'next/link'
import { NOINDEX_NOFOLLOW_ROBOTS } from '@/lib/seo'

export const metadata: Metadata = { title: 'Confirm your email', robots: NOINDEX_NOFOLLOW_ROBOTS }
export const dynamic = 'force-dynamic'

interface Props {
  searchParams: Promise<{ token?: string; status?: string }>
}

const MESSAGES: Record<string, { title: string; body: string }> = {
  ok: { title: 'Email confirmed', body: 'Thanks, your email address is confirmed.' },
  activated: {
    title: 'Email confirmed, access activated',
    body: 'Your team access is now active. Sign in again if you were already signed in.',
  },
  invalid: { title: 'This link has expired', body: 'Request a new confirmation email from your profile page.' },
  error: { title: 'Something went wrong', body: 'Please try again in a few minutes.' },
}

export default async function VerifyEmailPage({ searchParams }: Props) {
  const { token, status } = await searchParams
  const message = status ? (MESSAGES[status] ?? MESSAGES.error) : null

  return (
    <div className="auth-page">
      <p className="kicker">Your account</p>
      {message ? (
        <>
          <h1 className="mt-2 font-serif text-[length:var(--step-3)] font-semibold leading-tight text-ink">{message.title}</h1>
          <p className="mt-3 text-ui text-muted">{message.body}</p>
          <Link href="/login" className="text-link mt-6 inline-block text-ui">Continue</Link>
        </>
      ) : token ? (
        <>
          <h1 className="mt-2 font-serif text-[length:var(--step-3)] font-semibold leading-tight text-ink">Confirm your email</h1>
          <p className="mt-3 text-ui text-muted">Press the button to confirm this address.</p>
          <form method="post" action="/api/auth/verify-email" className="mt-8 border-t border-rule-strong pt-8">
            <input type="hidden" name="token" value={token} />
            <button type="submit" className="button button--primary">
              Confirm email
            </button>
          </form>
        </>
      ) : (
        <p className="mt-2 text-ui text-muted">This confirmation link is incomplete.</p>
      )}
    </div>
  )
}
