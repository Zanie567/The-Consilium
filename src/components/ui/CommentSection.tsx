'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { formatDistanceToNow, format, isAfter, subDays } from 'date-fns'
import { ChevronDown } from 'lucide-react'
import { useSession } from 'next-auth/react'
import { apiRequest, asApiError } from '@/lib/apiClient'

// ── Types ────────────────────────────────────────────────────────────────────

interface CommentUser {
  id: string
  name: string | null
  image: string | null
}

interface CommentItem {
  id: string
  body: string
  createdAt: string
  upvotes: number
  parentId: string | null
  user: CommentUser
  replies?: CommentItem[]
  upvotedBy?: { id: string }[]
  _count?: { replies: number }
}

interface SessionUser {
  id: string
  name?: string | null
  role?: string
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function timeLabel(dateStr: string): string {
  const date = new Date(dateStr)
  const sevenDaysAgo = subDays(new Date(), 7)
  if (isAfter(date, sevenDaysAgo)) {
    return formatDistanceToNow(date, { addSuffix: true })
  }
  return format(date, 'd MMM yyyy')
}

function initials(name: string | null | undefined): string {
  if (!name?.trim()) return '?'
  const parts = name.trim().split(/\s+/)
  if (parts.length === 1) return name.slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

// ── Avatar ───────────────────────────────────────────────────────────────────

function Avatar({ user }: { user: CommentUser }) {
  return (
    <div className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 bg-[var(--bg-subtle)]" aria-hidden="true">
      <span className="text-muted text-meta font-semibold">{initials(user.name)}</span>
    </div>
  )
}

// ── Composer ─────────────────────────────────────────────────────────────────

interface ComposerProps {
  articleId: string
  parentId?: string
  onSuccess: (comment: CommentItem) => void
  onCancel?: () => void
  autoFocus?: boolean
}

function Composer({ articleId, parentId, onSuccess, onCancel, autoFocus }: ComposerProps) {
  const [body, setBody] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const ref = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (autoFocus) ref.current?.focus()
  }, [autoFocus])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (body.trim().length < 3) return
    setLoading(true)
    setError(null)
    try {
      const comment = await apiRequest<CommentItem>('/api/comments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ articleId, body, parentId }),
      })
      setBody('')
      onSuccess(comment)
    } catch (submitError) {
      setError(asApiError(submitError).message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={submit}>
      <textarea
        ref={ref}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        placeholder={parentId ? 'Write a reply…' : 'Join the discussion…'}
        maxLength={1000}
        rows={3}
        className="field w-full resize-none"
      />
      <div className="flex items-center justify-between mt-1.5">
        <span className="text-[var(--fg-faint)] text-meta">{body.length}/1000</span>
        <div className="flex gap-2">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="text-muted text-meta font-semibold px-3 py-1.5 hover:text-ink"
            >
              Cancel
            </button>
          )}
          <button
            type="submit"
            disabled={loading || body.trim().length < 3}
            className="button button--primary disabled:opacity-50"
          >
            {loading ? '…' : 'Post'}
          </button>
        </div>
      </div>
      {error && <p className="form-error mt-2">{error}</p>}
    </form>
  )
}

// ── Single comment ────────────────────────────────────────────────────────────

interface SingleCommentProps {
  comment: CommentItem
  currentUser: SessionUser | null
  articleId: string
  onDelete: (id: string) => void
  onReplyPosted: (parentId: string, reply: CommentItem) => void
  isReply?: boolean
}

