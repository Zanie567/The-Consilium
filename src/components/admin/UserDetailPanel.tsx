'use client'
import { articleStatusLabel } from '@/lib/articleStatusLabel'

import { useState, useEffect, useRef, useCallback } from 'react'
import { format, formatDistanceToNow } from 'date-fns'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { apiRequest, asApiError } from '@/lib/apiClient'
import { X, ChevronDown } from 'lucide-react'
import { roleLabel } from '@/lib/roleLabel'

// ─── Types ───────────────────────────────────────────────────────────────────

interface UserDetail {
  id: string
  name: string | null
  email: string
  role: string
  isActive: boolean
  isBanned: boolean
  bannedAt: string | null
  bannedReason: string | null
  bannedBy: string | null
  createdAt: string
  lastActiveAt: string | null
  lastLoginAt: string | null
  adminNotes: string | null
  _count: {
    articles: number
    comments: number
    warnings: number
    debateVotes: number
    bookmarks: number
    readingProgress: number
  }
  articles: {
    id: string
    title: string
    slug: string
    status: string
    viewCount: number
    createdAt: string
    publishedAt: string | null
    category: { name: string } | null
  }[]
  comments: {
    id: string
    body: string
    createdAt: string
    isHidden: boolean
    _count: { upvotedBy: number }
    article: { id: string; title: string; slug: string }
  }[]
  debateVotes: {
    id: string
    side: string
    createdAt: string
    debate: { id: string; title: string }
  }[]
  warnings: { id: string; reason: string; issuedBy: string; createdAt: string }[]
  notes: { id: string; note: string; authorId: string; authorName: string | null; createdAt: string }[]
  readingProgress: {
    id: string
    progress: number
    completed: boolean
    updatedAt: string
    article: { id: string; title: string; slug: string }
  }[]
}


// ─── Sub-components ──────────────────────────────────────────────────────────

function StatPill({ value, label }: { value: number; label: string }) {
  return (
    <div className="min-w-[4.5rem] border-t border-rule-strong pt-1.5">
      <span className="block text-base font-semibold leading-none text-ink tabular-nums">{value}</span>
      <span className="mt-1 block text-meta text-muted">{label}</span>
    </div>
  )
}

function StatusBadge({ isBanned }: { isBanned: boolean }) {
  return (
    <span className={`text-meta font-semibold px-2 py-0.5 ${isBanned ? 'text-error' : 'text-ok'}`}>
      {isBanned ? 'Banned' : 'Active'}
    </span>
  )
}

function ArticleStatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    PUBLISHED: 'text-ok',
    DRAFT: 'bg-[var(--border)] text-[var(--fg-faint)]',
    PENDING_REVIEW: 'text-warn',
    REJECTED: 'text-warn',
    ARCHIVED: 'bg-navy/30 text-[var(--fg-faint)]',
    SCHEDULED: 'text-info',
  }
  return (
    <span className={`text-[8px] font-semibold px-1.5 py-0.5 ${map[status] ?? ''}`}>
      {articleStatusLabel(status)}
    </span>
  )
}

// ─── Main panel ──────────────────────────────────────────────────────────────

interface Props {
  userId: string
  onClose: () => void
  onUserUpdated: () => void
  currentAdminId: string
}

type TabId = 'overview' | 'content' | 'activity'

