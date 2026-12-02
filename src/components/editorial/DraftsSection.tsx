'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'

export const DRAFTS_SWR_KEY = '/api/editorial/articles?mine=true&status=DRAFT'
import { formatDistanceToNow } from 'date-fns'
import { apiRequest, asApiError } from '@/lib/apiClient'

interface Draft {
  id: string
  title: string
  updatedAt: Date | string
  wordCount: number
  category: { name: string } | null
}

export function DraftsSection({ drafts }: { drafts: Draft[] }) {
  const router = useRouter()
  const [deleting, setDeleting] = useState<string | null>(null)
  const [confirmId, setConfirmId] = useState<string | null>(null)
  // Track per-draft error messages so failures are shown to the user
  const [deleteError, setDeleteError] = useState<string | null>(null)

  const handleDelete = async (draft: Draft) => {
    const { id, updatedAt } = draft
    setDeleting(id)
    setDeleteError(null)
    try {
      await apiRequest(`/api/articles/${id}`, { method: 'DELETE', headers: { 'x-article-revision': new Date(updatedAt).toISOString() } })
      router.refresh()
    } catch (reason) {
      setDeleteError(asApiError(reason).message)
    } finally {
      setDeleting(null)
      setConfirmId(null)
    }
  }

  if (drafts.length === 0) return null

  return (
    <div>
      {/* Show delete errors so the user knows the draft was not removed */}
      {deleteError && (
        <div role="alert" className="mb-3 border border-rule px-4 py-3 text-error text-meta flex items-center justify-between gap-3">
          <span>{deleteError}</span>
          <button
            onClick={() => setDeleteError(null)}
            className="shrink-0 text-error hover:text-error transition-colors"
            aria-label="Dismiss error"
          >
            ×
          </button>
        </div>
      )}
    <div className="border border-rule divide-y divide-[var(--border)]">
      {drafts.map((draft) => (
        <div key={draft.id} className="flex items-center gap-3 px-5 py-3.5 hover:bg-[var(--bg-subtle)] transition-colors group">
          <Link
            href={`/editorial/articles/${draft.id}/edit`}
            className="flex-1 min-w-0"
          >
            <p className="text-sm font-medium text-[var(--fg)] group-hover:text-ink transition-colors line-clamp-1">
              {draft.title || <span className="italic text-[var(--fg-faint)]">Untitled</span>}
            </p>
            <p className="text-meta text-[var(--fg-faint)] mt-0.5">
              {draft.category?.name ?? 'No category'}
              {draft.wordCount > 0 && (
                <> · {draft.wordCount.toLocaleString()} {draft.wordCount === 1 ? 'word' : 'words'}</>
              )}
              {' '}&middot; saved{' '}
              {/* Relative to "now", so the server and the hydrating browser can legitimately disagree across a minute
                  boundary; React's documented exception for timestamps (as in CountdownTimer). */}
              <span suppressHydrationWarning>{formatDistanceToNow(new Date(draft.updatedAt), { addSuffix: true })}</span>
            </p>
          </Link>

          <div className="shrink-0 flex items-center gap-2">
            <span className="text-meta font-semibold text-accent-ink opacity-0 group-hover:opacity-100 transition-opacity hidden sm:block">
              Continue
            </span>

            {confirmId === draft.id ? (
              <div className="flex items-center gap-1.5">
                <span className="text-meta text-[var(--fg-faint)]">Delete?</span>
                <button
                  onClick={() => handleDelete(draft)}
                  disabled={deleting === draft.id}
                  className="text-meta font-semibold text-error hover:text-error transition-colors disabled:opacity-50"
                >
                  {deleting === draft.id ? 'Deleting...' : 'Yes'}
                </button>
                <button
                  onClick={() => setConfirmId(null)}
                  className="text-meta text-[var(--fg-faint)] hover:text-[var(--fg)] transition-colors"
                >
                  No
                </button>
              </div>
            ) : (
              <button
                onClick={(e) => { e.preventDefault(); setConfirmId(draft.id) }}
                className="flex h-8 items-center text-[var(--fg-faint)] hover:text-error transition-colors opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
                aria-label="Delete draft"
              >Delete</button>
            )}
          </div>
        </div>
      ))}
    </div>
    </div>
  )
}
