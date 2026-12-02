'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useSession } from 'next-auth/react'
import { apiRequest, asApiError } from '@/lib/apiClient'

interface ProgressItem {
  progress: number
  scrollY: number
  article: {
    id: string
    title: string
    slug: string
    coverImage: string | null
    excerpt: string | null
    author: { name: string | null; slug: string | null; id: string }
    category: { name: string } | null
  }
}

// localStorage-based guest progress (all articles with saved progress)
function getGuestProgress(): ProgressItem[] {
  try {
    const items: ProgressItem[] = []
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (!key?.startsWith('consilium_rp_')) continue
      const raw = localStorage.getItem(key)
      if (!raw) continue
      const { progress, scrollY } = JSON.parse(raw) as { progress: number; scrollY: number }
      if (progress < 3 || progress > 95) continue
      const articleId = key.replace('consilium_rp_', '')
      items.push({
        progress,
        scrollY,
        article: { id: articleId, title: '', slug: articleId, coverImage: null, excerpt: null, author: { name: null, slug: null, id: '' }, category: null },
      })
    }
    return items
  } catch {
    return []
  }
}

export function ContinueReading() {
  const { data: session, status } = useSession()
  const [items, setItems] = useState<ProgressItem[]>([])
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (status === 'loading') return
    let cancelled = false
    setLoaded(false)
    setItems([])
    setError(null)

    if (session?.user?.id) {
      // A sign-out (or a session change) while this is in flight must not leave
      // the previous session's items or error on screen.
      apiRequest<ProgressItem[]>('/api/reading-progress')
        .then((data: ProgressItem[]) => {
          if (cancelled) return
          if (Array.isArray(data)) setItems(data)
        })
        .catch((loadError) => { if (!cancelled) setError(asApiError(loadError).message) })
        .finally(() => { if (!cancelled) setLoaded(true) })
    } else {
      // Guests - we only have IDs in localStorage, not full article data
      // Just show a generic invite if they have any saved progress
      const guest = getGuestProgress()
      if (guest.length > 0) {
        setItems(guest) // will render with limited info for guests
      }
      setLoaded(true)
    }

    return () => { cancelled = true }
  }, [session, status])

  if (!loaded || (items.length === 0 && !error)) return null

  return (
    <section aria-labelledby="continue-reading-heading" className="section-open mt-16">
      <h2 id="continue-reading-heading" className="section-heading">Continue reading</h2>

      {error ? (
        <div role="alert" className="mt-3 border-l-2 border-[var(--error)] pl-4">
          <p className="text-[var(--error)]">Reading progress could not be loaded: {error}</p>
        </div>
      ) : session?.user?.id ? (
        <ol className="story-list mt-3">
          {items.map((item) => (
            <li key={item.article.id}>
              <Link href={`/articles/${item.article.slug}`} className="group flex items-baseline gap-4">
                <span className="min-w-0 flex-1">
                  {item.article.category && <span className="kicker block mb-1">{item.article.category.name}</span>}
                  <span className="story-headline block group-hover:underline decoration-[var(--accent)] underline-offset-2">{item.article.title}</span>
                  <span className="meta block mt-1">{item.article.author.name}</span>
                </span>
                {/* Progress: the number is the information; the bar is its picture. */}
                <span className="shrink-0 flex flex-col items-end gap-1 meta">
                  <span>{Math.round(item.progress)}% read</span>
                  <span className="block w-20 h-0.5 bg-[var(--rule)]" aria-hidden>
                    <span className="block h-full bg-[var(--fg-muted)]" style={{ width: `${Math.min(item.progress, 100)}%` }} />
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ol>
      ) : (
        // Guest: just show a prompt to sign in
        <p className="mt-3 text-[var(--fg-muted)]">
          You have {items.length} article{items.length > 1 ? 's' : ''} in progress.{' '}
          <Link href="/signup" className="text-link">Create a free account</Link> to save your progress across all your devices.
        </p>
      )}
    </section>
  )
}
