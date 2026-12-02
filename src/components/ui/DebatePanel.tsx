'use client'

import { useEffect, useState, useTransition } from 'react'
import Link from 'next/link'
import { apiRequest, asApiError } from '@/lib/apiClient'

export interface DebateData {
  id: string
  title: string
  description: string | null
  isClosed: boolean
  closesAt: string | null
  forArticle: {
    id: string
    title: string
    slug: string
    excerpt: string | null
    author: string | null
    readTime: string
  }
  againstArticle: {
    id: string
    title: string
    slug: string
    excerpt: string | null
    author: string | null
    readTime: string
  }
  hasVoted: boolean
  userSide: 'FOR' | 'AGAINST' | null
  totalVotes: number
  forCount?: number
  againstCount?: number
  forPct?: number
  againstPct?: number
}

interface Props {
  initialData: DebateData
  /**
   * The initial data is the anonymous view (the homepage is cached at the CDN and identical for
   * everyone). Ask /api/debates/active for this viewer's vote and the current counts after load;
   * voting is held until that answer arrives, so a previous voter is never offered a second vote.
   * The answer is also the live visibility check, so a cached copy fails closed: no public debate
   * hides the panel, and a different active debate replaces it.
   */
  personalise?: boolean
  /** When true, removes the top margin so the panel can be placed without extra gap */
  compact?: boolean
}

