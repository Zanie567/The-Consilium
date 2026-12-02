import { ResetPasswordForm } from './ResetPasswordForm'
import type { Metadata } from 'next'
import { normaliseSearchText, type SearchParamValue } from '@/lib/searchText'

export const metadata: Metadata = {
  title: 'Reset Password',
  robots: { index: false, follow: false },
}

interface Props {
  searchParams: Promise<{ token?: SearchParamValue }>
}

export default async function ResetPasswordPage({ searchParams }: Props) {
  const token = normaliseSearchText((await searchParams).token, 128)

  return (
    <div className="min-h-screen bg-[var(--bg)] px-4 pt-12 pb-40 sm:pt-16">
      <div className="mx-auto w-full max-w-sm">
        <div className="mb-8 border-b border-rule-strong pb-6">
          <h1
            className="font-serif text-[1.75rem] font-semibold leading-tight text-ink mb-1"
          >
            The Consilium
          </h1>
          <p className="text-muted text-meta">Reset Password</p>
        </div>
        {token ? (
          <ResetPasswordForm token={token} />
        ) : (
          <p className="text-muted text-ui text-center">Invalid or missing reset link.</p>
        )}
      </div>
    </div>
  )
}
