'use client'

import { useId, useRef, useState } from 'react'
import { apiRequest, asApiError } from '@/lib/apiClient'

// Same rule as /api/subscribe, so an address the server would reject is never sent.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function NewsletterSignup() {
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle')
  const [message, setMessage] = useState('')
  // A ref, not `status`: a second submit can arrive before React re-renders the disabled button.
  const inFlight = useRef(false)
  const alertsId = useId()
  const noteId = useId()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (inFlight.current) return
    // Read the visible form values, including autofill and input before hydration.
    const form = new FormData(e.currentTarget as HTMLFormElement)
    const email = String(form.get('email') ?? '').trim()
    if (!EMAIL_PATTERN.test(email) || email.length > 254) {
      setStatus('error')
      setMessage('Enter a valid email address.')
      return
    }
    const website = String(form.get('website') ?? '')
    inFlight.current = true
    setStatus('loading')
    try {
      await apiRequest('/api/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.toLowerCase(), alerts: form.get('alerts') === 'on', ...(website ? { website } : {}) }),
      })
      setStatus('success')
      setMessage('We have sent a confirmation link to that address. Nothing will arrive until you click it.')
    } catch (reason) {
      setStatus('error')
      const error = asApiError(reason)
      setMessage(error.status === 400 ? 'Enter a valid email address.' : error.status === 429 ? error.message : 'Unable to subscribe right now. Please try again.')
    } finally {
      inFlight.current = false
    }
  }

  return (
    <section className="page-wrap pb-16" aria-labelledby="newsletter-heading">
      <div className="section-open grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <h2 id="newsletter-heading" className="section-heading">
            Subscribe to The Consilium
          </h2>
          <p className="mt-3 max-w-md text-[var(--fg-muted)]">
            The Weekly Edition: one email every Friday with the week&apos;s published analysis on economics, policy and ideas.
          </p>
        </div>
        <div className="lg:col-span-7">
        {status === 'success' ? (
          <div
            key="success"
            role="status"
            className="newsletter-success-in border-l-2 border-[var(--accent)] pl-5 py-1 max-w-md"
          >
            <p className="font-semibold text-[var(--fg)] mb-1">Check your inbox</p>
            <p className="text-[var(--fg-muted)] leading-relaxed">{message}</p>
            <p className="meta mt-3">
              Not there in a few minutes? Check your spam folder. The link expires in 48 hours.
            </p>
            <button
              type="button"
              onClick={() => { setStatus('idle'); setMessage('') }}
              className="text-link mt-4"
            >
              Use a different address
            </button>
          </div>
        ) : (
          <form
            key="form"
            onSubmit={handleSubmit}
            aria-busy={status === 'loading'}
            aria-describedby={noteId}
            className="max-w-lg"
            noValidate
          >
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <input
                  type="email"
                  aria-label="Newsletter email address"
                  autoComplete="email"
                  maxLength={254}
                  name="email"
                  placeholder="Your email address"
                  required
                  aria-invalid={status === 'error' || undefined}
                  className="field w-full"
                />
              </div>
              <button
                type="submit"
                disabled={status === 'loading'}
                className="button button--primary whitespace-nowrap disabled:opacity-60"
              >
                {status === 'loading' ? (
                  <span className="inline-flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="inline-block w-3 h-3 border border-cream/40 border-t-cream rounded-full motion-safe:animate-spin [animation-duration:0.8s]"
                    />
                    Subscribing
                  </span>
                ) : (
                  'Subscribe'
                )}
              </button>
            </div>

            <div className="mt-4 flex items-start gap-3">
              <input
                id={alertsId}
                type="checkbox"
                name="alerts"
                className="mt-1 h-4 w-4 shrink-0 accent-[var(--fg)] cursor-pointer"
              />
              <label htmlFor={alertsId} className="text-[var(--fg-muted)] text-[length:var(--step--1)] leading-snug cursor-pointer">
                Also send me occasional special-article alerts (optional, at most one a week).
              </label>
            </div>

            {/* Honeypot: hidden from people and assistive technology; only bots fill it in. */}
            <div aria-hidden="true" className="absolute -left-[9999px] top-auto w-px h-px overflow-hidden">
              <label>
                Leave this field empty
                <input type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
              </label>
            </div>

            <p id={noteId} className="meta mt-4">
              We will email you once to confirm; nothing else is sent until you do. Unsubscribe or change topics
              from any email. See our{' '}
              <a href="/privacy#newsletter" className="underline underline-offset-2">
                Privacy Policy
              </a>
              . Already subscribed?{' '}
              <a href="/newsletter/manage" className="underline underline-offset-2">
                Manage preferences
              </a>
              .
            </p>
          </form>
        )}

        {status === 'error' && (
          <p key="error" role="alert" className="newsletter-error-in text-[var(--error)] text-[length:var(--step--1)] mt-4">
            {message}
          </p>
        )}
        </div>
      </div>
    </section>
  )
}
