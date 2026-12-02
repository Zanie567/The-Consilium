'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { apiRequest, asApiError } from '@/lib/apiClient'

interface Props {
  token: string
  /** API path to call - /api/auth/forgot-password (public) or /api/editorial/password-reset (editorial) */
  apiPath: string
}

export function ResetPasswordForm({ token, apiPath }: Props) {
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [done, setDone] = useState(false)
  const router = useRouter()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      await apiRequest(apiPath, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      })
      setDone(true)
      setTimeout(() => router.push('/login'), 2000)
    } catch (reason) {
      setError(asApiError(reason).message)
    } finally {
      setLoading(false)
    }
  }

  if (done) {
    return (
      <div className="border-t border-rule-strong pt-6">
        <p className="text-ink text-ui">Password updated. Redirecting to sign in&hellip;</p>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {error && (
        <div className="form-error">
          {error}
        </div>
      )}

      <div>
        <label htmlFor="reset-new-password" className="form-label mb-2">
          New Password
        </label>
        <div className="relative">
          <input
            id="reset-new-password"
            type={show ? 'text' : 'password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={8}
            className="field w-full pr-16"
            placeholder="At least 8 characters"
          />
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            className="absolute right-1 top-1/2 -translate-y-1/2 flex h-9 items-center px-3 text-meta font-semibold text-muted hover:text-ink"
            aria-label={show ? 'Hide password' : 'Show password'}
          >
            {show ? 'Hide' : 'Show'}
          </button>
        </div>
      </div>

      <button
        type="submit"
        disabled={loading}
        className="button button--primary w-full disabled:opacity-60"
      >
        {loading ? 'Updating...' : 'Set New Password'}
      </button>
    </form>
  )
}
