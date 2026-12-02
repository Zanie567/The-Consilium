'use client'

import { useState } from 'react'
import { useSession } from 'next-auth/react'
import Link from 'next/link'
import { Tooltip } from '@/components/ui/Tooltip'
import { useBookmarks } from '@/hooks/useBookmarks'

/**
 * `articleTitle`: pass it wherever several stories share a page (cards), so each button's accessible
 * name says which article it saves. The article page's own button leaves it out.
 */
export function BookmarkButton({ articleId, articleTitle }: { articleId: string; articleTitle?: string }) {
  const { data: session } = useSession()
  // Shared across every BookmarkButton on the page → one /api/bookmarks fetch,
  // not one per card. See useBookmarks for why.
  const { ids, isLoaded, toggle } = useBookmarks()
  const [loading, setLoading] = useState(false)

  const bookmarked = ids.includes(articleId)

  if (!session) {
    return (
      <Tooltip content="Sign in to save this article to your reading list">
        <Link
          href="/login"
          aria-label={articleTitle ? `Sign in to save: ${articleTitle}` : undefined}
          className="inline-flex items-center gap-1.5 text-[var(--fg-faint)] text-xs hover:text-accent-ink transition-colors"
        >
          Save
        </Link>
      </Tooltip>
    )
  }

  if (!isLoaded) {
    return (
      <div className="inline-flex items-center gap-1.5 text-xs opacity-0 pointer-events-none" aria-hidden>
        Save
      </div>
    )
  }

  const handleToggle = async () => {
    setLoading(true)
    await toggle(articleId)
    setLoading(false)
  }

  return (
    <Tooltip content={bookmarked ? 'Remove from your saved articles' : 'Save this article to your reading list'}>
      <button
        onClick={handleToggle}
        disabled={loading}
        aria-label={`${bookmarked ? 'Remove bookmark' : 'Save article'}${articleTitle ? `: ${articleTitle}` : ''}`}
        className={`inline-flex items-center gap-1.5 text-xs transition-colors ${
          bookmarked
            ? 'text-accent-ink hover:text-accent-ink'
            : 'text-[var(--fg-faint)] hover:text-accent-ink'
        }`}
      >
        {bookmarked ? 'Saved' : 'Save'}
      </button>
    </Tooltip>
  )
}
