import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { prisma } from '@/lib/prisma'
import { SetupForm } from './SetupForm'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Setup',
  robots: { index: false, follow: false },
}

export default async function SetupPage() {
  // The database decides this at request time, never during a production build.
  await connection()
  // Only accessible if no Admin exists yet
  const adminExists = await prisma.user.findFirst({ where: { role: 'ADMIN' } })
  if (adminExists) redirect('/editorial/login')

  return (
    <div className="min-h-screen bg-[var(--bg)] px-4 pt-12 pb-40 sm:pt-16">
      <div className="mx-auto w-full max-w-sm">
        <div className="mb-8 border-b border-rule-strong pb-6">
          <h1
            className="font-serif text-[1.75rem] font-semibold leading-tight text-ink mb-1"
          >
            The Consilium
          </h1>
          <p className="text-muted text-meta">First-Time Setup</p>
          <p className="text-muted text-meta mt-2">Create the Admin account to get started.</p>
        </div>
        <SetupForm />
      </div>
    </div>
  )
}
