'use client'

import { useState } from 'react'
import { apiRequest, asApiError } from '@/lib/apiClient'

export function ContactForm() {
  const [form, setForm] = useState({
    name: '',
    email: '',
    subject: '',
    message: '',
  })
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    setForm({ ...form, [e.target.name]: e.target.value })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setStatus('loading')
    setErrorMessage(null)
    try {
      await apiRequest('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      setStatus('success')
    } catch (submitError) {
      setErrorMessage(asApiError(submitError).message)
      setStatus('error')
    }
  }

  if (status === 'success') {
    return (
      <div className="border-t border-rule-strong pt-6">
        <h3
          className="text-ink font-semibold text-xl mb-2 font-serif"
        >
          Message sent
        </h3>
        <p className="text-muted text-ui">
          Thank you for reaching out. We&apos;ll get back to you as soon as possible.
        </p>
      </div>
    )
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-5"
    >
      {status === 'error' && (
        <p className="form-error">
          {errorMessage ?? 'The message could not be sent. Please try again or email us directly.'}
        </p>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <div>
          <label className="form-label mb-2">
            Name <span aria-hidden="true" className="text-muted">*</span>
          </label>
          <input
            type="text"
            name="name"
            value={form.name}
            onChange={handleChange}
            required
            className="field w-full"
            placeholder="Your full name"
          />
        </div>
        <div>
          <label className="form-label mb-2">
            Email <span aria-hidden="true" className="text-muted">*</span>
          </label>
          <input
            type="email"
            name="email"
            value={form.email}
            onChange={handleChange}
            required
            className="field w-full"
            placeholder="your@email.com"
          />
        </div>
      </div>

      <div>
        <label className="form-label mb-2">
          Subject <span aria-hidden="true" className="text-muted">*</span>
        </label>
        <select
          name="subject"
          value={form.subject}
          onChange={handleChange}
          required
          className="field w-full"
        >
          <option value="">Select a subject</option>
          <option value="writing">I&apos;d like to write for The Consilium</option>
          <option value="story">Story tip or idea</option>
          <option value="collaboration">Collaboration enquiry</option>
          <option value="feedback">Feedback</option>
          <option value="other">Other</option>
        </select>
      </div>

      <div>
        <label className="form-label mb-2">
          Message <span aria-hidden="true" className="text-muted">*</span>
        </label>
        <textarea
          name="message"
          value={form.message}
          onChange={handleChange}
          required
          rows={6}
          className="field w-full resize-none"
          placeholder="Your message..."
        />
      </div>

      <button
        type="submit"
        disabled={status === 'loading'}
        className="button button--primary w-full disabled:opacity-60"
      >
        {status === 'loading' ? 'Sending...' : 'Send Message'}
      </button>
    </form>
  )
}
