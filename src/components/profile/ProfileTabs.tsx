'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { roleLabel } from '@/lib/roleLabel'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { signOut } from 'next-auth/react'
import { format } from 'date-fns'
import { X } from 'lucide-react'
import { readTimeLabel } from '@/lib/readTime'
import { getInitials } from '@/lib/authorUtils'
import { apiRequest, asApiError } from '@/lib/apiClient'
import { MAX_AVATAR_BYTES, MAX_BIO_LENGTH } from '@/lib/constants'
import { DisplayTitlesPicker } from '@/components/profile/DisplayTitlesPicker'
import { ProfilePreview } from '@/components/profile/ProfilePreview'
import { DifferingDetails, LinkedProfileBanner } from '@/components/profile/SharedProfileNotices'
import {
  previewPublicProfile,
  sameShared,
  type ProfileEditorState,
  type SharedField,
  type SharedProfileView,
} from '@/lib/profileFields'

// ─── Types ───────────────────────────────────────────────────────────────────

interface ArticleSnippet {
  id: string
  title: string
  slug: string
  excerpt: string | null
  coverImage: string | null
  publishedAt: string | null
  content: string
  author: { name: string | null }
  category: { name: string } | null
}

interface ReadingHistoryItem {
  id: string
  progress: number
  completed: boolean
  updatedAt: string
  article: ArticleSnippet
}

interface SavedArticleItem {
  id: string
  createdAt: string
  article: ArticleSnippet
}

interface DebateVoteItem {
  id: string
  side: 'FOR' | 'AGAINST'
  createdAt: string
  forCount: number
  againstCount: number
  forPct: number
  againstPct: number
  debate: {
    id: string
    title: string
    description: string | null
    isActive: boolean
    closesAt: string | null
    forArticle: { id: string; title: string; slug: string }
    againstArticle: { id: string; title: string; slug: string }
    _count: { votes: number }
  }
}

interface CommentItem {
  id: string
  body: string
  upvotes: number
  createdAt: string
  article: { id: string; title: string; slug: string; category: { name: string } | null }
  _count: { upvotedBy: number }
}

interface Stats {
  totalRead: number
  totalInProgress: number
  totalDebateVotes: number
  totalComments: number
  totalSaved: number
  readingStreak: number
  favouriteCategory: string | null
  readingTimeSavedMins: number
}

type TabId = 'history' | 'reading' | 'saved' | 'debates' | 'comments' | 'settings'

const TABS: { id: TabId; label: string }[] = [
  { id: 'history',  label: 'Reading History' },
  { id: 'reading',  label: 'Currently Reading' },
  { id: 'saved',    label: 'Saved Articles' },
  { id: 'debates',  label: 'Debate Votes' },
  { id: 'comments', label: 'My Comments' },
  { id: 'settings', label: 'Account Settings' },
]

// ─── Small shared components ─────────────────────────────────────────────────

function ArticleThumbnail({ src, title }: { src: string | null; title: string }) {
  return (
    <div className="relative w-16 h-14 shrink-0 overflow-hidden bg-[var(--bg-subtle)]">
      {src ? (
        <Image src={src} alt={title} fill className="object-cover" sizes="64px" />
      ) : (
        <div className="absolute inset-0" aria-hidden="true" />
      )}
    </div>
  )
}

function EmptyState({ title, body, cta }: { title: string; body: string; cta?: React.ReactNode }) {
  return (
    <div className="border-t border-rule py-8">
      <p className="text-[1.25rem] font-semibold text-ink mb-1 font-serif">{title}</p>
      <p className="text-muted text-ui mb-5">{body}</p>
      {cta}
    </div>
  )
}

function TabLoader() {
  return (
    <div className="space-y-3 py-4">
      {[1, 2, 3].map((i) => (
        <div key={i} className="h-20 border-b border-rule bg-[var(--bg-subtle)]" />
      ))}
    </div>
  )
}

function TabError({ message }: { message: string }) {
  return (
    <div role="alert" className="border border-rule px-4 py-5 text-sm text-error">
      {message}
    </div>
  )
}

// ─── Tab content panels ───────────────────────────────────────────────────────