function SingleComment({
  comment,
  currentUser,
  articleId,
  onDelete,
  onReplyPosted,
  isReply,
}: SingleCommentProps) {
  const [upvotes, setUpvotes] = useState(comment.upvotes)
  const [upvoted, setUpvoted] = useState((comment.upvotedBy?.length ?? 0) > 0)
  const [showReply, setShowReply] = useState(false)
  const [reported, setReported] = useState(false)
  const [showReplies, setShowReplies] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [actionPending, setActionPending] = useState(false)

  async function toggleUpvote() {
    if (!currentUser) return
    setActionError(null)
    setActionPending(true)
    try {
      const result = await apiRequest<{ upvotes: number; upvoted: boolean }>(
        `/api/comments/${comment.id}/upvote`,
        { method: 'POST' },
      )
      setUpvotes(result.upvotes)
      setUpvoted(result.upvoted)
    } catch (upvoteError) {
      setActionError(asApiError(upvoteError).message)
    } finally {
      setActionPending(false)
    }
  }

  async function handleDelete() {
    setActionError(null)
    setActionPending(true)
    try {
      await apiRequest(`/api/comments/${comment.id}`, { method: 'DELETE' })
      onDelete(comment.id)
    } catch (deleteError) {
      setActionError(asApiError(deleteError).message)
    } finally {
      setActionPending(false)
    }
  }

  async function handleReport() {
    setActionError(null)
    setActionPending(true)
    try {
      await apiRequest(`/api/comments/${comment.id}/report`, { method: 'POST' })
      setReported(true)
    } catch (reportError) {
      setActionError(asApiError(reportError).message)
    } finally {
      setActionPending(false)
    }
  }

  const isOwner = currentUser?.id === comment.user.id
  const isAdmin = currentUser?.role === 'ADMIN'
  const replyCount = comment._count?.replies ?? comment.replies?.length ?? 0

  return (
    <div className={`flex gap-3 ${isReply ? 'ml-8 mt-3' : ''}`}>
      <Avatar user={comment.user} />
      <div className="flex-1 min-w-0">
        <div className="flex items-baseline gap-2 mb-1">
          <span className="text-ui font-semibold text-ink">{comment.user.name ?? 'Anonymous'}</span>
          <span className="text-[var(--fg-faint)] text-meta">{timeLabel(comment.createdAt)}</span>
        </div>
        <p className="text-ui text-ink leading-relaxed">{comment.body}</p>

        {/* Actions */}
        <div className="flex items-center gap-3 mt-2">
          <button
            onClick={toggleUpvote}
            disabled={!currentUser || actionPending}
            aria-pressed={upvoted}
            className={`flex items-center gap-1 text-meta font-semibold transition-colors ${
              upvoted ? 'text-accent-ink' : 'text-[var(--fg-faint)] hover:text-accent-ink'
            }`}
          >
            Upvote
            {upvotes > 0 && <span className="tabular-nums">{upvotes}</span>}
          </button>

          {!isReply && currentUser && (
            <button
              onClick={() => {
                setShowReply((v) => !v)
              }}
              className="flex items-center gap-1 text-meta font-semibold text-[var(--fg-faint)] hover:text-[var(--fg)] transition-colors"
            >
              
              Reply
            </button>
          )}

          {(isOwner || isAdmin) && (
            <button
              onClick={handleDelete}
              disabled={actionPending}
              className="flex items-center gap-1 text-meta font-semibold text-[var(--fg-faint)] hover:text-error transition-colors"
            >Delete</button>
          )}

          {currentUser && !isOwner && (
            <button
              onClick={handleReport}
              disabled={reported || actionPending}
              aria-label={reported ? 'Comment reported' : 'Report this comment'}
              title={reported ? 'You reported this comment' : 'Report this comment'}
              className={`flex items-center gap-1 text-meta font-semibold transition-colors ${
                reported ? 'text-accent-ink' : 'text-[var(--fg-faint)] hover:text-[var(--fg)]'
              }`}
            >
              {reported ? 'Reported' : 'Report'}
            </button>
          )}
        </div>
        {actionError && (
          <p role="alert" className="form-error mt-2">{actionError}</p>
        )}

        {/* Reply composer */}
        {showReply && (
          <div className="mt-3">
            <Composer
              articleId={articleId}
              parentId={comment.id}
              autoFocus
              onSuccess={(reply) => {
                onReplyPosted(comment.id, reply)
                setShowReply(false)
                setShowReplies(true)
              }}
              onCancel={() => setShowReply(false)}
            />
          </div>
        )}

        {/* Replies */}
        {replyCount > 0 && !isReply && (
          <div>
            {!showReplies ? (
              <button
                onClick={() => setShowReplies(true)}
                className="flex items-center gap-1 mt-2 text-meta font-semibold text-[var(--fg-faint)] hover:text-accent-ink transition-colors"
              >
                <ChevronDown size={11} />
                Show {replyCount} {replyCount === 1 ? 'reply' : 'replies'}
              </button>
            ) : (
              <div className="mt-2 border-l border-rule pl-3">
                {(comment.replies ?? []).map((reply) => (
                  <SingleComment
                    key={reply.id}
                    comment={reply}
                    currentUser={currentUser}
                    articleId={articleId}
                    onDelete={onDelete}
                    onReplyPosted={onReplyPosted}
                    isReply
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

// ── Main section ──────────────────────────────────────────────────────────────

interface Props {
  articleId: string
}

/**
 * The signed-in reader comes from the client session (AuthProvider's SessionProvider), not from the
 * article page: that page is cached at the CDN and identical for every visitor, so it must never
 * carry anyone's identity. Every comment action is authorised again by its API route.
 */
export function CommentSection({ articleId }: Props) {
  const { data: session, status: sessionStatus } = useSession()
  const currentUser: SessionUser | null = session?.user?.id
    ? { id: session.user.id, name: session.user.name, role: session.user.role }
    : null
  const [comments, setComments] = useState<CommentItem[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchComments = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const result = await apiRequest<{ comments: CommentItem[]; total: number }>(
        `/api/comments?articleId=${encodeURIComponent(articleId)}`,
      )
      setComments(Array.isArray(result.comments) ? result.comments : [])
      setTotal(result.total ?? 0)
    } catch (loadError) {
      setError(asApiError(loadError).message)
    } finally {
      setLoading(false)
    }
  }, [articleId])

  useEffect(() => { fetchComments() }, [fetchComments])

  function handleNewComment(comment: CommentItem) {
    setComments((prev) => [comment, ...prev])
    setTotal((t) => t + 1)
  }

  function handleDelete(id: string) {
    setComments((prev) => prev.filter((c) => c.id !== id))
    setTotal((t) => Math.max(0, t - 1))
  }

  function handleReplyPosted(parentId: string, reply: CommentItem) {
    setComments((prev) =>
      prev.map((c) => {
        if (c.id !== parentId) return c
        return {
          ...c,
          replies: [...(c.replies ?? []), reply],
          _count: { replies: (c._count?.replies ?? 0) + 1 },
        }
      }),
    )
    setTotal((t) => t + 1)
  }

  return (
    <div className="mt-14 pt-8 border-t border-rule-strong">
      <h2 className="section-heading mb-6">
        Discussion
        {total > 0 && (
          <span className="ml-2 font-sans text-ui font-normal text-muted">{total}</span>
        )}
      </h2>

      {/* Composer - logged-in only. Nothing while the session loads, so a signed-in reader never
          sees the sign-in prompt flash first. */}
      {sessionStatus === 'loading' ? (
        <div className="mb-8 h-[3.25rem]" aria-hidden />
      ) : currentUser ? (
        <div className="mb-8">
          <Composer articleId={articleId} onSuccess={handleNewComment} />
        </div>
      ) : (
        <div className="mb-8 border-y border-rule py-3">
          <p className="text-muted text-ui">
            <a href="/login" className="text-link">Sign in</a>
            {' '}to join the discussion.
          </p>
        </div>
      )}

      {/* Comment list */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="flex gap-3">
              <div className="w-7 h-7 rounded-full bg-[var(--border)] animate-pulse shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="h-3 w-24 bg-[var(--border)] animate-pulse" />
                <div className="h-3 w-full bg-[var(--border)] animate-pulse" />
                <div className="h-3 w-3/4 bg-[var(--border)] animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="text-center py-8">
          <p className="text-[var(--fg-muted)] text-sm mb-3">
            {error}
          </p>
          <button
            onClick={fetchComments}
            className="button"
          >
            Retry
          </button>
        </div>
      ) : comments.length === 0 ? (
        <p className="text-muted text-ui py-6">
          No comments yet. Be the first to share your thoughts.
        </p>
      ) : (
        <div className="space-y-6">
          {comments.map((c) => (
            <SingleComment
              key={c.id}
              comment={c}
              currentUser={currentUser}
              articleId={articleId}
              onDelete={handleDelete}
              onReplyPosted={handleReplyPosted}
            />
          ))}
        </div>
      )}
    </div>
  )
}
