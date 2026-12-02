'use client'

import { GrowthSettings } from '@/components/editorial/GrowthSettings'
import { useEffect, useState, useCallback } from 'react'
import { Search } from 'lucide-react'
import { format } from 'date-fns'

interface Subscriber {
  id: string
  email: string
  subscribedAt: string
  status: 'PENDING' | 'ACTIVE' | 'UNSUBSCRIBED' | 'SUPPRESSED' | 'LEGACY'
  confirmedAt: string | null
  weeklyDigest: boolean
  specialAlerts: boolean
}

const STATUS_LABEL: Record<Subscriber['status'], string> = {
  ACTIVE: 'Confirmed',
  PENDING: 'Awaiting confirmation',
  LEGACY: 'Legacy (not mailed)',
  UNSUBSCRIBED: 'Unsubscribed',
  SUPPRESSED: 'Suppressed',
}
const STATUS_STYLE: Record<Subscriber['status'], string> = {
  ACTIVE: 'text-ok',
  PENDING: 'text-info',
  LEGACY: 'text-warn',
  UNSUBSCRIBED: 'text-muted',
  SUPPRESSED: 'text-error',
}

function topics(s: Subscriber) {
  if (s.status !== 'ACTIVE') return '—'
  return [s.weeklyDigest ? 'Weekly' : null, s.specialAlerts ? 'Alerts' : null].filter(Boolean).join(' + ') || '—'
}

export default function SubscribersPage() {
  const [subscribers, setSubscribers] = useState<Subscriber[]>([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  useEffect(() => {
    fetch('/api/editorial/growth/subscribers')
      .then((r) => {
        if (!r.ok) throw new Error('Unauthorised')
        return r.json()
      })
      .then((data) => setSubscribers(data.subscribers ?? []))
      .catch(() => setError(true))
      .finally(() => setLoading(false))
  }, [])

  const filtered = subscribers.filter((s) => s.email.toLowerCase().includes(search.toLowerCase()))

  const exportCSV = useCallback(() => {
    const rows = [
      ['Email', 'Signed Up At', 'Status', 'Confirmed At', 'Topics'],
      ...subscribers.map((s) => [
        s.email,
        format(new Date(s.subscribedAt), 'yyyy-MM-dd HH:mm'),
        STATUS_LABEL[s.status] ?? s.status,
        s.confirmedAt ? format(new Date(s.confirmedAt), 'yyyy-MM-dd HH:mm') : '',
        topics(s),
      ]),
    ]
    // Subscriber addresses are public input. A cell that starts with = + - @ (or a tab/CR) is run as a
    // formula by Excel and Sheets, so it is prefixed with an apostrophe; quotes are doubled.
    const cell = (value: string) => `"${(/^[=+\-@\t\r]/.test(value) ? `'${value}` : value).replace(/"/g, '""')}"`
    const csv = rows.map((r) => r.map(cell).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `subscribers-${format(new Date(), 'yyyy-MM-dd')}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }, [subscribers])

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-5xl">
      <div className="flex items-start justify-between mb-6 sm:mb-8">
        <div className="pl-10 md:pl-0">
          <h1
            className="portal-title mb-1"
          >
            Subscribers
          </h1>
          <p className="text-[var(--fg-muted)] text-sm">Newsletter sign-ups, their consent status and topics. Only confirmed subscribers are ever mailed.</p>
        </div>
      </div>

      <GrowthSettings />
      {/* Total count */}
      <div className="mb-6">
        <div className="border border-rule p-4 sm:p-5 inline-flex items-center gap-3">
          
          <div>
            <p className="text-[var(--fg-faint)] text-meta mb-0.5">
              Confirmed Subscribers
            </p>
            <p
              className="text-3xl font-semibold text-[var(--fg)] font-serif"
            >
              {loading ? '-' : subscribers.filter((s) => s.status === 'ACTIVE').length.toLocaleString()}
            </p>
            {!loading && (
              <p className="text-[var(--fg-faint)] text-meta mt-0.5">of {subscribers.length.toLocaleString()} sign-ups recorded</p>
            )}
          </div>
        </div>
      </div>

      {/* Search + export toolbar */}
      <div className="flex flex-col sm:flex-row gap-3 mb-5">
        <div className="relative flex-1 max-w-sm">
          <Search
            size={13}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--fg-faint)] pointer-events-none"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by email…"
            className="w-full pl-8 pr-3 py-2 text-sm border border-rule text-[var(--fg)] placeholder-[var(--fg-faint)] outline-none focus:border-ink transition-colors"
          />
        </div>
        <button
          onClick={exportCSV}
          disabled={loading || subscribers.length === 0}
          className="button--primary inline-flex items-center gap-2 px-4 py-2 text-meta font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
        >
          
          Export CSV
        </button>
      </div>

      {/* Table */}
      <div>
        <div className="border border-rule overflow-hidden">
          {error ? (
            <div className="px-6 py-12 text-center text-error text-sm">
              Failed to load subscribers. Please refresh.
            </div>
          ) : loading ? (
            <div className="px-6 py-12 text-center text-[var(--fg-faint)] text-sm">Loading…</div>
          ) : filtered.length === 0 ? (
            <div className="px-6 py-12 text-center text-[var(--fg-faint)] text-sm">
              {search ? 'No subscribers match your search.' : 'No subscribers yet.'}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-rule">
                    <th className="px-6 py-3 text-left text-[var(--fg-faint)] text-meta font-semibold">
                      Email
                    </th>
                    <th className="px-4 py-3 text-left text-[var(--fg-faint)] text-meta font-semibold hidden sm:table-cell">
                      Subscribed
                    </th>
                    <th className="px-4 py-3 text-right text-[var(--fg-faint)] text-meta font-semibold">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {filtered.map((sub) => (
                    <tr key={sub.id} className="hover:bg-[var(--bg-subtle)] transition-colors">
                      <td className="px-6 py-3 font-medium text-[var(--fg)] text-sm">
                        {sub.email}
                      </td>
                      <td className="px-4 py-3 text-[var(--fg-faint)] text-meta hidden sm:table-cell">
                        {format(new Date(sub.subscribedAt), 'd MMM yyyy')}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className={`text-meta font-semibold px-2 py-0.5 whitespace-nowrap ${STATUS_STYLE[sub.status] ?? STATUS_STYLE.PENDING}`}>
                          {STATUS_LABEL[sub.status] ?? sub.status}
                        </span>
                        <span className="block text-meta text-[var(--fg-faint)] mt-1">{topics(sub)}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {search && (
                <p className="px-6 py-3 text-meta text-[var(--fg-faint)] border-t border-rule">
                  Showing {filtered.length} of {subscribers.length} subscribers
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
