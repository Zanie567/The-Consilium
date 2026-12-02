import Link from 'next/link'
import type { ReactNode } from 'react'

/** Frame for the public newsletter pages (confirm, preferences, manage, unsubscribe). */
export function NewsletterShell({ eyebrow = 'The Consilium', title, intro, children }: { eyebrow?: string; title: string; intro?: ReactNode; children: ReactNode }) {
  return (
    <main className="bg-[var(--bg)] px-4 pt-12 pb-20 sm:pt-16">
      <div className="mx-auto w-full max-w-lg">
        <p className="kicker mb-2">{eyebrow}</p>
        <h1 className="font-serif text-[length:var(--step-3)] font-semibold leading-tight text-ink mb-3">
          {title}
        </h1>
        {intro ? <div className="text-muted text-ui leading-relaxed mb-8">{intro}</div> : null}
        <div className="border-t border-rule-strong pt-6">{children}</div>
        <p className="mt-10 border-t border-rule pt-4 text-meta text-muted leading-relaxed">
          Questions about your data? Read our{' '}
          <Link href="/privacy#newsletter" className="underline underline-offset-2 hover:text-ink">
            Privacy Policy
          </Link>
          .{' '}
          <Link href="/" className="underline underline-offset-2 hover:text-ink">
            Back to The Consilium
          </Link>
        </p>
      </div>
    </main>
  )
}

export const primaryButton =
  'button button--primary gap-2 disabled:opacity-60 disabled:cursor-not-allowed'
export const secondaryButton =
  'button gap-2 disabled:opacity-60'
export const inputClass =
  'field w-full'
