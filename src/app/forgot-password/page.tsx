import { AuthPage } from '@/components/ui/AuthPage'
import { ForgotPasswordForm } from '@/components/ui/ForgotPasswordForm'
import type { Metadata } from 'next'
import { NOINDEX_ROBOTS } from '@/lib/seo'
import Link from 'next/link'

export const metadata: Metadata = {
  title: 'Forgot Password',
  robots: NOINDEX_ROBOTS,
}

export default function ForgotPasswordPage() {
  return (
    <AuthPage
      title="Reset your password"
      footer={<>Remembered it? <Link href="/login" className="text-link">Sign in</Link></>}
    >
      <ForgotPasswordForm />
    </AuthPage>
  )
}
