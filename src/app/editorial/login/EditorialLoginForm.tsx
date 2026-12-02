'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { signIn } from 'next-auth/react'

export function EditorialLoginForm() {
  const router = useRouter()
  const [form, setForm] = useState({ email: '', password: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [showReset, setShowReset] = useState(false)
  const [resetEmail, setResetEmail] = useState('')
  const [resetSent, setResetSent] = useState(false)
  const [resetLoading, setResetLoading] = useState(false)

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    if (loading) return
    setError('')
    setLoading(true)
    try {
      const res = await signIn('credentials', {
        email: form.email,
        password: form.password,
        redirect: false,
        callbackUrl: '/editorial',
      })
      if (!res?.ok) { setError('Invalid email or password.'); return }
      router.push('/editorial')
      router.refresh()
    } catch {
      setError('Sign in could not reach the server. Check your connection and try again.')
    } finally { setLoading(false) }
  }

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault()
    if (resetLoading) return
    setError('')
    setResetLoading(true)
    try {
      const res = await fetch('/api/editorial/password-reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: resetEmail }),
      })
      if (res.status !== 200) { setError('Reset request failed. Please try again.'); return }
      setResetSent(true)
    } catch {
      setError('Reset request could not reach the server. Check your connection and try again.')
    } finally { setResetLoading(false) }
  }

  if (showReset) {
    return (
      <div className="space-y-4">
        {error && <p role="alert" className="form-error">{error}</p>}
        {resetSent ? (
          <div className="text-center">
            <p className="text-muted text-ui mb-4">
              If that email is registered, you&apos;ll receive a reset link shortly.
            </p>
            <button
              onClick={() => { setShowReset(false); setResetSent(false); setError('') }}
              className="text-link text-meta"
            >
              Back to sign in
            </button>
          </div>
        ) : (
          <form onSubmit={handleReset} className="space-y-4">
            <p className="text-muted text-meta text-center mb-2">
              Enter your editorial email address.
            </p>
            <input
              type="email"
              required
              value={resetEmail}
              onChange={(e) => setResetEmail(e.target.value)}
              placeholder="your@email.com"
              className="field w-full"
            />
            <button
              type="submit"
              disabled={resetLoading}
              className="button button--primary w-full disabled:opacity-60"
            >
              {resetLoading ? 'Sending…' : 'Send Reset Link'}
            </button>
            <button
              type="button"
              onClick={() => { setShowReset(false); setError('') }}
              className="w-full text-muted text-meta underline hover:text-ink"
            >
              Back to sign in
            </button>
          </form>
        )}
      </div>
    )
  }

  return (
    <form onSubmit={handleLogin} className="space-y-4">
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      <div>
        <label htmlFor="editorial-login-email" className="form-label mb-1.5">
          Email
        </label>
        <input
          id="editorial-login-email"
          type="email"
          required
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
          className="field w-full"
          placeholder="your@email.com"
        />
      </div>
      <div>
        <label htmlFor="editorial-login-password" className="form-label mb-1.5">
          Password
        </label>
        <input
          id="editorial-login-password"
          type="password"
          required
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
          className="field w-full"
        />
      </div>
      <button
        type="submit"
        disabled={loading}
        className="button button--primary w-full disabled:opacity-60"
      >
        {loading ? 'Signing in…' : 'Sign In'}
      </button>
      <div className="text-center">
        <button
          type="button"
          onClick={() => { setShowReset(true); setError('') }}
          className="text-muted text-meta underline hover:text-ink"
        >
          Forgot password?
        </button>
      </div>
    </form>
  )
}
