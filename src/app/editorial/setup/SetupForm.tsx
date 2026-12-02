'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

export function SetupForm() {
  const router = useRouter()
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (loading) return
    setError('')
    if (form.password !== form.confirm) {
      setError('Passwords do not match.')
      return
    }
    if (form.password.length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }
    setLoading(true)
    try {
      const res = await fetch('/api/editorial/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: form.name, email: form.email, password: form.password }),
      })
      const data = await res.json()
      if (res.status !== 200) {
        setError(data.error ?? 'Setup failed.')
        return
      }
      router.push('/editorial/login')
    } catch {
      setError('Setup could not be completed. Check your connection and try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      <div>
        <label htmlFor="setup-name" className="form-label mb-1.5">
          Full Name
        </label>
        <input
          id="setup-name"
          type="text"
          required
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          className="field w-full"
          placeholder="Your name"
        />
      </div>
      <div>
        <label htmlFor="setup-email" className="form-label mb-1.5">
          Email
        </label>
        <input
          id="setup-email"
          type="email"
          required
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
          className="field w-full"
          placeholder="admin@example.com"
        />
      </div>
      <div>
        <label htmlFor="setup-password" className="form-label mb-1.5">
          Password
        </label>
        <input
          id="setup-password"
          type="password"
          required
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
          className="field w-full"
          placeholder="Min. 8 characters"
        />
      </div>
      <div>
        <label htmlFor="setup-confirm" className="form-label mb-1.5">
          Confirm Password
        </label>
        <input
          id="setup-confirm"
          type="password"
          required
          value={form.confirm}
          onChange={(e) => setForm({ ...form, confirm: e.target.value })}
          className="field w-full"
        />
      </div>
      <button
        type="submit"
        disabled={loading}
        className="button button--primary w-full disabled:opacity-60 mt-2"
      >
        {loading ? 'Creating account…' : 'Create Admin Account'}
      </button>
    </form>
  )
}
