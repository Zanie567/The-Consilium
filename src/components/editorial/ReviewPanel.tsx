'use client'
import { articleStatusLabel } from '@/lib/articleStatusLabel'

import { useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { format, nextFriday } from 'date-fns'
import Link from 'next/link'
import { Tooltip } from '@/components/ui/Tooltip'
import {
  EDITORIAL_TIME_ZONE_LABEL,
  formatEditorialScheduleInput,
  getEditorialScheduleMinInput,
} from '@/lib/editorialSchedule'
import { CommentsPanel } from '@/components/editorial/CommentsPanel'
import { ArticlePreviewWithComments } from '@/components/editorial/ArticlePreviewWithComments'
import type { CommentAnchorMap } from '@/components/editorial/useCommentAnchors'
import { useArticleComments } from '@/components/editorial/useArticleComments'
import { CommendationEditor } from '@/components/editorial/CommendationEditor'
import { apiRequest, asApiError } from '@/lib/apiClient'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { findInvalidEquations, invalidEquationsMessage } from '@/lib/math/contentEquations'

interface Note {
  id: string
  content: string
  isPrivate: boolean
  createdAt: string
  author: { name: string | null }
}

interface Article {
  updatedAt: string
  id: string
  title: string
  content: string
  excerpt: string | null
  status: string
  isFeatured: boolean
  isPinned: boolean
  editorNote: string | null
  scheduledAt: string | null
  publishedAt: string | null
  editorialCommendation: string | null
  author: { id: string; name: string | null; email: string | null }
  category: { id: string; name: string; slug: string } | null
  notes: Note[]
}

interface Props {
  article: Article
  reviewerId: string
  reviewerRole: string
}

export function ReviewPanel({ article }: Props) {
  const router = useRouter()
  const [revision, setRevision] = useState(article.updatedAt)
  const [loading, setLoading] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const { comments, error: commentsError, addComment, setCommentResolved } = useArticleComments(article.id)
  const [activeCommentId, setActiveCommentId] = useState<string | null>(null)
  const [commentAnchors, setCommentAnchors] = useState<CommentAnchorMap>({})
  const [commentsTab, setCommentsTab] = useState<'actions' | 'comments'>('actions')

  const [returnNote, setReturnNote] = useState(article.editorNote ?? '')
  const [scheduledAt, setScheduledAt] = useState(
    formatEditorialScheduleInput(article.scheduledAt ?? nextFriday(new Date()))
  )
  const [isPinned, setIsPinned] = useState(article.isPinned)
  const [notes, setNotes] = useState<Note[]>(article.notes)
  const [status, setStatus] = useState(article.status)
  const [error, setError] = useState('')

  // Publish / schedule / unpublish change what the public sees, so the buttons only ASK; this
  // dialog confirms. (Return and notes are not public-facing and act directly; corrections have their own page.)
  const [pendingAct, setPendingAct] = useState<'approve' | 'schedule' | 'unpublish' | null>(null)

  const act = async (action: string, extra?: Record<string, unknown>) => {
    // An equation that cannot be typeset must be fixed before the article reaches readers.
    if (action === 'approve' || action === 'schedule') {
      const invalid = findInvalidEquations(article.content)
      if (invalid.length > 0) {
        setError(invalidEquationsMessage(invalid, 'reviewer'))
        return
      }
    }
    setLoading(action)
    setError('')
    try {
      const data = await apiRequest<{ status: string; updatedAt: string }>(
        `/api/editorial/articles/${article.id}/review`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action, ...extra, expectedUpdatedAt: revision }),
        }
      )
      setRevision(data.updatedAt)
      if (data.status) setStatus(data.status)
      if (action === 'approve' || action === 'schedule' || action === 'unpublish') {
        router.push('/editorial')
      }
    } catch (reason) {
      setError(asApiError(reason).message)
    } finally {
      setLoading(null)
    }
  }

  const addNote = async () => {
    if (!note.trim()) return
    setLoading('note')
    setError('')
    try {
      const data = await apiRequest<Note>(`/api/articles/${article.id}/notes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: note }),
      })
      setNotes((prev) => [...prev, data])
      setNote('')
    } catch (reason) {
      setError(asApiError(reason).message)
    } finally {
      setLoading(null)
    }
  }

  const togglePin = async () => {
    const method = isPinned ? 'DELETE' : 'POST'
    setError('')
    try {
      const saved = await apiRequest<{ updatedAt: string }>(`/api/editorial/articles/${article.id}/pin`, { method, headers: { 'x-article-revision': revision } })
      setRevision(saved.updatedAt)
      setIsPinned(!isPinned)
    } catch (reason) {
      setError(asApiError(reason).message)
    }
  }

  return (
    <div className="min-h-screen px-4 py-6 sm:px-6 lg:px-8">
      <ConfirmDialog
        open={pendingAct !== null}
        title={pendingAct === 'approve' ? 'Publish this article?' : pendingAct === 'schedule' ? 'Schedule this article?' : 'Take this article down?'}
        message={
          pendingAct === 'approve'
            ? 'It goes live on the public site immediately, visible to every reader.'
            : pendingAct === 'schedule'
              ? `It will be published automatically at ${scheduledAt.replace('T', ' ')} (UK editorial time).`
              : 'It disappears from the public site immediately. Nothing is deleted.'
        }
        confirmLabel={pendingAct === 'approve' ? 'Publish now' : pendingAct === 'schedule' ? 'Schedule' : 'Unpublish'}
        tone={pendingAct === 'unpublish' ? 'danger' : 'default'}
        busy={loading !== null}
        onConfirm={() => {
          if (!pendingAct || loading !== null) return
          const action = pendingAct
          setPendingAct(null)
          void act(action, action === 'schedule' ? { scheduledAt } : undefined)
        }}
        onCancel={() => { if (loading === null) setPendingAct(null) }}
      />
      <div className="mx-auto max-w-[1440px]">
        <header className="mb-6 flex items-start gap-4 pl-10 md:pl-0">
          <Link href="/editorial/review" className="mt-1 text-[var(--fg-faint)] hover:text-ink">Review queue</Link>
          <div className="min-w-0 flex-1">
            <p className="mb-2 text-meta font-semibold text-accent-ink">Review Studio</p>
            <h1 className="portal-title">
              {article.title || <span className="italic text-[var(--fg-faint)]">(Untitled)</span>}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-meta text-[var(--fg-faint)]">
              <span>By {article.author.name}</span>
              {article.category && <span>{article.category.name}</span>}
              <StatusPill status={status} />
            </div>
          </div>
          {status === 'PUBLISHED' && (
            <div className="hidden gap-2 sm:flex">
              <Link href={`/editorial/articles/${article.id}/edit`}
                aria-label="Manage homepage carousel in article editor"
                title="Manage homepage carousel in article editor"
                className="inline-flex items-center gap-2 border border-rule px-3 py-1.5 text-meta text-[var(--fg-muted)] hover:text-ink">
                 Carousel
              </Link>
              <IconToggle active={isPinned} label="Pinned" onClick={togglePin} />
            </div>
          )}
        </header>

        {error && <p className="mb-4 border border-rule px-4 py-3 text-sm text-error">{error}</p>}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6 items-start">
          {/* Article preview with inline commenting - full height, page scrolls */}
          <div className="lg:col-span-2 border border-rule">
            <div className="px-4 sm:px-6 py-3 border-b border-rule flex items-center justify-between">
              <span className="text-meta font-semibold text-[var(--fg-faint)]">
                Article Content
              </span>
              <div className="flex items-center gap-3">
                <span className="text-meta text-[var(--fg-faint)] hidden sm:block">
                  Select text to comment
                </span>
                <Link
                  href={`/editorial/articles/${article.id}/edit`}
                  className="text-meta text-accent-ink hover:underline"
                >
                  Edit
                </Link>
              </div>
            </div>
            <div className="p-4 sm:p-6 prose-consilium text-sm">
              <ArticlePreviewWithComments
                content={article.content}
                articleId={article.id}
                comments={comments}
                activeCommentId={activeCommentId}
                onCommentCreated={(c) => {
                  addComment(c)
                  setCommentsTab('comments')
                }}
                onSelectComment={(id) => {
                  setActiveCommentId(id)
                  if (id) setCommentsTab('comments')
                }}
                onAnchorsChange={setCommentAnchors}
              />
            </div>
          </div>

          {/* Actions + comments right panel - sticky so it stays visible while reading */}
          <div className="space-y-4 lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto">
            {/* Tab bar */}
            <div className="flex border border-rule">
              <button
                onClick={() => setCommentsTab('actions')}
                className={`flex-1 py-2 text-meta font-semibold transition-colors ${commentsTab === 'actions' ? 'bg-ink text-paper' : 'text-[var(--fg-faint)] hover:text-[var(--fg)]'}`}
              >
                Review
              </button>
              <button
                onClick={() => setCommentsTab('comments')}
                className={`flex-1 py-2 text-meta font-semibold transition-colors flex items-center justify-center gap-1.5 ${commentsTab === 'comments' ? 'bg-ink text-paper' : 'text-[var(--fg-faint)] hover:text-[var(--fg)]'}`}
              >
                
                Comments
                {comments.filter((c) => !c.resolved && !c.parentId).length > 0 && (
                  <span className="button--primary text-meta font-semibold px-1.5 py-0.5 leading-none">
                    {comments.filter((c) => !c.resolved && !c.parentId).length}
                  </span>
                )}
              </button>
            </div>

            {commentsTab === 'comments' ? (
              <div className="border border-rule overflow-hidden">
                <CommentsPanel
                  articleId={article.id}
                  comments={comments}
                  onCommentResolved={setCommentResolved}
                  onCommentAdded={addComment}
                  activeCommentId={activeCommentId}
                  onSelectComment={setActiveCommentId}
                  anchors={commentAnchors}
                  loadError={commentsError}
                />
              </div>
            ) : (
              <div className="space-y-4">
                {status === 'PENDING_REVIEW' && (
                  <Panel title="Review Actions">
                    <Tooltip content="Publish this article immediately: it will appear live on the public website" variant="editorial" side="left" maxWidth={260}>
                      <button
                        onClick={() => setPendingAct('approve')}
                        disabled={loading !== null}
                        className="flex min-h-[44px] w-full items-center justify-center gap-2 bg-[#1d6b3a] px-4 py-3 text-meta font-semibold text-white disabled:opacity-60 hover:bg-[#165530] transition-colors"
                      >
                        
                        {loading === 'approve' ? 'Publishing...' : 'Publish Now'}
                      </button>
                    </Tooltip>
                    <label className="mt-4 block text-meta font-semibold text-[var(--fg-faint)]">
                      Schedule for {EDITORIAL_TIME_ZONE_LABEL}
                    </label>
                    <input
                      type="datetime-local"
                      value={scheduledAt}
                      min={getEditorialScheduleMinInput()}
                      onChange={(e) => setScheduledAt(e.target.value)}
                      className="mt-2 min-h-[44px] w-full border border-rule bg-[var(--bg)] px-3 py-2 text-[var(--fg)] outline-none focus:border-ink"
                    />
                    <button
                      onClick={() => setPendingAct('schedule')}
                      disabled={loading !== null}
                      className="button--primary mt-3 flex min-h-[44px] w-full items-center justify-center gap-2 px-4 py-3 text-meta font-semibold disabled:opacity-60"
                    >
                      
                      {loading === 'schedule' ? 'Scheduling...' : 'Schedule'}
                    </button>
                    <label className="mt-5 block text-meta font-semibold text-[var(--fg-faint)]">
                      Feedback for writer
                    </label>
                    <textarea
                      value={returnNote}
                      onChange={(e) => setReturnNote(e.target.value)}
                      rows={5}
                      placeholder="What needs to be revised?"
                      className="mt-2 w-full resize-none border border-rule bg-[var(--bg)] px-3 py-2 text-[var(--fg)] outline-none focus:border-ink"
                    />
                    <button
                      onClick={() => act('return', { note: returnNote })}
                      disabled={loading !== null || !returnNote.trim()}
                      className="mt-3 flex min-h-[44px] w-full items-center justify-center gap-2 border border-warn px-4 py-3 text-meta font-semibold text-warn disabled:opacity-60"
                    >
                      
                      {loading === 'return' ? 'Requesting revisions...' : 'Request revisions'}
                    </button>
                  </Panel>
                )}

                {status === 'PUBLISHED' && (
                  <Panel title="Published Actions">
                    <Link
                      href={`/editorial/articles/${article.id}/corrections`}
                      className="flex min-h-[44px] w-full items-center justify-center gap-2 border border-rule px-4 py-2 text-meta font-semibold text-accent-ink hover:bg-wash transition-colors"
                    >
                      
                      Manage corrections
                    </Link>
                    <p className="mt-2 text-meta leading-relaxed text-[var(--fg-faint)]">
                      Issue a correction, clarification or update with a dated public note, or review this article&apos;s correction history.
                    </p>
                    <button
                      onClick={() => setPendingAct('unpublish')}
                      disabled={loading !== null}
                      className="mt-3 flex w-full items-center justify-center gap-2 border border-error px-4 py-2 text-meta font-semibold text-error disabled:opacity-60"
                    >
                      
                      Unpublish
                    </button>
                  </Panel>
                )}

                {/*
                  The brief lists PENDING_REVIEW, PUBLISHED, and APPROVED.
                  ArticleStatus has no APPROVED value (the enum is DRAFT,
                  PENDING_REVIEW, PUBLISHED, ARCHIVED, REJECTED, SCHEDULED), so the
                  realisable set is PENDING_REVIEW and PUBLISHED.
                */}
                {(status === 'PENDING_REVIEW' || status === 'PUBLISHED') && (
                  <CommendationEditor
                    articleId={article.id}
                    expectedUpdatedAt={revision}
                    onRevision={setRevision}
                    initialValue={article.editorialCommendation}
                  />
                )}

                {article.editorNote && (
                  <Panel title="Editor Note">
                    <p className="text-sm text-[var(--fg-muted)]">{article.editorNote}</p>
                  </Panel>
                )}

                <Panel title="Internal Notes">
                  {notes.length > 0 && (
                    <div className="mb-3 max-h-48 space-y-3 overflow-y-auto">
                      {notes.map((item) => (
                        <div key={item.id} className="text-meta">
                          <p className="font-semibold text-[var(--fg)]">{item.author.name}</p>
                          <p className="mt-1 text-[var(--fg-muted)]">{item.content}</p>
                          <p className="mt-1 text-[var(--fg-faint)]">{format(new Date(item.createdAt), 'd MMM, HH:mm')}</p>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="flex gap-2">
                    <input
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && addNote()}
                      placeholder="Add internal note..."
                      className="min-h-[44px] flex-1 border border-rule bg-[var(--bg)] px-3 py-2 text-[var(--fg)] outline-none focus:border-ink"
                    />
                    <button
                      onClick={addNote}
                      disabled={!note.trim() || loading === 'note'}
                      className="button--primary min-h-[44px] px-3 py-2 text-meta font-semibold disabled:opacity-60"
                    >
                      Add
                    </button>
                  </div>
                </Panel>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border border-rule p-4">
      <div className="mb-3 flex items-center gap-2 text-meta font-semibold text-[var(--fg)]">
        {title}
      </div>
      {children}
    </section>
  )
}

function IconToggle({ active, label, onClick }: { active: boolean; label: string; onClick: () => void }) {
  return (
    <Tooltip content={label} variant="editorial" side="bottom">
      <button onClick={onClick} aria-label={label} aria-pressed={active} className={`flex min-h-[44px] items-center border ${active ? 'border-gold bg-gold/10 text-gold' : 'border-rule text-[var(--fg-faint)] hover:text-gold'}`}>{label}</button>
    </Tooltip>
  )
}

function StatusPill({ status }: { status: string }) {
  const statusClass: Record<string, string> = {
    DRAFT: 'bg-[var(--bg-subtle)] text-[var(--fg-faint)]',
    PENDING_REVIEW: 'text-warn',
    PUBLISHED: 'text-ok',
    SCHEDULED: 'text-info',
    REJECTED: 'text-warn',
    ARCHIVED: 'bg-[var(--bg-subtle)] text-[var(--fg-faint)]',
  }
  return <span className={`px-2 py-0.5 text-meta font-semibold ${statusClass[status] ?? ''}`}>{articleStatusLabel(status)}</span>
}