function ReadingHistoryTab() {
  const [items, setItems] = useState<ReadingHistoryItem[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [page, setPage] = useState(1)
  const [pages, setPages] = useState(1)

  useEffect(() => {
    // Paging quickly can leave an earlier request in flight; whichever settles
    // last would otherwise win, showing the wrong page or a stale error.
    let cancelled = false
    setLoading(true)
    setLoadError('')
    apiRequest<{ items?: ReadingHistoryItem[]; pages?: number }>(`/api/profile/reading-history?page=${page}`)
      .then((d) => { if (cancelled) return; setItems(d.items ?? []); setPages(d.pages ?? 1) })
      .catch((reason) => { if (!cancelled) setLoadError(asApiError(reason).message) })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [page])

  if (loading) return <TabLoader />
  if (loadError) return <TabError message={loadError} />
  if (items.length === 0) {
    return (
      <EmptyState

        title="No articles read yet"
        body="Articles you finish reading will appear here."
        cta={
          <Link href="/" className="button">
            Browse Articles
          </Link>
        }
      />
    )
  }

  return (
    <div>
      <div className="space-y-3">
        {items.map(({ id, updatedAt, article }) => (
          <Link
            key={id}
            href={`/articles/${article.slug}`}
            className="flex items-center gap-4 py-3 border-b border-rule group"
          >
            <ArticleThumbnail src={article.coverImage} title={article.title} />
            <div className="flex-1 min-w-0">
              {article.category && (
                <p className="text-accent-ink text-meta font-bold mb-0.5">{article.category.name}</p>
              )}
              <p className="text-[var(--fg)] font-semibold text-sm leading-snug group-hover:text-accent-ink transition-colors line-clamp-1 font-serif">
                {article.title}
              </p>
              <p className="text-[var(--fg-faint)] text-meta mt-0.5">{article.author.name}</p>
            </div>
            <div className="shrink-0 text-right">
              <span className="text-[var(--fg-faint)] text-meta block">{format(new Date(updatedAt), 'd MMM yyyy')}</span>
              <span className="text-accent-ink text-meta font-semibold flex items-center gap-1 justify-end mt-1">
                 Read
              </span>
            </div>
          </Link>
        ))}
      </div>
      {pages > 1 && (
        <div className="flex items-center justify-center gap-3 mt-6">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1}
            className="text-xs font-bold text-[var(--fg-faint)] hover:text-accent-ink disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          >
            Previous
          </button>
          <span className="text-[var(--fg-faint)] text-xs">{page} / {pages}</span>
          <button
            onClick={() => setPage((p) => Math.min(pages, p + 1))}
            disabled={page === pages}
            className="text-xs font-bold text-[var(--fg-faint)] hover:text-accent-ink disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          >
            Next
          </button>
        </div>
      )}
    </div>
  )
}

function CurrentlyReadingTab() {
  const [items, setItems] = useState<ReadingHistoryItem[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  useEffect(() => {
    setLoading(true)
    setLoadError('')
    apiRequest<ReadingHistoryItem[]>('/api/reading-progress')
      .then((data) => { if (Array.isArray(data)) setItems(data) })
      .catch((reason) => setLoadError(asApiError(reason).message))
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <TabLoader />
  if (loadError) return <TabError message={loadError} />
  if (items.length === 0) {
    return (
      <EmptyState

        title="Nothing in progress"
        body="Start reading an article and come back here to pick up where you left off."
        cta={
          <Link href="/" className="button">
            Browse Articles
          </Link>
        }
      />
    )
  }

  return (
    <div className="space-y-3">
      {items.map((item) => (
        <Link
          key={item.article.id}
          href={`/articles/${item.article.slug}`}
          className="flex items-center gap-4 py-3 border-b border-rule group"
        >
          <ArticleThumbnail src={item.article.coverImage} title={item.article.title} />
          <div className="flex-1 min-w-0">
            {item.article.category && (
              <p className="text-accent-ink text-meta font-bold mb-0.5">{item.article.category.name}</p>
            )}
            <p className="text-[var(--fg)] font-semibold text-sm leading-snug group-hover:text-accent-ink transition-colors line-clamp-1 font-serif">
              {item.article.title}
            </p>
            <p className="text-[var(--fg-faint)] text-meta mt-0.5">{item.article.author.name}</p>
          </div>
          <div className="shrink-0 flex flex-col items-end gap-1">
            <span className="text-[var(--fg-faint)] text-meta font-semibold">{Math.round(item.progress)}%</span>
            <div className="w-20 h-1 bg-[var(--border)] overflow-hidden">
              <div className="h-full bg-gold transition-all" style={{ width: `${Math.min(item.progress, 100)}%` }} />
            </div>
          </div>
        </Link>
      ))}
    </div>
  )
}

function SavedArticlesTab() {
  const [items, setItems] = useState<SavedArticleItem[]>([])
  const [loading, setLoading] = useState(true)
  const [removing, setRemoving] = useState<string | null>(null)
  const [actionError, setActionError] = useState('')

  const load = useCallback(() => {
    setLoading(true)
    setActionError('')
    apiRequest<SavedArticleItem[]>('/api/profile/saved-articles')
      .then((data) => { if (Array.isArray(data)) setItems(data) })
      .catch((reason) => setActionError(asApiError(reason).message))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => { load() }, [load])

  const handleRemove = async (articleId: string) => {
    setRemoving(articleId)
    setActionError('')
    try {
      await apiRequest(`/api/profile/saved-articles?articleId=${articleId}`, { method: 'DELETE' })
      setItems((prev) => prev.filter((item) => item.article.id !== articleId))
    } catch (reason) {
      setActionError(asApiError(reason).message)
    } finally {
      setRemoving(null)
    }
  }

  if (loading) return <TabLoader />
  if (actionError && items.length === 0) return <TabError message={actionError} />
  if (items.length === 0) {
    return (
      <EmptyState

        title="No saved articles yet"
        body="Bookmark articles while reading to find them here."
        cta={
          <Link href="/" className="button">
            Browse Articles
          </Link>
        }
      />
    )
  }

  return (
    <div className="space-y-3">
      {actionError && <TabError message={actionError} />}
      {items.map(({ id, createdAt, article }) => (
        <div key={id} className="flex items-center gap-4 py-3 border-b border-rule group">
          <ArticleThumbnail src={article.coverImage} title={article.title} />
          <div className="flex-1 min-w-0">
            {article.category && (
              <p className="text-accent-ink text-meta font-bold mb-0.5">{article.category.name}</p>
            )}
            <Link href={`/articles/${article.slug}`}>
              <p className="text-[var(--fg)] font-semibold text-sm leading-snug hover:text-accent-ink transition-colors line-clamp-1 font-serif">
                {article.title}
              </p>
            </Link>
            <p className="text-[var(--fg-faint)] text-meta mt-0.5">
              {article.author.name}
              {article.content && <span className="ml-2 text-[var(--fg-faint)]">{readTimeLabel(article.content)}</span>}
            </p>
          </div>
          <div className="shrink-0 flex flex-col items-end gap-2">
            <span className="text-[var(--fg-faint)] text-meta">{format(new Date(createdAt), 'd MMM yyyy')}</span>
            <button
              onClick={() => handleRemove(article.id)}
              disabled={removing === article.id}
              className="flex h-8 items-center text-[var(--fg-faint)] hover:text-error transition-colors opacity-100 sm:opacity-0 sm:group-hover:opacity-100 disabled:opacity-50"
              aria-label="Remove bookmark"
            >Remove</button>
          </div>
        </div>
      ))}
    </div>
  )
}

function DebateVotesTab() {
  const [items, setItems] = useState<DebateVoteItem[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  useEffect(() => {
    setLoading(true)
    setLoadError('')
    apiRequest<DebateVoteItem[]>('/api/profile/debate-votes')
      .then((data) => { if (Array.isArray(data)) setItems(data) })
      .catch((reason) => setLoadError(asApiError(reason).message))
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <TabLoader />
  if (loadError) return <TabError message={loadError} />
  if (items.length === 0) {
    return (
      <EmptyState

        title="No debate votes yet"
        body="Vote in an Opinion Debate and your votes will be recorded here."
        cta={
          <Link href="/opinion-debate" className="button">
            View Debates
          </Link>
        }
      />
    )
  }

  return (
    <div className="space-y-4">
      {items.map((item) => {
        const isFor = item.side === 'FOR'
        const winningPct = isFor ? item.forPct : item.againstPct
        const winning = winningPct > 50

        return (
          <div key={item.id} className="border border-rule p-4">
            <div className="flex items-start justify-between gap-4 mb-3">
              <div className="flex-1 min-w-0">
                <p className="text-[var(--fg)] font-bold text-sm leading-snug font-serif">
                  {item.debate.title}
                </p>
                <p className="text-[var(--fg-faint)] text-meta mt-1">{format(new Date(item.createdAt), 'd MMM yyyy')}</p>
              </div>
              <span className={`shrink-0 text-meta font-bold px-2 py-0.5 ${isFor ? 'text-ok' : 'text-error'}`}>
                Voted {isFor ? 'For' : 'Against'}
              </span>
            </div>

            {/* Vote bar */}
            <div className="flex items-center gap-2 text-meta mb-2">
              <span className="text-ok font-bold w-8 text-right">{item.forPct}%</span>
              <div className="flex-1 h-1.5 bg-[var(--border)] overflow-hidden flex">
                <div className="h-full bg-navy dark:bg-cream transition-all" style={{ width: `${item.forPct}%` }} />
                <div className="h-full bg-gold transition-all flex-1" />
              </div>
              <span className="text-error font-bold w-8">{item.againstPct}%</span>
            </div>

            <div className="flex items-center gap-4 text-meta text-[var(--fg-faint)]">
              <span>{item.debate._count.votes} votes total</span>
              {winning && <span className="text-accent-ink font-semibold">Your side is winning</span>}
              <Link href="/opinion-debate" className="ml-auto flex items-center gap-1 hover:text-accent-ink transition-colors">
                View debate 
              </Link>
            </div>
          </div>
        )
      })}
    </div>
  )
}

function MyCommentsTab() {
  const [items, setItems] = useState<CommentItem[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  useEffect(() => {
    setLoading(true)
    setLoadError('')
    apiRequest<CommentItem[]>('/api/profile/comments')
      .then((data) => { if (Array.isArray(data)) setItems(data) })
      .catch((reason) => setLoadError(asApiError(reason).message))
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <TabLoader />
  if (loadError) return <TabError message={loadError} />
  if (items.length === 0) {
    return (
      <EmptyState

        title="No comments yet"
        body="Join the conversation by leaving a comment on any article."
        cta={
          <Link href="/" className="button">
            Browse Articles
          </Link>
        }
      />
    )
  }

  return (
    <div className="space-y-3">
      {items.map((item) => (
        <div key={item.id} className="border border-rule p-4">
          <div className="flex items-start justify-between gap-4 mb-2">
            <div className="flex-1 min-w-0">
              {item.article.category && (
                <p className="text-accent-ink text-meta font-bold mb-0.5">{item.article.category.name}</p>
              )}
              <Link href={`/articles/${item.article.slug}`} className="text-[var(--fg-muted)] text-xs font-semibold hover:text-accent-ink transition-colors line-clamp-1">
                {item.article.title}
              </Link>
            </div>
            <span className="shrink-0 text-[var(--fg-faint)] text-meta">{format(new Date(item.createdAt), 'd MMM yyyy')}</span>
          </div>
          <p className="text-[var(--fg)] text-sm leading-relaxed line-clamp-3">{item.body}</p>
          {item._count.upvotedBy > 0 && (
            <p className="text-[var(--fg-faint)] text-meta mt-2">{item._count.upvotedBy} upvote{item._count.upvotedBy !== 1 ? 's' : ''}</p>
          )}
        </div>
      ))}
    </div>
  )
}

function AccountSettingsTab({
  editor,
  email,
  role,
  initialTitles,
  fallbackLabel,
  authorPath,
  onNameChange,
  onImageChange,
}: {
  /** Name, bio and photo as saved: the shared contributor profile when there is a linked team profile. */
  editor: ProfileEditorState
  email: string
  role: string
  initialTitles: string[]
  fallbackLabel: string | null
  /** The public author page for this account, or null when it is not meant to have one. */
  authorPath: string | null
  onNameChange: (name: string) => void
  onImageChange: (image: string | null) => void
}) {
  const router = useRouter()
  // `saved` is what the server last confirmed; it is also the `expected` value sent with a change,
  // so a save made elsewhere in the meantime (another tab, the Team Profile, an administrator) is
  // refused instead of silently overwritten.
  const [savedView, setSavedView] = useState<SharedProfileView>(editor.view)
  const [name, setName] = useState(editor.view.values.name ?? '')
  const [bio, setBio] = useState(editor.view.values.bio ?? '')
  const image = savedView.values.image
  const linked = savedView.linked
  const [titles, setTitles] = useState<string[]>(initialTitles)
  // Titles are admin-write. The control is read-only for everyone else; the server
  // refuses the field from a non-admin regardless of what this renders.
  const canEditTitles = role === 'ADMIN'
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [imageError, setImageError] = useState('')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [choiceMessage, setChoiceMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const nameDirty = !sameShared(name, savedView.values.name)
  const bioDirty = !sameShared(bio, savedView.values.bio)

  const [deleteOpen, setDeleteOpen] = useState(false)
  const [confirmEmail, setConfirmEmail] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  const [copied, setCopied] = useState(false)
  const [copyError, setCopyError] = useState('')
  // Read after mount: rendering window.location.origin directly made the server HTML ('')
  // differ from the first client render, a hydration error (React #418) in production.
  const [origin, setOrigin] = useState('')
  useEffect(() => setOrigin(window.location.origin), [])

  // Saving the avatar is two steps: upload the file, then store the URL it
  // returns. The URL is never typed by the user — the account route only accepts
  // files from our own avatars bucket.
  const sendShared = async (fields: Partial<Record<SharedField, string | null>>, extra: Record<string, unknown> = {}) => {
    const expected = Object.fromEntries(Object.keys(fields).map((field) => [field, savedView.values[field as SharedField]]))
    const data = await apiRequest<{ name?: string | null; profile: SharedProfileView }>('/api/profile/account', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...Object.fromEntries(Object.entries(fields).map(([field, value]) => [field, value ?? ''])),
        expected,
        ...extra,
      }),
    })
    setSavedView(data.profile)
    // Fields not in this save keep what the person is typing.
    if ('name' in fields) setName(data.profile.values.name ?? '')
    if ('bio' in fields) setBio(data.profile.values.bio ?? '')
    onImageChange(data.profile.values.image)
    if (data.profile.values.name) onNameChange(data.profile.values.name)
    return data
  }

  const persistImage = async (nextImage: string | null) => {
    await sendShared({ image: nextImage })
    // Server-rendered copies (author page, Our Team, bylines) read the saved photo.
    router.refresh()
  }

  // A choice in "Some details still differ": saved straight away, one field at a time.
  const chooseVersion = async (field: SharedField, value: string | null) => {
    setChoiceMessage(null)
    setUploading(true)
    try {
      if (field === 'image') await persistImage(value)
      else await sendShared({ [field]: value })
      setChoiceMessage({ ok: true, text: 'Saved. That detail is now the same everywhere.' })
    } catch (reason) {
      setChoiceMessage({ ok: false, text: asApiError(reason).message })
    } finally {
      setUploading(false)
    }
  }

  const handleImageSelected = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    // Clear the input straight away so picking the same file twice still fires.
    event.target.value = ''
    if (!file) return

    setImageError('')
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setImageError('Profile photos must be JPEG, PNG or WebP.')
      return
    }
    // Mirrors the server cap for the avatars bucket, so an oversized file fails
    // here instead of after a long upload.
    if (file.size > MAX_AVATAR_BYTES) {
      setImageError(`That image is too large (max ${MAX_AVATAR_BYTES / (1024 * 1024)} MB).`)
      return
    }

    setUploading(true)
    try {
      const form = new FormData()
      form.append('file', file)
      form.append('bucket', 'avatars')
      const { url } = await apiRequest<{ url: string }>('/api/upload', {
        method: 'POST',
        body: form,
      })
      await persistImage(url)
    } catch (reason) {
      setImageError(asApiError(reason).message)
    } finally {
      setUploading(false)
    }
  }

  const handleRemoveImage = async () => {
    setImageError('')
    setUploading(true)
    try {
      await persistImage(null)
    } catch (reason) {
      setImageError(asApiError(reason).message)
    } finally {
      setUploading(false)
    }
  }

  const handleSave = async () => {
    setSaving(true)
    setSaveError('')
    try {
      // Only what was changed is sent: an untouched field is never rewritten on either record.
      await sendShared(
        { ...(nameDirty ? { name } : {}), ...(bioDirty ? { bio } : {}) },
        canEditTitles ? { displayTitles: titles } : {},
      )
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    } catch (reason) {
      setSaveError(asApiError(reason).message)
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    setDeleting(true)
    setDeleteError('')
    try {
      await apiRequest('/api/profile/account', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirmEmail }),
      })
      await signOut({ redirect: false })
      router.push('/?deleted=true')
    } catch (reason) {
      setDeleteError(asApiError(reason).message)
    } finally {
      setDeleting(false)
    }
  }

  // /profile is this person's own private page (it shows whoever opens it their own account, or
  // sends them to sign in), so it is never what gets copied. Only the public author page is shared.
  const handleCopyProfile = async () => {
    if (!authorPath) return
    setCopyError('')
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${authorPath}`)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch { setCopyError('Could not copy the link. Please copy it from the text above.') }
  }

  // What the public pages will show once the form is saved, by the same rules the pages use.
  const preview = previewPublicProfile({
    view: savedView,
    card: editor.card,
    pending: { ...(nameDirty ? { name } : {}), ...(bioDirty ? { bio } : {}) },
  })
  const publicNow = previewPublicProfile({ view: savedView, card: editor.card, pending: {} }).teamCard?.onPublicPage ?? false

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,32rem)_minmax(0,1fr)] lg:items-start">
      <div className="min-w-0 space-y-8">
      {/* Profile details */}
      <section>
        <h3 className="text-[var(--fg)] font-bold text-sm mb-4">Profile Details</h3>
        <div className="space-y-4">
          {linked && <LinkedProfileBanner where="account" published={publicNow} />}
          <DifferingDetails
            view={savedView}
            busy={uploading || saving}
            onUseAccount={(field, value) => void chooseVersion(field, value)}
            onUseShown={(field) => void chooseVersion(field, savedView.values[field])}
          />
          {choiceMessage && (
            <p role="status" className={`text-xs ${choiceMessage.ok ? 'text-ok' : 'text-error'}`}>{choiceMessage.text}</p>
          )}
          <div>
            <span className="block text-[var(--fg-faint)] text-xs font-semibold mb-1.5">
              Profile Photo
            </span>
            <div className="flex items-center gap-4">
              {image ? (
                <Image
                  src={image}
                  alt=""
                  width={64}
                  height={64}
                  className="h-16 w-16 rounded-full object-cover shrink-0"
                />
              ) : (
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full text-xl font-bold text-accent-ink">
                  {getInitials(name || email)}
                </div>
              )}
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  onChange={handleImageSelected}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                  className="button disabled:opacity-60"
                >
                  {uploading ? 'Uploading…' : image ? 'Change Photo' : 'Upload Photo'}
                </button>
                {image && (
                  <button
                    type="button"
                    onClick={handleRemoveImage}
                    disabled={uploading}
                    className="px-2 py-2 text-xs font-semibold text-[var(--fg-faint)] transition-colors hover:text-error disabled:opacity-60"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>
            {imageError && <p className="mt-2 text-xs text-error">{imageError}</p>}
            <p className="mt-2 text-meta leading-relaxed text-[var(--fg-faint)]">
              JPEG, PNG or WebP, up to {MAX_AVATAR_BYTES / (1024 * 1024)} MB. Saved as
              soon as you choose it{linked ? ', and used on your team profile too' : ''}.
            </p>
          </div>
          <div>
            <label className="block text-[var(--fg-faint)] text-xs font-semibold mb-1.5">
              Display Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
              maxLength={60}
              className="w-full border border-rule text-[var(--fg)] text-sm px-3 py-2 outline-none focus:border-ink transition-colors"
            />
          </div>
          <div>
            <label className="block text-[var(--fg-faint)] text-xs font-semibold mb-1.5">
              Bio
            </label>
            <textarea
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Tell us a little about yourself..."
              maxLength={MAX_BIO_LENGTH}
              rows={5}
              className="w-full border border-rule text-[var(--fg)] text-sm px-3 py-2 outline-none focus:border-ink transition-colors resize-none"
            />
            <div className="mt-1 flex items-start justify-between gap-3">
              <p className="text-[var(--fg-faint)] text-meta leading-relaxed">
                {linked
                  ? 'Shown on the Our Team page, your author page and under your articles.'
                  : 'Shown on your author page and under your articles. Write whatever you like.'}
              </p>
              <p className="text-[var(--fg-faint)] text-meta shrink-0">
                {bio.length}/{MAX_BIO_LENGTH}
              </p>
            </div>
          </div>
          <div>
            {canEditTitles ? (
              <DisplayTitlesPicker value={titles} onChange={setTitles} />
            ) : (
              <>
                <span className="block text-[var(--fg-faint)] text-xs font-semibold mb-1.5">
                  Display titles
                </span>
                <p className="text-sm text-[var(--fg)]">
                  {titles.length > 0 ? titles.join(' \u00b7 ') : 'None set'}
                </p>
                <p className="text-[var(--fg-faint)] text-meta mt-1">
                  Only an administrator can change your display titles.
                </p>
              </>
            )}
          </div>
          <div>
            <label className="block text-[var(--fg-faint)] text-xs font-semibold mb-1.5">
              Email Address
            </label>
            <input
              type="email"
              value={email}
              disabled
              className="w-full border border-rule text-[var(--fg-faint)] text-sm px-3 py-2 opacity-60 cursor-not-allowed"
            />
            <p className="text-[var(--fg-faint)] text-meta mt-1">Email address cannot be changed here.</p>
          </div>
          <div>
            <label className="block text-[var(--fg-faint)] text-xs font-semibold mb-1.5">
              Role
            </label>
            <input
              type="text"
              value={role}
              disabled
              className="w-full border border-rule text-[var(--fg-faint)] text-sm px-3 py-2 opacity-60 cursor-not-allowed"
            />
            <p className="text-[var(--fg-faint)] text-meta mt-1">
              Only an administrator can change your role.
            </p>
          </div>
          {saveError && <p role="alert" className="text-error text-xs">{saveError}</p>}
          <button
            onClick={handleSave}
            disabled={saving}
            className="button button--primary gap-2 disabled:opacity-60"
          >
            {saved ? <> Saved</> : saving ? 'Saving...' : <> Save Changes</>}
          </button>
        </div>
      </section>

      {/* Share the public author page (only for roles that have one) */}
      {authorPath && (
        <section>
          <h3 className="text-[var(--fg)] font-bold text-sm mb-4">Share Your Author Page</h3>
          <p className="text-[var(--fg-faint)] text-xs mb-3">
            Anyone with this link can see your name, photo, biography and published articles, without signing in.
            Your email address and account settings are never shown.
          </p>
          <div className="flex items-center gap-3 p-3 border border-rule">
            <p className="flex-1 text-[var(--fg-faint)] text-xs truncate">{origin}{authorPath}</p>
            <button
              onClick={handleCopyProfile}
              className="shrink-0 flex items-center gap-1.5 text-[var(--fg-faint)] hover:text-accent-ink text-xs font-semibold transition-colors"
            >
              {copied ? <> Copied</> : <> Copy link</>}
            </button>
          </div>
        </section>
      )}

      {copyError && <p role="alert" className="text-error text-xs">{copyError}</p>}

      {/* Danger zone */}
      <section>
        <h3 className="text-error font-bold text-sm mb-4">Danger Zone</h3>
        <div className="border border-rule p-4">
          <p className="text-[var(--fg)] text-sm font-semibold mb-1">Delete your account</p>
          <p className="text-[var(--fg-faint)] text-xs mb-4 leading-relaxed">
            Permanently delete your account and all associated data. This action cannot be undone.
          </p>
          {!deleteOpen ? (
            <button
              onClick={() => setDeleteOpen(true)}
              className="flex items-center gap-2 border border-error text-error text-xs font-bold px-4 py-2 hover:bg-wash transition-colors"
            >
               Delete Account
            </button>
          ) : (
            <div className="space-y-3">
              <div className="flex items-start gap-2 text-warn p-3">
                
                <p className="text-xs leading-relaxed">
                  This will permanently delete your account, reading history, bookmarks, comments, and all other data. Type your email address to confirm.
                </p>
              </div>
              <input
                type="email"
                value={confirmEmail}
                onChange={(e) => setConfirmEmail(e.target.value)}
                placeholder={`Type "${email}" to confirm`}
                className="w-full border border-error text-[var(--fg)] text-sm px-3 py-2 outline-none focus:border-error transition-colors"
              />
              {deleteError && <p className="text-error text-xs">{deleteError}</p>}
              <div className="flex gap-3">
                <button
                  onClick={handleDelete}
                  disabled={deleting || confirmEmail.toLowerCase() !== email.toLowerCase()}
                  className="flex items-center gap-2 bg-[#9b1c1c] text-white text-xs font-bold px-4 py-2 hover:bg-[#7f1616] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                   {deleting ? 'Deleting...' : 'Permanently Delete'}
                </button>
                <button
                  onClick={() => { setDeleteOpen(false); setConfirmEmail(''); setDeleteError('') }}
                  className="button gap-2"
                >
                  <X size={13} /> Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      </section>
      </div>

      <aside className="min-w-0 lg:sticky lg:top-6">
        <ProfilePreview
          preview={preview}
          titles={titles}
          fallbackLabel={fallbackLabel}
          unsaved={nameDirty || bioDirty}
        />
      </aside>
    </div>
  )
}

// ─── Stats bar ────────────────────────────────────────────────────────────────

function StatPill({ value, label }: { value: string | number; label: string }) {
  return (
    <div className="border-t border-rule-strong pt-2">
      <dt className="text-meta text-muted">{label}</dt>
      <dd className="mt-0.5 font-serif text-[1.5rem] font-semibold leading-none text-ink tabular-nums">{value}</dd>
    </div>
  )
}

// ─── Main exported component ──────────────────────────────────────────────────

interface ProfileTabsProps {
  initialName: string | null
  email: string
  image: string | null
  createdAt: string
  initialTab?: TabId
  role: string
  displayTitles: string[]
  fallbackLabel: string | null
  authorPath: string | null
  editor: ProfileEditorState
}

export function ProfileTabs({ initialName, email, image, createdAt, initialTab, role, displayTitles, fallbackLabel, authorPath, editor }: ProfileTabsProps) {
  const router = useRouter()
  const [activeTab, setActiveTab] = useState<TabId>(initialTab ?? 'history')
  const [displayName, setDisplayName] = useState(initialName)
  // Mirrors the saved avatar so the header updates the moment it changes.
  const [avatar, setAvatar] = useState(image)
  const [stats, setStats] = useState<Stats | null>(null)
  const [statsError, setStatsError] = useState('')

  useEffect(() => {
    apiRequest<Stats>('/api/profile/stats')
      .then((d) => setStats(d))
      .catch((reason) => setStatsError(asApiError(reason).message))
  }, [])

  const handleTabChange = (tab: TabId) => {
    setActiveTab(tab)
    const url = new URL(window.location.href)
    url.searchParams.set('tab', tab)
    router.replace(url.pathname + url.search, { scroll: false })
  }

  const initials = displayName ? getInitials(displayName) : (email?.charAt(0).toUpperCase() ?? '?')

  return (
    <div>
      {/* Profile header: paper, like the page heads elsewhere */}
      <header className="page-wrap max-w-4xl pt-10 pb-6 sm:pt-14">
          <div className="flex items-center gap-5 mb-8">
            {avatar ? (
              <Image src={avatar} alt={displayName ?? ''} width={72} height={72} className="h-[72px] w-[72px] rounded-full object-cover shrink-0" />
            ) : (
              <div className="w-16 h-16 rounded-full flex items-center justify-center bg-[var(--bg-subtle)] font-serif text-ink text-2xl font-semibold shrink-0" aria-hidden="true">
                {initials}
              </div>
            )}
            <div>
              <p className="kicker">Your profile</p>
              <h1 className="mt-1 font-serif text-[length:var(--step-3)] font-semibold leading-tight text-ink">
                {displayName ?? email}
              </h1>
              <p className="mt-1 text-meta text-muted">
                {email} · Member since {format(new Date(createdAt), 'MMMM yyyy')}
                {['ADMIN', 'EDITOR', 'WRITER', 'GROWTH'].includes(role) && <> · {roleLabel(role)}</>}
                {stats?.favouriteCategory && <> · Reads most in {stats.favouriteCategory}</>}
              </p>
            </div>
          </div>

          {/* Stats pills */}
          {stats && (
            <dl className="grid grid-cols-3 gap-x-6 gap-y-4 sm:grid-cols-7">
              <StatPill value={stats.totalRead} label="Read" />
              <StatPill value={stats.totalInProgress} label="In Progress" />
              <StatPill value={stats.totalSaved} label="Saved" />
              <StatPill value={stats.totalDebateVotes} label="Votes" />
              <StatPill value={stats.totalComments} label="Comments" />
              {stats.readingStreak > 1 && (
                <StatPill value={`${stats.readingStreak}d`} label="Streak" />
              )}
              {stats.readingTimeSavedMins >= 5 && (
                <StatPill value={stats.readingTimeSavedMins >= 60 ? `${Math.round(stats.readingTimeSavedMins / 60)}h` : `${stats.readingTimeSavedMins}m`} label="Reading time" />
              )}
            </dl>
          )}
          {statsError && (
            <p role="alert" className="mt-3 text-xs text-error">
              Profile statistics could not be loaded: {statsError}
            </p>
          )}
      </header>

      {/* Tab nav */}
      <div className="border-b border-rule bg-[var(--bg)]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <nav className="flex gap-0 overflow-x-auto" aria-label="Profile tabs">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                aria-label={tab.label}
                onClick={() => handleTabChange(tab.id)}
                className={`px-3 py-3 text-ui whitespace-nowrap border-b-2 transition-colors duration-150 ${
                  activeTab === tab.id
                    ? 'border-ink text-ink font-semibold'
                    : 'border-transparent text-[var(--fg-faint)] hover:text-[var(--fg)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </nav>
        </div>
      </div>

      {/* Tab content */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {activeTab === 'history'  && <ReadingHistoryTab />}
        {activeTab === 'reading'  && <CurrentlyReadingTab />}
        {activeTab === 'saved'    && <SavedArticlesTab />}
        {activeTab === 'debates'  && <DebateVotesTab />}
        {activeTab === 'comments' && <MyCommentsTab />}
        {activeTab === 'settings' && (
          <AccountSettingsTab
            editor={editor}
            email={email}
            role={role}
            initialTitles={displayTitles}
            fallbackLabel={fallbackLabel}
            authorPath={authorPath}
            onNameChange={setDisplayName}
            onImageChange={setAvatar}
          />
        )}
      </div>

      {/* Trending/recommendations link if we know their category */}
      {stats?.favouriteCategory && activeTab !== 'settings' && (
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pb-12">
          <Link
            href={`/category/${stats.favouriteCategory.toLowerCase()}`}
            className="flex items-center gap-3 py-4 border-b border-rule group"
          >
            
            <div>
              <p className="text-[var(--fg)] text-sm font-semibold group-hover:text-accent-ink transition-colors">
                More from {stats.favouriteCategory}
              </p>
              <p className="text-[var(--fg-faint)] text-xs">Your most read category</p>
            </div>
            
          </Link>
        </div>
      )}
    </div>
  )
}
