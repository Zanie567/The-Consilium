'use client'

import { apiRequest, asApiError } from '@/lib/apiClient'

import { useState, useEffect, useCallback, useRef } from 'react'
import { ChevronDown, ChevronUp } from 'lucide-react'

type LeaderboardPeriod = 'week' | 'month' | 'alltime'

const PERIOD_OPTIONS: { id: LeaderboardPeriod; label: string }[] = [
  { id: 'week',    label: 'This Week' },
  { id: 'month',   label: 'This Month' },
  { id: 'alltime', label: 'All Time' },
]

interface WriterRow {
  id: string
  name: string
  rank: number
  rankChange: number | null
  articlesCount: number
  totalReadingMinutes: number
  avgCompletionRate: number
  avgViewsPerArticle: number
  commentsGenerated: number
}

type SortCol = keyof Omit<WriterRow, 'id' | 'name' | 'rankChange'>
type SortDir = 'asc' | 'desc'

export function LeaderboardClient({ currentUserId }: { currentUserId: string }) {
  const [period, setPeriod]       = useState<LeaderboardPeriod>('month')
  const [writers, setWriters]     = useState<WriterRow[]>([])
  const [loading, setLoading]     = useState(true)
  const [error, setError] = useState('')
  const dataRequest = useRef(0)
  const [sortCol, setSortCol]     = useState<SortCol>('totalReadingMinutes')
  const [sortDir, setSortDir]     = useState<SortDir>('desc')

  const fetchData = useCallback(async (p: LeaderboardPeriod) => {
    const request = ++dataRequest.current
    setLoading(true)
    setError('')
    try {
      const json = await apiRequest<{writers: WriterRow[]}>(`/api/editorial/leaderboard?period=${p}`)
      if (request === dataRequest.current) setWriters(json.writers ?? [])
    } catch (reason) {
      if (request === dataRequest.current) setError(asApiError(reason).message)
    } finally {
      if (request === dataRequest.current) setLoading(false)
    }
  }, [])

  useEffect(() => { fetchData(period) }, [period, fetchData])

  const handleSort = (col: SortCol) => {
    if (sortCol === col) {
      setSortDir(d => d === 'desc' ? 'asc' : 'desc')
    } else {
      setSortCol(col)
      setSortDir('desc')
    }
  }

  const sorted = [...writers].sort((a, b) => {
    const va = a[sortCol] as number
    const vb = b[sortCol] as number
    return sortDir === 'desc' ? vb - va : va - vb
  })

  const currentWriter = writers.find(w => w.id === currentUserId)

  const SortBtn = ({ col, label, align = 'right' }: { col: SortCol; label: string; align?: string }) => (
    <button
      onClick={() => handleSort(col)}
      className={`flex items-center gap-0.5 text-meta font-semibold transition-colors hover:text-[var(--fg)] ${
        sortCol === col ? 'text-gold' : 'text-[var(--fg-faint)]'
      } ${align === 'right' ? 'ml-auto' : ''}`}
    >
      {label}
      {sortCol === col
        ? (sortDir === 'desc' ? <ChevronDown size={10} /> : <ChevronUp size={10} />)
        : <ChevronDown size={10} className="opacity-30" />}
    </button>
  )

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-5xl">
      {/* Header */}
      <div className="pl-10 md:pl-0 mb-6">
        <h1
          className="portal-title mb-1"
        >
          Writer Leaderboard
        </h1>
        <p className="text-[var(--fg-muted)] text-sm max-w-xl">
          Compete with your fellow writers. Rankings update daily and reflect how deeply your articles are being read, not just clicked.
        </p>
      </div>

      {error && <div role="alert"><p>{error}</p><button onClick={() => void fetchData(period)}>Retry leaderboard</button></div>}

      {/* Period selector */}
      <div className="flex gap-2 mb-6">
        {PERIOD_OPTIONS.map(opt => (
          <button
            key={opt.id}
            onClick={() => setPeriod(opt.id)}
            className={[
              'px-4 py-2 text-meta font-semibold transition-colors border',
              period === opt.id
                ? 'bg-ink text-paper border-rule'
                : 'bg-[var(--bg-elevated)] text-[var(--fg-muted)] border-rule hover:text-[var(--fg)]',
            ].join(' ')}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {/* Current user personal stats */}
      {!loading && currentWriter && (
        <div
          className="mb-6 bg-wash border border-rule p-5"
        >
          <p className="text-meta text-accent-ink font-semibold mb-3">Your Stats</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <p className="text-meta text-[var(--fg-faint)] mb-1">Your Rank</p>
              <div className="flex items-end gap-1.5">
                <span className="text-2xl font-semibold text-[var(--fg)] font-serif">
                  #{currentWriter.rank}
                </span>
                {currentWriter.rankChange !== null && currentWriter.rankChange !== 0 && (
                  <span className={`flex items-center gap-0.5 text-meta font-semibold mb-0.5 ${
                    currentWriter.rankChange > 0 ? 'text-ok' : 'text-error'
                  }`}>
                    {currentWriter.rankChange > 0
                      ? <> +{currentWriter.rankChange} from last period</>
                      : <> {currentWriter.rankChange} from last period</>}
                  </span>
                )}
                {currentWriter.rankChange === 0 && (
                  <span className="flex items-center gap-0.5 text-meta text-[var(--fg-faint)] mb-0.5">
                     Same as last period
                  </span>
                )}
              </div>
            </div>
            <div>
              <p className="text-meta text-[var(--fg-faint)] mb-1">Reading Mins</p>
              <span className="text-2xl font-semibold text-accent-ink font-serif">
                {currentWriter.totalReadingMinutes.toFixed(1)}
              </span>
            </div>
            <div>
              <p className="text-meta text-[var(--fg-faint)] mb-1">Avg Read %</p>
              <span className="text-2xl font-semibold text-[var(--fg)] font-serif">
                {currentWriter.avgCompletionRate}%
              </span>
            </div>
            <div>
              <p className="text-meta text-[var(--fg-faint)] mb-1">Articles</p>
              <span className="text-2xl font-semibold text-[var(--fg)] font-serif">
                {currentWriter.articlesCount}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Leaderboard table */}
      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="border border-rule p-4 animate-pulse h-14" />
          ))}
        </div>
      ) : sorted.length === 0 ? (
        <div className="border border-rule px-6 py-12 text-center text-[var(--fg-faint)] text-sm">
          No writers have published articles in this period.
        </div>
      ) : (
        <div
          className="border border-rule overflow-hidden"
        >
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-rule">
                  <th className="px-4 py-3 text-left w-10">
                    <SortBtn col="rank" label="#" align="left" />
                  </th>
                  <th className="px-4 py-3 text-left text-[var(--fg-faint)] text-meta font-semibold">
                    Writer
                  </th>
                  <th className="px-4 py-3 text-right"><SortBtn col="articlesCount" label="Articles" /></th>
                  <th className="px-4 py-3 text-right"><SortBtn col="totalReadingMinutes" label="Reading Mins" /></th>
                  <th className="px-4 py-3 text-right"><SortBtn col="avgCompletionRate" label="Avg Read %" /></th>
                  <th className="px-4 py-3 text-right hidden sm:table-cell">
                    <SortBtn col="avgViewsPerArticle" label="Avg Views" />
                  </th>
                  <th className="px-4 py-3 text-right hidden sm:table-cell">
                    <SortBtn col="commentsGenerated" label="Comments" />
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {sorted.map(writer => {
                  const isCurrentUser = writer.id === currentUserId
                  return (
                    <tr
                      key={writer.id}
                      className="transition-colors hover:bg-[var(--bg-subtle)]"
                      style={isCurrentUser ? { backgroundColor: 'rgba(201,168,76,0.07)' } : undefined}
                    >
                      <td className="px-4 py-3 text-center">
                        <span className="text-meta font-semibold text-[var(--fg-faint)] tabular-nums">{writer.rank}</span>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`font-medium ${isCurrentUser ? 'text-gold' : 'text-[var(--fg)]'}`}>
                          {writer.name}
                          {isCurrentUser && <span className="ml-1.5 text-meta text-accent-ink">(you)</span>}
                        </span>
                        {/* Rank change badge */}
                        {writer.rankChange !== null && writer.rankChange !== 0 && (
                          <span className={`ml-2 text-meta ${writer.rankChange > 0 ? 'text-ok' : 'text-error'}`}>
                            {writer.rankChange > 0 ? `↑${writer.rankChange}` : `↓${Math.abs(writer.rankChange)}`}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-[var(--fg)]">{writer.articlesCount}</td>
                      <td className="px-4 py-3 text-right tabular-nums font-semibold text-accent-ink">
                        {writer.totalReadingMinutes.toFixed(1)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-[var(--fg)]">{writer.avgCompletionRate}%</td>
                      <td className="px-4 py-3 text-right tabular-nums text-[var(--fg)] hidden sm:table-cell">
                        {writer.avgViewsPerArticle.toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-[var(--fg)] hidden sm:table-cell">
                        {writer.commentsGenerated}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
