'use client'

import { Bar } from 'react-chartjs-2'
import { COLORS } from '@/lib/constants'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Tooltip,
  type ChartOptions,
} from 'chart.js'

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip)

export interface AudienceData {
  returnVisitorRate: {
    rate: number | null
    newCount: number
    returningCount: number
    trend: number | null
  }
  subscriberGrowth: { week: string; count: number }[]
  subscriberRatio: number | null
  totalSubscribers: number
  uniqueReaders: number
  mostBookmarked: {
    id: string
    title: string
    authorName: string | null
    category: string | null
    count: number
  }[]
}


function TabCard({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
  
}) {
  return (
    <div className="border border-rule overflow-hidden">
      <div className="px-6 py-4 border-b border-rule flex items-center gap-2">
        <h2 className="text-meta font-semibold text-[var(--fg)]">{title}</h2>
      </div>
      {children}
    </div>
  )
}

export function AudienceTab({ data, loading }: { data: AudienceData | null; loading: boolean }) {
  if (loading || !data) {
    return (
      <div className="space-y-6">
        {Array.from({ length: 3 }).map((_, i) => (
          <div
            key={i}
            className="border border-rule p-6 animate-pulse h-48"
          />
        ))}
      </div>
    )
  }

  const barData = {
    labels: data.subscriberGrowth.map((w) => w.week),
    datasets: [
      {
        label: 'New confirmed subscribers',
        data: data.subscriberGrowth.map((w) => w.count),
        backgroundColor: 'rgba(201,168,76,0.6)',
        borderColor: COLORS.GOLD_ALT,
        borderWidth: 1,
        borderRadius: 2,
      },
    ],
  }
  const barOptions: ChartOptions<'bar'> = {
    responsive: true,
    maintainAspectRatio: true,
    aspectRatio: 3,
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: COLORS.NAVY,
        titleColor: COLORS.GOLD,
        bodyColor: COLORS.CREAM,
        padding: 10,
        cornerRadius: 0,
        callbacks: { label: (item) => ` ${item.raw as number} confirmed active subscribers` },
      },
    },
    scales: {
      x: {
        grid: { display: false },
        ticks: { color: 'rgba(26,39,68,0.45)', font: { size: 10 }, maxRotation: 0 },
        border: { display: false },
      },
      y: {
        grid: { color: 'rgba(26,39,68,0.06)' },
        ticks: { color: 'rgba(26,39,68,0.45)', font: { size: 10 }, maxTicksLimit: 4 },
        border: { display: false },
        beginAtZero: true,
      },
    },
  }

  const { returnVisitorRate: rv } = data
  const total = rv.newCount + rv.returningCount || 1
  const newPct = Math.round((rv.newCount / total) * 100)
  const returnPct = rv.newCount + rv.returningCount ? 100 - newPct : 0

  return (
    <div
      key="audience"
      className="space-y-6"
    >
      {/* Return visitor + new vs returning */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div>
          <TabCard title="Returning readership (consented readers only)">
            <div className="p-6">
              <div className="flex items-end gap-3 mb-3">
                <span
                  className="text-4xl font-semibold text-[var(--fg)] font-serif"
                >
                  {rv.rate === null ? '—' : `${rv.rate}%`}
                </span>
                {rv.trend !== null && (
                  <span
                    className={`flex items-center gap-1 text-meta font-semibold mb-1 ${
                      rv.trend > 0
                        ? 'text-ok'
                        : rv.trend < 0
                          ? 'text-error'
                          : 'text-[var(--fg-faint)]'
                    }`}
                  >
                    {rv.trend > 0 ? `+${rv.trend}pp` : rv.trend < 0 ? `${rv.trend}pp` : 'No change'}{' '}
                    vs prev period
                  </span>
                )}
              </div>
              <p className="text-meta text-[var(--fg-faint)] mb-4">
                {rv.returningCount.toLocaleString()} of{' '}
                {(rv.newCount + rv.returningCount).toLocaleString()} consented readers were seen on
                an earlier UTC day within 90 days. Readers without consent are excluded.
              </p>

              {/* New vs returning bar */}
              <div className="space-y-2">
                <div className="h-3 rounded-full overflow-hidden flex bg-[var(--bg-subtle)]">
                  <div className="h-full bg-accent-ink" style={{ width: `${newPct}%` }} />
                  <div className="h-full bg-[var(--fg-faint)] flex-1" />
                </div>
                <div className="flex justify-between text-meta text-[var(--fg-faint)]">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-accent-ink inline-block" />
                    New: {newPct}% ({rv.newCount.toLocaleString()})
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[var(--fg-faint)] inline-block" />
                    Returning: {returnPct}% ({rv.returningCount.toLocaleString()})
                  </span>
                </div>
              </div>
            </div>
          </TabCard>
        </div>

        <div>
          <TabCard title="Subscriber snapshot">
            <div className="p-6 space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-meta text-[var(--fg-faint)]">
                  Total subscribers
                </span>
                <span
                  className="text-2xl font-semibold text-[var(--fg)] font-serif"
                >
                  {data.totalSubscribers.toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-meta text-[var(--fg-faint)]">
                  Consented readers (period)
                </span>
                <span
                  className="text-2xl font-semibold text-[var(--fg)] font-serif"
                >
                  {data.uniqueReaders.toLocaleString()}
                </span>
              </div>
              {data.subscriberRatio !== null && (
                <div className="pt-3 border-t border-rule">
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-meta text-[var(--fg-faint)]">
                      Subscriber / reader ratio
                    </span>
                    <span className="text-lg font-semibold text-accent-ink tabular-nums">
                      {data.subscriberRatio}×
                    </span>
                  </div>
                  <p className="text-meta text-[var(--fg-faint)]">
                    There are {data.subscriberRatio} subscribers per consented reader this period.
                    These populations overlap only partly.
                  </p>
                </div>
              )}
            </div>
          </TabCard>
        </div>
      </div>

      {/* Subscriber growth chart */}
      <div>
        <TabCard title="New confirmed subscribers: last 12 weeks">
          <div className="p-6">
            {data.subscriberGrowth.some((w) => w.count > 0) ? (
              <Bar data={barData} options={barOptions} />
            ) : (
              <p className="text-center text-[var(--fg-faint)] text-sm py-8">
                No newly confirmed active subscribers in the last 12 weeks.
              </p>
            )}
          </div>
        </TabCard>
      </div>

      {/* Most bookmarked */}
      <div>
        <TabCard title="Most bookmarked articles">
          {data.mostBookmarked.length === 0 ? (
            <p className="px-6 py-8 text-center text-[var(--fg-faint)] text-sm">
              No bookmark data yet.
            </p>
          ) : (
            <div className="divide-y divide-[var(--border)]">
              {data.mostBookmarked.map((article, i) => (
                <div
                  key={article.id}
                  className="flex items-center gap-4 px-6 py-3.5 hover:bg-[var(--bg-subtle)] transition-colors"
                >
                  <span className="text-[var(--fg-faint)] text-meta font-semibold w-5 shrink-0 text-right">
                    {i + 1}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-[var(--fg)] line-clamp-1">
                      {article.title || (
                        <span className="italic text-[var(--fg-faint)]">(Untitled)</span>
                      )}
                    </p>
                    <p className="text-meta text-[var(--fg-faint)] mt-0.5">
                      {article.authorName ?? 'Unknown'}
                      {article.category && ` · ${article.category}`}
                    </p>
                  </div>
                  <span className="shrink-0 text-sm font-semibold text-[var(--fg)] tabular-nums">
                    {article.count.toLocaleString()}
                    <span className="text-meta font-normal text-[var(--fg-faint)] ml-1">saves</span>
                  </span>
                </div>
              ))}
            </div>
          )}
        </TabCard>
      </div>
    </div>
  )
}
