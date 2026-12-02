'use client'

import { useState } from 'react'
import { apiRequest, asApiError } from '@/lib/apiClient'

export function ForgotPasswordForm() {
  const [email, setEmail] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      await apiRequest('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      })
      setSubmitted(true)
    } catch (reason) {
      setError(asApiError(reason).message)
    } finally {
      setLoading(false)
    }
  }

  if (submitted) {
    return (
      <div className="border-t border-rule-strong pt-6">
        <p className="text-ink text-ui leading-relaxed">
          If an account with that email exists, we&apos;ve sent a reset link. Check your inbox.
        </p>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <p className="text-muted text-ui">
        Enter your email and we&apos;ll send you a link to reset your password.
      </p>

      {error && <p role="alert" className="form-error">{error}</p>}

      <div>
        <label htmlFor="forgot-email" className="form-label mb-2">
          Email
        </label>
        <input
            id="forgot-email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          className="field w-full"
          placeholder="you@example.com"
        />
      </div>

      <button
        type="submit"
        disabled={loading}
        className="button button--primary w-full disabled:opacity-60"
      >
        {loading ? 'Sending...' : 'Send Reset Link'}
      </button>
    </form>
  )
}
