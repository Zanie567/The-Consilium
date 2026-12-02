'use client'

import { useEffect, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { formatEditorialScheduleInput, parseEditorialScheduleInput } from '@/lib/editorialSchedule'

interface DebateData {
  id: string
  title: string
  description: string | null
  isActive: boolean
  closesAt: string | null
  updatedAt: string
  unpublishedAt: string | null
  deletedAt: string | null
}

export default function EditDebatePage({ params }: { params: Promise<{ debateId: string }> }) {
  const router = useRouter()
  const [debateId, setDebateId] = useState<string | null>(null)
  const [data, setData] = useState<DebateData | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  useEffect(() => {
    params.then((p) => setDebateId(p.debateId))
  }, [params])

  const fetchData = useCallback(async (id: string) => {
    try {
      const res = await fetch(`/api/editorial/debates/${id}`)
      if (!res.ok) throw new Error('The debate could not be loaded. Please refresh to retry.')
      const json = await res.json()
      setData({ id: json.id, title: json.title, description: json.description, isActive: json.isActive, closesAt: json.closesAt, updatedAt: json.updatedAt, unpublishedAt: json.unpublishedAt, deletedAt: json.deletedAt })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The debate could not be loaded.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (debateId) fetchData(debateId)
  }, [debateId, fetchData])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!data || saving || data.deletedAt) return
    setSaving(true)
    setError(null)
    try {
      const res = await fetch(`/api/editorial/debates/${data.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: data.title, description: data.description || null, isActive: data.isActive, closesAt: data.closesAt || null, expectedUpdatedAt: data.updatedAt }),
      })
      if (res.status !== 200) {
        const json = await res.json()
        throw new Error(json.error ?? 'Failed to save.')
      }
      setSuccess(true)
      router.push('/editorial/debates')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save. Please retry.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <div className="p-8 text-[var(--fg-faint)] text-sm">Loading…</div>
  if (!data) return <div className="p-8 text-error text-sm">{error ?? 'Debate not found.'}</div>

  return (
    <div className="p-8 max-w-2xl">
      <div className="mb-6">
        <button
          onClick={() => router.push('/editorial/debates')}
          className="text-[var(--fg-faint)] text-meta hover:text-ink transition-colors"
        >
          All debates
        </button>
        <h1 className="portal-title mt-2">
          Edit Debate
        </h1>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label htmlFor="debate-title" className="block text-meta font-semibold text-[var(--fg-muted)] mb-1.5">
            Title
          </label>
          <input
            id="debate-title"
            type="text"
            value={data.title}
            onChange={(e) => setData({ ...data, title: e.target.value })}
            required
            className="w-full bg-[var(--bg-subtle)] border border-rule text-[var(--fg)] text-sm p-3 focus:outline-none focus:border-ink transition-colors"
          />
        </div>

        <div>
          <label htmlFor="debate-description" className="block text-meta font-semibold text-[var(--fg-muted)] mb-1.5">
            Description
          </label>
          <textarea
            id="debate-description"
            value={data.description ?? ''}
            onChange={(e) => setData({ ...data, description: e.target.value })}
            rows={3}
            className="w-full bg-[var(--bg-subtle)] border border-rule text-[var(--fg)] text-sm p-3 resize-none focus:outline-none focus:border-ink transition-colors"
          />
        </div>

        <div>
          <label htmlFor="debate-closes" className="block text-meta font-semibold text-[var(--fg-muted)] mb-1.5">
            Closes At (optional)
          </label>
          <input
            id="debate-closes"
            type="datetime-local"
            value={formatEditorialScheduleInput(data.closesAt)}
            onChange={(e) => setData({ ...data, closesAt: e.target.value ? parseEditorialScheduleInput(e.target.value)?.toISOString() ?? null : null })}
            className="w-full bg-[var(--bg-subtle)] border border-rule text-[var(--fg)] text-sm p-3 focus:outline-none focus:border-ink transition-colors"
          />
        </div>

        {data.deletedAt && <p role="alert" className="text-sm text-error">This debate is deleted. Restore it from the debates list before editing.</p>}
        {data.unpublishedAt && !data.deletedAt && <p className="text-sm text-warn">This debate is unpublished. Publish it from the debates list before making it the featured debate.</p>}

        <div className="flex items-center gap-3 p-4 bg-[var(--bg-subtle)] border border-rule">
          <input
            id="isActive"
            type="checkbox"
            checked={data.isActive}
            disabled={Boolean(data.unpublishedAt)}
            onChange={(e) => setData({ ...data, isActive: e.target.checked })}
            className="w-4 h-4 accent-navy"
          />
          <label htmlFor="isActive" className="text-sm text-[var(--fg)] font-semibold cursor-pointer">
            Active (shown on homepage)
          </label>
          <p className="text-[var(--fg-faint)] text-meta ml-2">Activating will deactivate all other debates.</p>
        </div>

        {error && <p role="alert" className="text-error text-sm">{error}</p>}
        {success && <p className="text-ok text-sm">Saved! Redirecting…</p>}

        <div className="flex gap-3">
          <button
            type="submit"
            disabled={saving || Boolean(data.deletedAt)}
            className="button--primary text-meta font-semibold px-6 py-3 disabled:opacity-50 transition-colors"
          >
            {saving ? 'Saving…' : 'Save Changes'}
          </button>
          <button
            type="button"
            onClick={() => router.push('/editorial/debates')}
            className="text-meta font-semibold text-[var(--fg-faint)] hover:text-[var(--fg)] px-4 py-3 transition-colors"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  )
}
