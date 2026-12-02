import { AuthPage } from '@/components/ui/AuthPage'
import { ResetPasswordForm } from '@/components/ui/ResetPasswordForm'
import type { Metadata } from 'next'
import Link from 'next/link'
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
    <AuthPage title="Set a new password">
      {token ? (
        <ResetPasswordForm token={token} apiPath="/api/auth/forgot-password" />
      ) : (
        <>
          <p className="text-ui text-muted">Invalid or missing reset link.</p>
          <Link href="/forgot-password" className="text-link mt-4 inline-block text-ui">
            Request a new one
          </Link>
        </>
      )}
    </AuthPage>
  )
}