export function DebatePanel({ initialData, compact = false, personalise = false }: Props) {
  const [data, setData] = useState<DebateData>(initialData)
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [checkingVote, setCheckingVote] = useState(personalise && !initialData.isClosed)
  const [withdrawn, setWithdrawn] = useState(false)

  useEffect(() => {
    if (!personalise || initialData.isClosed) return
    let cancelled = false
    apiRequest<(DebateData & { userSide: string | null }) | null>('/api/debates/active', { credentials: 'include' })
      .then((current) => {
        if (cancelled) return
        if (!current) { setWithdrawn(true); return }
        const userSide = current.userSide === 'FOR' || current.userSide === 'AGAINST' ? current.userSide : null
        // A different active debate replaces the cached one outright; the same one is refreshed.
        setData((prev) => (current.id === prev.id ? { ...prev, ...current, userSide } : { ...current, userSide }))
      })
      .catch(() => {}) // offline or a transient error: the vote route still refuses a second vote
      .finally(() => { if (!cancelled) setCheckingVote(false) })
    return () => { cancelled = true }
  }, [personalise, initialData.id, initialData.isClosed])

  if (withdrawn) return null

  async function vote(side: 'FOR' | 'AGAINST') {
    setError(null)
    startTransition(async () => {
      try {
        const result = await apiRequest<{
          totalVotes: number
          forCount: number
          againstCount: number
          forPct: number
          againstPct: number
        }>(`/api/debates/${data.id}/vote`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ side }),
          credentials: 'include',
        })
        setData((prev) => ({
          ...prev,
          hasVoted: true,
          userSide: side,
          totalVotes: result.totalVotes,
          forCount: result.forCount,
          againstCount: result.againstCount,
          forPct: result.forPct,
          againstPct: result.againstPct,
        }))
      } catch (voteError) {
        setError(asApiError(voteError).message)
      }
    })
  }

  const showResults = data.hasVoted || data.isClosed

  return (
    <section
      className={`${compact ? '' : 'mt-16 '}section-open`}
      aria-label="Opinion debate"
    >
      <div className="flex items-baseline justify-between gap-4">
        <p className="kicker">The debate</p>
        {data.isClosed && <p className="meta">Voting closed</p>}
      </div>

      <div className="mt-2 mb-6">
        <h2 className="section-heading">
          {data.title}
        </h2>
        {data.description && (
          <p className="mt-2 max-w-[60ch] text-[var(--fg-muted)]">{data.description}</p>
        )}
      </div>

      {/* The two sides. Navy and gold mark which side is which, here and in the results: colour
          with a meaning, which is why it stays. */}
      <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 mb-8">
        <article className="border-t-[3px] border-navy dark:border-cream pt-3">
          <p className="font-sans text-[length:var(--step--1)] font-semibold text-[var(--fg)]">The case for</p>
          <h3 className="story-headline mt-1">
            <Link href={`/articles/${data.forArticle.slug}`}>{data.forArticle.title}</Link>
          </h3>
          {data.forArticle.excerpt && (
            <p className="story-standfirst">{data.forArticle.excerpt}</p>
          )}
          <p className="meta mt-2">{data.forArticle.author} · {data.forArticle.readTime}</p>
        </article>
        <article className="border-t-[3px] border-gold pt-3">
          <p className="font-sans text-[length:var(--step--1)] font-semibold text-[var(--accent-ink)]">The case against</p>
          <h3 className="story-headline mt-1">
            <Link href={`/articles/${data.againstArticle.slug}`}>{data.againstArticle.title}</Link>
          </h3>
          {data.againstArticle.excerpt && (
            <p className="story-standfirst">{data.againstArticle.excerpt}</p>
          )}
          <p className="meta mt-2">{data.againstArticle.author} · {data.againstArticle.readTime}</p>
        </article>
      </div>

      {/* Voting row */}
      {!showResults ? (
        <div>
          <p className="text-[var(--fg-muted)] mb-3">
            Read both sides, then cast your vote
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => vote('FOR')}
              disabled={isPending || checkingVote}
              aria-label="Vote for the For side of this debate"
              className="button min-w-[12rem] bg-navy border-navy text-cream hover:bg-navy-light dark:bg-cream dark:border-cream dark:text-navy disabled:opacity-50"
            >
              {isPending ? '…' : "I'm for this"}
            </button>
            <button
              onClick={() => vote('AGAINST')}
              disabled={isPending || checkingVote}
              aria-label="Vote for the Against side of this debate"
              className="button min-w-[12rem] bg-gold border-gold text-navy hover:bg-gold-light disabled:opacity-50"
            >
              {isPending ? '…' : "I'm against this"}
            </button>
          </div>
          {error && (
            <p className="text-[var(--error)] text-[length:var(--step--1)] mt-2">{error}</p>
          )}
        </div>
      ) : (
        <div>
          {/* Results bars */}
          <div className="space-y-2 mb-3">
            {/* FOR bar */}
            <div>
              <div className="flex items-center justify-between font-sans text-[length:var(--step--1)] mb-1">
                <span
                  className={`font-semibold ${data.userSide === 'FOR' ? 'text-[var(--fg)]' : 'text-[var(--fg-muted)]'}`}
                >
                  For{data.userSide === 'FOR' && ' ✓'}
                </span>
                <span className="font-bold text-[var(--fg)]">{data.forPct ?? 0}%</span>
              </div>
              <div
                role="meter"
                aria-label="For votes"
                aria-valuenow={data.forPct ?? 0}
                aria-valuemin={0}
                aria-valuemax={100}
                className="h-3 bg-[var(--bg-subtle)] overflow-hidden"
              >
                <div
                  className="h-full bg-navy dark:bg-cream transition-[width] duration-500 ease-out motion-reduce:transition-none"
                  style={{ width: `${data.forPct ?? 0}%` }}
                />
              </div>
            </div>

            {/* AGAINST bar */}
            <div>
              <div className="flex items-center justify-between font-sans text-[length:var(--step--1)] mb-1">
                <span
                  className={`font-semibold ${data.userSide === 'AGAINST' ? 'text-[var(--accent-ink)]' : 'text-[var(--fg-muted)]'}`}
                >
                  Against{data.userSide === 'AGAINST' && ' ✓'}
                </span>
                <span className="font-bold text-[var(--fg)]">{data.againstPct ?? 0}%</span>
              </div>
              <div
                role="meter"
                aria-label="Against votes"
                aria-valuenow={data.againstPct ?? 0}
                aria-valuemin={0}
                aria-valuemax={100}
                className="h-3 bg-[var(--bg-subtle)] overflow-hidden"
              >
                <div
                  className="h-full bg-gold transition-[width] duration-500 ease-out motion-reduce:transition-none"
                  style={{ width: `${data.againstPct ?? 0}%` }}
                />
              </div>
            </div>
          </div>

          <p className="meta">
            {(data.totalVotes ?? 0).toLocaleString()} vote{data.totalVotes !== 1 ? 's' : ''}
            {data.isClosed ? ' · Voting closed' : ''}
          </p>
          {error && (
            <p className="text-[var(--error)] text-[length:var(--step--1)] mt-1">{error}</p>
          )}
        </div>
      )}
    </section>
  )
}