export function UserDetailPanel({ userId, onClose, onUserUpdated, currentAdminId }: Props) {
  const [user, setUser] = useState<UserDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<TabId>('overview')

  // Action states
  const [roleOpen, setRoleOpen] = useState(false)
  const [roleLoading, setRoleLoading] = useState(false)
  const [warnOpen, setWarnOpen] = useState(false)
  const [warnReason, setWarnReason] = useState('')
  const [warnLoading, setWarnLoading] = useState(false)
  const [banOpen, setBanOpen] = useState(false)
  const [banReason, setBanReason] = useState('')
  const [banLoading, setBanLoading] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState('')
  const [deleteLoading, setDeleteLoading] = useState(false)
  const [noteText, setNoteText] = useState('')
  const [noteLoading, setNoteLoading] = useState(false)
  const [toast, setToast] = useState('')
  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const [hiddenComments, setHiddenComments] = useState<Set<string>>(new Set())

  const panelRef = useRef<HTMLDivElement>(null)
  const mutationInFlight = useRef(false)
  const [loadError, setLoadError] = useState('')

  const load = useCallback(() => {
    setLoading(true)
    setLoadError('')
    apiRequest<UserDetail>(`/api/admin/users/${userId}`)
      .then(setUser)
      .catch((error) => setLoadError(asApiError(error).message))
      .finally(() => setLoading(false))
  }, [userId])

  useEffect(() => { load() }, [load])

  // Close on Escape
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [onClose])

  const showToast = (msg: string, success = true) => {
    clearTimeout(toastTimer.current)
    setToast(msg)
    if (success) toastTimer.current = setTimeout(() => setToast(''), 3000)
  }

  // The panel only ASKS for a role change; this confirms it (see AdminUsersPage's ActionMenu).
  const [pendingRole, setPendingRole] = useState<string | null>(null)
  const requestRoleChange = (role: string) => { setRoleOpen(false); setPendingRole(role) }

  async function mutate(path: string, method: string, body: unknown, success: () => void, pending?: (value: boolean) => void) {
    if (mutationInFlight.current) return
    mutationInFlight.current = true
    pending?.(true)
    try {
      await apiRequest(path, {
        method,
        headers: { 'Content-Type': 'application/json' },
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      })
      success()
    } catch (error) {
      showToast(asApiError(error).message, false)
    } finally {
      mutationInFlight.current = false
      pending?.(false)
    }
  }

  const handleRoleChange = (role: string) => mutate(`/api/admin/users/${userId}/role`, 'PATCH', { role }, () => {
    setRoleOpen(false)
    showToast(`Role changed to ${role}`)
    load(); onUserUpdated()
  }, setRoleLoading)

  const handleWarn = () => {
    if (!warnReason.trim()) return
    return mutate(`/api/admin/users/${userId}/warn`, 'POST', { reason: warnReason }, () => {
      setWarnOpen(false); setWarnReason('')
      showToast('Warning sent')
      load(); onUserUpdated()
    }, setWarnLoading)
  }

  const handleBan = () => {
    if (!banReason.trim()) return
    return mutate(`/api/admin/users/${userId}/ban`, 'POST', { reason: banReason }, () => {
      setBanOpen(false); setBanReason('')
      showToast('Account banned')
      load(); onUserUpdated()
    }, setBanLoading)
  }

  const handleUnban = () => mutate(`/api/admin/users/${userId}/unban`, 'POST', undefined, () => {
    showToast('Account unbanned'); load(); onUserUpdated()
  }, setBanLoading)

  const handleDelete = () => {
    if (!user || deleteConfirm.toLowerCase() !== user.email.toLowerCase()) return
    return mutate(`/api/admin/users/${userId}`, 'DELETE', { confirmEmail: deleteConfirm }, () => {
      onClose(); onUserUpdated()
    }, setDeleteLoading)
  }

  const handleAddNote = () => {
    if (!noteText.trim()) return
    return mutate(`/api/admin/users/${userId}/notes`, 'POST', { note: noteText }, () => {
      setNoteText(''); load()
    }, setNoteLoading)
  }

  const handleDeleteNote = (noteId: string) => mutate(`/api/admin/users/${userId}/notes/${noteId}`, 'DELETE', undefined, load, setNoteLoading)

  const handleRemoveComment = (commentId: string) => mutate(`/api/admin/users/${userId}/comments/${commentId}`, 'DELETE', undefined, () => {
    setHiddenComments((prev) => new Set([...prev, commentId]))
    showToast('Comment removed')
  })

  if (loadError && !loading) {
    return <>
      <div className="fixed inset-0 z-40 bg-black/40" onClick={onClose} />
      <div className="fixed right-0 top-[var(--testing-banner-height,0px)] bottom-0 z-50 w-full max-w-[640px] bg-[var(--bg-elevated)] p-6">
        <p role="alert">{loadError}</p>
        <button onClick={load}>Retry user details</button>
        <button onClick={onClose}>Close user details</button>
      </div>
    </>
  }

  if (loading || !user) {
    return (
      <>
        <div className="fixed inset-0 z-40 bg-black/40" onClick={onClose} />
        <div className="fixed right-0 top-[var(--testing-banner-height,0px)] bottom-0 z-50 w-full max-w-[640px] bg-[var(--bg-elevated)] border-l border-rule flex items-center justify-center">
          <div className="space-y-3 w-64">
            <div className="h-6 bg-[var(--border)] animate-pulse" />
            <div className="h-4 bg-[var(--border)] animate-pulse w-3/4" />
            <div className="h-4 bg-[var(--border)] animate-pulse w-1/2" />
          </div>
        </div>
      </>
    )
  }

  const initials = (user.name || user.email).charAt(0).toUpperCase()
  const isSelf = user.id === currentAdminId

  return (
    <>
      <ConfirmDialog
        open={pendingRole !== null}
        title={`Change ${user.name ?? user.email}'s role?`}
        message={`${user.name ?? user.email} (${user.email}) changes from ${roleLabel(user.role)} to ${pendingRole ? roleLabel(pendingRole) : ""}. What they can open and do changes immediately, and they are emailed.`}
        confirmLabel={`Change to ${pendingRole}`}
        tone={pendingRole === 'ADMIN' ? 'danger' : 'default'}
        busy={roleLoading}
        onConfirm={() => {
          const role = pendingRole
          if (!role || roleLoading) return
          setPendingRole(null)
          void handleRoleChange(role)
        }}
        onCancel={() => setPendingRole(null)}
      />
      {/* Backdrop */}
      <div className="fixed inset-0 z-40 bg-black/40" onClick={onClose} />

      {/* Panel */}
      <div
        ref={panelRef}
        className="fixed right-0 top-[var(--testing-banner-height,0px)] bottom-0 z-50 w-full max-w-[640px] bg-[var(--bg-elevated)] border-l border-rule flex flex-col overflow-hidden"
      >
        {/* Toast */}
        {toast && (
          <div role="alert" className="absolute top-4 left-1/2 -translate-x-1/2 z-10 bg-[var(--bg-elevated)] text-ink text-meta font-semibold px-4 py-2 border border-rule-strong">
            {toast}
          </div>
        )}

        {/* Panel header */}
        <div className="flex-shrink-0 border-b border-rule-strong px-6 py-5">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 rounded-full bg-wash flex items-center justify-center text-accent-ink text-xl font-semibold shrink-0">
              {initials}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-ink font-semibold text-lg leading-tight font-serif">
                  {user.name ?? user.email}
                </h2>
                <span className="text-meta">{roleLabel(user.role)}</span>
                <StatusBadge isBanned={user.isBanned} />
              </div>
              <p className="text-muted text-meta mt-0.5">{user.email}</p>
              <p className="text-faint text-meta mt-0.5">Joined {format(new Date(user.createdAt), 'MMMM yyyy')}</p>
            </div>
            <button onClick={onClose} aria-label="Close user details" className="text-muted hover:text-ink transition-colors shrink-0 p-1">
              <X size={18} />
            </button>
          </div>

          {/* Action buttons */}
          {!isSelf && (
            <div className="flex items-center gap-2 mt-4 flex-wrap">
              {/* Change role */}
              <div className="relative">
                <button
                  onClick={() => setRoleOpen((o) => !o)}
                  disabled={roleLoading}
                  className="flex items-center gap-1.5 border border-rule text-[var(--fg)] text-meta font-semibold px-3 py-1.5 hover:border-ink transition-colors"
                >
                   Change Role <ChevronDown size={10} />
                </button>
                {roleOpen && (
                  <div className="absolute top-full left-0 mt-1 z-10 bg-[var(--bg-elevated)] border border-rule min-w-[120px]">
                    {['ADMIN', 'EDITOR', 'WRITER', 'GROWTH', 'READER'].filter((r) => r !== user.role).map((r) => (
                      <button
                        key={r}
                        onClick={() => requestRoleChange(r)}
                        className="w-full text-left px-4 py-2 text-meta text-[var(--fg)] hover:bg-wash hover:text-ink transition-colors"
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Warn */}
              <button
                onClick={() => setWarnOpen((o) => !o)}
                className="flex items-center gap-1.5 border border-rule text-warn text-meta font-semibold px-3 py-1.5 hover:bg-wash transition-colors"
              >
                 Warn
              </button>

              {/* Ban / Unban */}
              {user.isBanned ? (
                <button
                  onClick={handleUnban}
                  disabled={banLoading}
                  className="flex items-center gap-1.5 border border-rule text-ok text-meta font-semibold px-3 py-1.5 hover:bg-wash transition-colors"
                >
                   Unban
                </button>
              ) : (
                <button
                  onClick={() => setBanOpen((o) => !o)}
                  className="flex items-center gap-1.5 border border-rule text-error text-meta font-semibold px-3 py-1.5 hover:bg-wash transition-colors"
                >
                   Ban
                </button>
              )}

              {/* Delete */}
              {['EDITOR', 'WRITER', 'GROWTH', 'READER'].includes(user.role) && (
                <button
                  onClick={() => setDeleteOpen((o) => !o)}
                  className="flex items-center gap-1.5 border border-rule text-error text-meta font-semibold px-3 py-1.5 hover:bg-wash transition-colors"
                >
                   Delete
                </button>
              )}
            </div>
          )}

          {/* Inline forms */}
          {warnOpen && (
            <div className="mt-3 space-y-2 border border-rule p-3">
              <p className="text-warn text-meta font-semibold">Issue a warning</p>
              <textarea
                value={warnReason}
                onChange={(e) => setWarnReason(e.target.value)}
                placeholder="Reason for warning..."
                rows={2}
                className="w-full bg-[var(--bg)] border border-rule text-[var(--fg)] text-meta px-2 py-1.5 outline-none focus:border-warn resize-none"
              />
              <div className="flex gap-2">
                <button onClick={handleWarn} disabled={warnLoading || !warnReason.trim()} className="bg-[#8a5300] text-white text-meta font-semibold px-3 py-1.5 hover:bg-[#6e4200] disabled:opacity-40 transition-colors">
                  {warnLoading ? 'Sending...' : 'Send Warning'}
                </button>
                <button onClick={() => { setWarnOpen(false); setWarnReason('') }} className="text-[var(--fg-faint)] text-meta hover:text-[var(--fg)] transition-colors">Cancel</button>
              </div>
            </div>
          )}

          {banOpen && (
            <div className="mt-3 space-y-2 border border-rule p-3">
              <p className="text-error text-meta font-semibold">Ban this account</p>
              <textarea
                value={banReason}
                onChange={(e) => setBanReason(e.target.value)}
                placeholder="Reason for ban (visible to the user)..."
                rows={2}
                className="w-full bg-[var(--bg)] border border-rule text-[var(--fg)] text-meta px-2 py-1.5 outline-none focus:border-error resize-none"
              />
              <div className="flex gap-2">
                <button onClick={handleBan} disabled={banLoading || !banReason.trim()} className="bg-[#9b1c1c] text-white text-meta font-semibold px-3 py-1.5 hover:bg-[#7f1616] disabled:opacity-40 transition-colors">
                  {banLoading ? 'Banning...' : 'Confirm Ban'}
                </button>
                <button onClick={() => { setBanOpen(false); setBanReason('') }} className="text-[var(--fg-faint)] text-meta hover:text-[var(--fg)] transition-colors">Cancel</button>
              </div>
            </div>
          )}

          {deleteOpen && (
            <div className="mt-3 space-y-2 border border-rule p-3">
              <p className="text-error text-meta font-semibold">Permanently delete this account</p>
              <p className="text-error text-meta" data-testid="delete-consequence">
                This also permanently deletes all {user._count.articles} of their articles, including any that are published (they leave the public site and cannot be restored from Trash).
              </p>
              <p className="text-[var(--fg-faint)] text-meta">Type <span className="font-mono text-error">{user.email}</span> to confirm</p>
              <input
                type="email"
                value={deleteConfirm}
                onChange={(e) => setDeleteConfirm(e.target.value)}
                placeholder={user.email}
                className="w-full bg-[var(--bg)] border border-error text-[var(--fg)] text-meta px-2 py-1.5 outline-none focus:border-error"
              />
              <div className="flex gap-2">
                <button onClick={handleDelete} disabled={deleteLoading || deleteConfirm.toLowerCase() !== user.email.toLowerCase()} className="bg-[#9b1c1c] text-white text-meta font-semibold px-3 py-1.5 hover:bg-[#7f1616] disabled:opacity-40 transition-colors">
                  {deleteLoading ? 'Deleting...' : 'Delete Account'}
                </button>
                <button onClick={() => { setDeleteOpen(false); setDeleteConfirm('') }} className="text-[var(--fg-faint)] text-meta hover:text-[var(--fg)] transition-colors">Cancel</button>
              </div>
            </div>
          )}
        </div>

        {/* Stats strip */}
        <div className="flex-shrink-0 border-b border-rule px-4 py-3">
          <div className="flex gap-2 flex-wrap">
            <StatPill value={user._count.articles} label="Articles" />
            <StatPill value={user._count.comments} label="Comments" />
            <StatPill value={user._count.debateVotes} label="Votes" />
            <StatPill value={user._count.readingProgress} label="Read" />
            <StatPill value={user._count.warnings} label="Warnings" />
            <StatPill value={user._count.bookmarks} label="Saved" />
          </div>
        </div>

        {/* Tabs */}
        <div className="flex-shrink-0 border-b border-rule">
          <div className="flex">
            {(['overview', 'content', 'activity'] as TabId[]).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-5 py-3 text-meta font-semibold border-b-2 transition-colors ${
                  activeTab === tab ? 'border-gold text-gold' : 'border-transparent text-[var(--fg-faint)] hover:text-[var(--fg)]'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {/* Tab content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">

          {/* OVERVIEW TAB */}
          {activeTab === 'overview' && (
            <>
              {/* Account details */}
              <section>
                <h3 className="text-[var(--fg)] font-semibold text-meta mb-3">Account Details</h3>
                <dl className="space-y-1.5 text-sm">
                  <div className="flex gap-3"><dt className="text-[var(--fg-faint)] w-28 shrink-0">Email</dt><dd className="text-[var(--fg)]">{user.email}</dd></div>
                  <div className="flex gap-3"><dt className="text-[var(--fg-faint)] w-28 shrink-0">Role</dt><dd>{roleLabel(user.role)}</dd></div>
                  <div className="flex gap-3"><dt className="text-[var(--fg-faint)] w-28 shrink-0">Joined</dt><dd className="text-[var(--fg)]">{format(new Date(user.createdAt), 'd MMM yyyy')}</dd></div>
                  <div className="flex gap-3"><dt className="text-[var(--fg-faint)] w-28 shrink-0">Last Active</dt><dd className="text-[var(--fg)]">{user.lastActiveAt ? formatDistanceToNow(new Date(user.lastActiveAt), { addSuffix: true }) : 'Never'}</dd></div>
                  <div className="flex gap-3"><dt className="text-[var(--fg-faint)] w-28 shrink-0">Last Login</dt><dd className="text-[var(--fg)]">{user.lastLoginAt ? format(new Date(user.lastLoginAt), 'd MMM yyyy HH:mm') : 'Never'}</dd></div>
                  {user.isBanned && (
                    <>
                      <div className="flex gap-3"><dt className="text-[var(--fg-faint)] w-28 shrink-0">Banned At</dt><dd className="text-error">{user.bannedAt ? format(new Date(user.bannedAt), 'd MMM yyyy HH:mm') : 'Unknown'}</dd></div>
                      <div className="flex gap-3"><dt className="text-[var(--fg-faint)] w-28 shrink-0">Ban Reason</dt><dd className="text-error">{user.bannedReason}</dd></div>
                    </>
                  )}
                </dl>
              </section>

              {/* Warnings */}
              <section>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-[var(--fg)] font-semibold text-meta">
                    Warnings ({user.warnings.length})
                  </h3>
                  {!isSelf && (
                    <button
                      onClick={() => setWarnOpen((o) => !o)}
                      className="flex items-center gap-1 text-warn text-meta font-semibold hover:text-warn transition-colors"
                    >
                       Issue Warning
                    </button>
                  )}
                </div>
                {user.warnings.length === 0 ? (
                  <p className="text-[var(--fg-faint)] text-meta">No warnings issued.</p>
                ) : (
                  <div className="space-y-2">
                    {user.warnings.map((w) => (
                      <div key={w.id} className="border border-rule p-3">
                        <p className="text-[var(--fg)] text-meta leading-relaxed">{w.reason}</p>
                        <p className="text-warn text-meta mt-1">
                          Issued by {w.issuedBy} on {format(new Date(w.createdAt), 'd MMM yyyy HH:mm')}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Admin notes */}
              <section>
                <h3 className="text-[var(--fg)] font-semibold text-meta mb-3">
                  Admin Notes (private)
                </h3>
                <div className="space-y-2 mb-3">
                  {user.notes.length === 0 ? (
                    <p className="text-[var(--fg-faint)] text-meta">No notes yet.</p>
                  ) : (
                    user.notes.map((n) => (
                      <div key={n.id} className="flex items-start gap-2 bg-navy/20 border border-rule p-3">
                        <div className="flex-1">
                          <p className="text-[var(--fg)] text-meta leading-relaxed">{n.note}</p>
                          <p className="text-[var(--fg-faint)] text-meta mt-1">
                            {n.authorName ?? n.authorId} on {format(new Date(n.createdAt), 'd MMM yyyy HH:mm')}
                          </p>
                        </div>
                        <button
                          onClick={() => handleDeleteNote(n.id)}
                          disabled={noteLoading}
                          className="text-[var(--fg-faint)] hover:text-error transition-colors shrink-0"
                          aria-label="Delete note"
                        >
                          <X size={12} />
                        </button>
                      </div>
                    ))
                  )}
                </div>
                <div className="space-y-2">
                  <textarea
                    value={noteText}
                    onChange={(e) => setNoteText(e.target.value)}
                    placeholder="Add a private admin note..."
                    rows={2}
                    className="w-full bg-[var(--bg)] border border-rule text-[var(--fg)] text-meta px-2 py-1.5 outline-none focus:border-ink resize-none"
                  />
                  <button
                    onClick={handleAddNote}
                    disabled={noteLoading || !noteText.trim()}
                    className="flex items-center gap-1.5 bg-[var(--bg)] border border-rule text-[var(--fg-muted)] text-meta font-semibold px-3 py-1.5 hover:border-ink hover:text-ink disabled:opacity-40 transition-colors"
                  >
                     {noteLoading ? 'Saving...' : 'Add Note'}
                  </button>
                </div>
              </section>
            </>
          )}

          {/* CONTENT TAB */}
          {activeTab === 'content' && (
            <>
              {/* Articles */}
              <section>
                <h3 className="text-[var(--fg)] font-semibold text-meta mb-3">
                  Articles ({user.articles.length})
                </h3>
                {user.articles.length === 0 ? (
                  <p className="text-[var(--fg-faint)] text-meta">No articles.</p>
                ) : (
                  <div className="space-y-1.5">
                    {user.articles.map((a) => (
                      <a
                        key={a.id}
                        href={`/editorial/articles/${a.id}/edit`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-3 p-2 bg-[var(--bg)] border border-rule hover:border-ink transition-colors group"
                      >
                        <div className="flex-1 min-w-0">
                          <p className="text-[var(--fg)] text-meta font-semibold group-hover:text-ink transition-colors line-clamp-1">{a.title}</p>
                          <div className="flex items-center gap-2 mt-0.5">
                            {a.category && <span className="text-accent-ink text-[8px] font-semibold">{a.category.name}</span>}
                            <span className="text-[var(--fg-faint)] text-meta">{format(new Date(a.createdAt), 'd MMM yyyy')}</span>
                          </div>
                        </div>
                        <div className="shrink-0 flex items-center gap-2">
                          <ArticleStatusBadge status={a.status} />
                          <span className="text-[var(--fg-faint)] text-meta flex items-center gap-0.5">{a.viewCount}</span>
                        </div>
                      </a>
                    ))}
                  </div>
                )}
              </section>

              {/* Comments */}
              <section>
                <h3 className="text-[var(--fg)] font-semibold text-meta mb-3">
                  Comments ({user.comments.length})
                </h3>
                {user.comments.length === 0 ? (
                  <p className="text-[var(--fg-faint)] text-meta">No comments.</p>
                ) : (
                  <div className="space-y-2">
                    {user.comments.filter((c) => !hiddenComments.has(c.id)).map((c) => (
                      <div key={c.id} className="flex gap-3 p-3 bg-[var(--bg)] border border-rule">
                        <div className="flex-1 min-w-0">
                          <a href={`/articles/${c.article.slug}#comments`} target="_blank" rel="noopener noreferrer"
                            className="text-accent-ink text-meta font-semibold hover:underline line-clamp-1 block">
                            {c.article.title}
                          </a>
                          <p className="text-[var(--fg)] text-meta mt-0.5 line-clamp-2">{c.body}</p>
                          <div className="flex items-center gap-3 mt-1 text-meta text-[var(--fg-faint)]">
                            <span>{format(new Date(c.createdAt), 'd MMM yyyy')}</span>
                            {c._count.upvotedBy > 0 && <span>{c._count.upvotedBy} upvotes</span>}
                          </div>
                        </div>
                        <button
                          onClick={() => handleRemoveComment(c.id)}
                          className="shrink-0 text-[var(--fg-faint)] hover:text-error transition-colors"
                          title="Remove comment"
                        >Remove</button>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </>
          )}

          {/* ACTIVITY TAB */}
          {activeTab === 'activity' && (
            <>
              {/* Debate votes */}
              <section>
                <h3 className="text-[var(--fg)] font-semibold text-meta mb-3">Debate Votes</h3>
                {user.debateVotes.length === 0 ? (
                  <p className="text-[var(--fg-faint)] text-meta">No votes.</p>
                ) : (
                  <div className="space-y-1.5">
                    {user.debateVotes.map((v) => (
                      <div key={v.id} className="flex items-center gap-3 p-2 bg-[var(--bg)] border border-rule">
                        <span className={`shrink-0 text-[8px] font-semibold px-1.5 py-0.5 ${v.side === 'FOR' ? 'text-ok' : 'text-error'}`}>
                          {v.side}
                        </span>
                        <p className="flex-1 text-[var(--fg)] text-meta line-clamp-1">{v.debate.title}</p>
                        <span className="shrink-0 text-[var(--fg-faint)] text-meta">{format(new Date(v.createdAt), 'd MMM yyyy')}</span>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Reading history */}
              <section>
                <h3 className="text-[var(--fg)] font-semibold text-meta mb-3">Reading History (recent 20)</h3>
                {user.readingProgress.length === 0 ? (
                  <p className="text-[var(--fg-faint)] text-meta">No reading history.</p>
                ) : (
                  <div className="space-y-1.5">
                    {user.readingProgress.map((r) => (
                      <div key={r.id} className="flex items-center gap-3 p-2 bg-[var(--bg)] border border-rule">
                        <div className="flex-1 min-w-0">
                          <p className="text-[var(--fg)] text-meta line-clamp-1">{r.article.title}</p>
                          <p className="text-[var(--fg-faint)] text-meta mt-0.5">{formatDistanceToNow(new Date(r.updatedAt), { addSuffix: true })}</p>
                        </div>
                        <div className="shrink-0 flex flex-col items-end gap-1">
                          <span className="text-meta text-[var(--fg-faint)]">{Math.round(r.progress)}%</span>
                          <div className="w-16 h-0.5 bg-[var(--border)]">
                            <div className="h-full bg-accent-ink" style={{ width: `${r.progress}%` }} />
                          </div>
                        </div>
                        {r.completed && <span className="text-[8px] text-ok font-semibold shrink-0">Read</span>}
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Activity timeline */}
              <section>
                <h3 className="text-[var(--fg)] font-semibold text-meta mb-3">Recent Activity</h3>
                {(() => {
                  const events = [
                    ...user.articles.slice(0, 5).map((a) => ({ date: a.createdAt, type: 'article', label: `Published "${a.title}"` })),
                    ...user.comments.slice(0, 5).map((c) => ({ date: c.createdAt, type: 'comment', label: `Commented on "${c.article.title}"` })),
                    ...user.debateVotes.slice(0, 5).map((v) => ({ date: v.createdAt, type: 'vote', label: `Voted ${v.side} in "${v.debate.title}"` })),
                  ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).slice(0, 15)

                  if (events.length === 0) return <p className="text-[var(--fg-faint)] text-meta">No activity recorded.</p>

                  return (
                    <div className="space-y-2">
                      {events.map((e, i) => (
                        <div key={i} className="flex items-start gap-3">
                          <div className={`w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 ${
                            e.type === 'article' ? 'bg-accent-ink' : e.type === 'comment' ? 'bg-info' : 'bg-ok'
                          }`} />
                          <div className="flex-1 min-w-0">
                            <p className="text-[var(--fg)] text-meta line-clamp-1">{e.label}</p>
                            <p className="text-[var(--fg-faint)] text-meta">{formatDistanceToNow(new Date(e.date), { addSuffix: true })}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )
                })()}
              </section>
            </>
          )}
        </div>
      </div>
    </>
  )
}
