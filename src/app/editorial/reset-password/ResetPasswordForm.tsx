'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

export function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (password !== confirm) { setError('Passwords do not match.'); return }
    if (password.length < 8) { setError('Password must be at least 8 characters.'); return }

    setLoading(true)
    try {
    const res = await fetch('/api/editorial/password-reset', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, password }),
    })
    const data = await res.json()
    if (!res.ok) { setError(data.error ?? 'Reset failed.'); return }
    router.push('/editorial/login')
    } catch { setError('Reset could not reach the server. Check your connection and try again.') }
    finally { setLoading(false) }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      <div>
        <label htmlFor="editorial-reset-password" className="form-label mb-1.5">
          New Password
        </label>
        <input
          id="editorial-reset-password"
          type="password"
          required
          minLength={8}
          maxLength={128}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="field w-full"
          placeholder="Min. 8 characters"
        />
      </div>
      <div>
        <label htmlFor="editorial-reset-confirm" className="form-label mb-1.5">
          Confirm Password
        </label>
        <input
          id="editorial-reset-confirm"
          type="password"
          required
          minLength={8}
          maxLength={128}
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          className="field w-full"
        />
      </div>
      <button
        type="submit"
        disabled={loading}
        className="button button--primary w-full disabled:opacity-60"
      >
        {loading ? 'Resetting…' : 'Reset Password'}
      </button>
    </form>
  )
}
