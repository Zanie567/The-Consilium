import { EditorialLoginForm } from './EditorialLoginForm'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Editorial Access',
  robots: { index: false, follow: false },
}

export default function EditorialLoginPage() {
  return (
    <div className="min-h-screen bg-[var(--bg)] px-4 pt-12 pb-40 sm:pt-16">
      <div className="mx-auto w-full max-w-sm">
        <div className="mb-8 border-b border-rule-strong pb-6">
          <h1
            className="font-serif text-[1.75rem] font-semibold leading-tight text-ink mb-1"
          >
            The Consilium
          </h1>
          <p className="text-muted text-meta">Editorial Portal</p>
        </div>
        <EditorialLoginForm />
      </div>
    </div>
  )
}
