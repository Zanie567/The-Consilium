'use client'

import { useState } from 'react'
import { ChevronUp, ChevronDown as ChevDown } from 'lucide-react'
import type { Period } from './AnalyticsDashboard'

interface WriterRow {
  id: string
  name: string
  rank: number
  articlesCount: number
  totalReadingMinutes: number
  avgCompletionRate: number
  avgViewsPerArticle: number
  commentsGenerated: number
}

export interface LeaderboardData {
  writers: WriterRow[]
}

type SortCol = keyof Omit<WriterRow, 'id' | 'name'>
type SortDir = 'asc' | 'desc'


function SortBtn({ col, label, sortCol, sortDir, onSort }: {
  col: SortCol
  label: string
  sortCol: SortCol
  sortDir: SortDir
  onSort: (col: SortCol) => void
}) {
  return (
    <button
      onClick={() => onSort(col)}
      className={`flex items-center gap-0.5 text-meta font-semibold transition-colors hover:text-[var(--fg)] ${
        sortCol === col ? 'text-gold' : 'text-[var(--fg-faint)]'
      }`}
    >
      {label}
      {sortCol === col
        ? (sortDir === 'desc' ? <ChevDown size={10} /> : <ChevronUp size={10} />)
        : <ChevDown size={10} className="opacity-30" />}
    </button>
  )
}

export function LeaderboardTab({ data, loading }: {
  data: LeaderboardData | null
  loading: boolean
  // Accepted for a consistent tab signature; the leaderboard ranks all-time
  // contributions and is intentionally not scoped to the selected period.
  period?: Period
}) {
  const [sortCol, setSortCol] = useState<SortCol>('totalReadingMinutes')
  const [sortDir, setSortDir] = useState<SortDir>('desc')

  if (loading || !data) {
    return (
      <div className="space-y-4">
        <div className="border border-rule p-6 animate-pulse h-12" />
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="border border-rule p-4 animate-pulse h-14" />
        ))}
      </div>
    )
  }

  const handleSort = (col: SortCol) => {
    if (sortCol === col) {
      setSortDir(d => d === 'desc' ? 'asc' : 'desc')
    } else {
      setSortCol(col)
      setSortDir('desc')
    }
  }

  const sorted = [...data.writers].sort((a, b) => {
    const va = a[sortCol] as number
    const vb = b[sortCol] as number
    return sortDir === 'desc' ? vb - va : va - vb
  })

  return (
    <div key="leaderboard" className="space-y-4">

      {/* Note */}
      <div
        className="bg-wash dark:bg-white/5 border border-rule px-6 py-4"
      >
        <p className="text-meta text-[var(--fg-muted)] leading-relaxed">
          <strong className="text-[var(--fg)]">Rankings are based on reader engagement, not just view counts.</strong>{' '}
          A writer whose articles are read in full scores higher than one whose articles are opened but not read.
          Based on <span className="text-accent-ink">all published work</span>.
        </p>
      </div>

      {sorted.length === 0 ? (
        <div className="border border-rule px-6 py-12 text-center text-[var(--fg-faint)] text-sm">
          No writers have published articles yet.
        </div>
      ) : (
        <div className="border border-rule overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-rule">
                  <th className="px-4 py-3 text-left w-10">
                    <SortBtn col="rank" label="#" sortCol={sortCol} sortDir={sortDir} onSort={handleSort} />
                  </th>
                  <th className="px-4 py-3 text-left text-[var(--fg-faint)] text-meta font-semibold">Writer</th>
                  <th className="px-4 py-3 text-right">
                    <SortBtn col="articlesCount" label="Articles" sortCol={sortCol} sortDir={sortDir} onSort={handleSort} />
                  </th>
                  <th className="px-4 py-3 text-right">
                    <SortBtn col="totalReadingMinutes" label="Reading Mins" sortCol={sortCol} sortDir={sortDir} onSort={handleSort} />
                  </th>
                  <th className="px-4 py-3 text-right">
                    <SortBtn col="avgCompletionRate" label="Avg Read %" sortCol={sortCol} sortDir={sortDir} onSort={handleSort} />
                  </th>
                  <th className="px-4 py-3 text-right">
                    <SortBtn col="avgViewsPerArticle" label="Avg Views" sortCol={sortCol} sortDir={sortDir} onSort={handleSort} />
                  </th>
                  <th className="px-4 py-3 text-right">
                    <SortBtn col="commentsGenerated" label="Comments" sortCol={sortCol} sortDir={sortDir} onSort={handleSort} />
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {sorted.map((writer) => (
                  <tr key={writer.id} className="hover:bg-[var(--bg-subtle)] transition-colors">
                    <td className="px-4 py-3 text-center">
                      <span className="text-meta font-semibold text-[var(--fg-faint)] tabular-nums">{writer.rank}</span>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-[var(--fg)]">{writer.name}</p>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-[var(--fg)]">{writer.articlesCount}</td>
                    <td className="px-4 py-3 text-right tabular-nums font-semibold text-accent-ink">
                      {writer.totalReadingMinutes.toFixed(1)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-[var(--fg)]">{writer.avgCompletionRate}%</td>
                    <td className="px-4 py-3 text-right tabular-nums text-[var(--fg)]">{writer.avgViewsPerArticle.toLocaleString()}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-[var(--fg)]">{writer.commentsGenerated}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
