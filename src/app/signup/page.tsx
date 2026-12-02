import { AuthPage } from '@/components/ui/AuthPage'
import { SignUpForm } from '@/components/ui/SignUpForm'
import type { Metadata } from 'next'
import { NOINDEX_ROBOTS } from '@/lib/seo'
import Link from 'next/link'

export const metadata: Metadata = {
  title: 'Create Account',
  robots: NOINDEX_ROBOTS,
}

export default function SignUpPage() {
  return (
    <AuthPage
      title="Create an account"
      footer={<>Already have an account? <Link href="/login" className="text-link">Sign in</Link></>}
    >
      <SignUpForm />
    </AuthPage>
  )
}
