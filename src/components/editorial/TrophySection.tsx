'use client'

import { useEffect, useRef } from 'react'

export type TrophyRecord = {
  id: string
  trophy: string
  awardedAt: string
  seenAt: string | null
  article: {
    title: string
    slug: string
  }
}

const TIER_LABEL: Record<string, string> = {
  BRONZE: 'Bronze',
  SILVER: 'Silver',
  GOLD: 'Gold',
}

const tierLabel = (trophy: string) => TIER_LABEL[trophy] ?? trophy

/**
 * The writer's trophies, as a ruled list. Trophies they have not seen yet are
 * named in a note at the top and then marked as seen, once, as the old
 * full-screen overlay did when it finished.
 */
export function TrophySection({ trophies }: { trophies: TrophyRecord[] }) {
  const unseen = trophies.filter((t) => t.seenAt === null)
  const unseenKey = unseen.map((t) => t.id).join(',')
  const markedRef = useRef(false)

  useEffect(() => {
    if (markedRef.current || unseenKey === '') return
    markedRef.current = true
    fetch('/api/user/trophies/mark-seen', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids: unseenKey.split(',') }),
    }).catch(() => {})
  }, [unseenKey])

  if (trophies.length === 0) return null

  const byArticle = new Map<string, { title: string; slug: string; trophies: TrophyRecord[] }>()
  for (const t of trophies) {
    const key = t.article.slug
    if (!byArticle.has(key)) byArticle.set(key, { ...t.article, trophies: [] })
    byArticle.get(key)?.trophies.push(t)
  }

  return (
    <div>
      <div className="portal-section-head">
        <h2 className="portal-heading">
          My Trophies <span className="portal-count">{trophies.length}</span>
        </h2>
      </div>
      {unseen.length > 0 && (
        <p className="portal-note mb-4" role="status">
          New since your last visit:{' '}
          {unseen.map((t, i) => (
            <span key={t.id}>
              {i > 0 && '; '}
              {tierLabel(t.trophy)} for <em>{t.article.title}</em>
            </span>
          ))}
          .
        </p>
      )}
      <ul className="portal-list">
        {Array.from(byArticle.values()).map(({ title, slug, trophies: articleTrophies }) => (
          <li key={slug} className="flex items-baseline justify-between gap-4">
            <span className="portal-row-title text-ui line-clamp-1">{title}</span>
            <span className="portal-meta shrink-0">
              {articleTrophies.map((t) => tierLabel(t.trophy)).join(', ')}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
