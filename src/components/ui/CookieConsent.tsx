'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePresence } from '@/hooks/usePresence'

const CONSENT_KEY = 'consilium_cookie_consent'

export type CookieConsent = 'accepted' | 'declined' | null

export function getCookieConsent(): CookieConsent {
  if (typeof window === 'undefined') return null
  let val: string | null
  try {
    val = localStorage.getItem(CONSENT_KEY)
  } catch {
    return null
  }
  if (val === 'accepted' || val === 'declined') return val
  return null
}

export function CookieConsentBanner() {
  const [visible, setVisible] = useState(false)
  const presence = usePresence(visible, 300)

  useEffect(() => {
    const existing = getCookieConsent()
    if (!existing) setVisible(true)
  }, [])

  function accept() {
    try {
      localStorage.setItem(CONSENT_KEY, 'accepted')
    } catch {}
    window.dispatchEvent(new Event('consilium-consent-change'))
    setVisible(false)
  }

  function decline() {
    try {
      localStorage.setItem(CONSENT_KEY, 'declined')
    } catch {}
    window.dispatchEvent(new Event('consilium-consent-change'))
    setVisible(false)
  }

  return (
    <>
      {presence.mounted && (
        <div
          data-shown={presence.shown ? '' : undefined}
          className="on-navy presence-rise fixed bottom-0 left-0 right-0 z-[100] bg-navy border-t border-gold/70"
          role="dialog"
          aria-label="Cookie consent"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-col sm:flex-row items-center gap-3 sm:gap-6">
            <p className="text-cream/85 text-sm leading-relaxed flex-1">
              This site uses cookies to improve your experience.{' '}
              <Link href="/privacy" className="text-cream underline decoration-gold/80 underline-offset-4">
                Privacy Policy
              </Link>
            </p>
            {/* Equal weight for both choices: declining must be as easy as accepting. */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={decline}
                className="min-h-10 px-4 text-sm font-semibold text-cream border border-cream/60 hover:bg-white/10"
              >
                Decline
              </button>
              <button
                onClick={accept}
                className="min-h-10 px-4 text-sm font-semibold text-cream border border-cream/60 hover:bg-white/10"
              >
                Accept
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
