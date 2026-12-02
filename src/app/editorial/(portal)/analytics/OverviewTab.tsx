'use client'

import { Line } from 'react-chartjs-2'
import { COLORS } from '@/lib/constants'
import {
  Chart as ChartJS,
  CategoryScale, LinearScale, PointElement, LineElement, Filler, Tooltip,
  type ChartOptions,
} from 'chart.js'
import type { Period } from './AnalyticsDashboard'
import { WeeklyGrowthReview } from './WeeklyGrowthReview'

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Filler, Tooltip)

export interface OverviewData {
  summary: {
    viewsInPeriod: number
    viewsChange: number | null
    totalViews: number
    viewsSinceLaunch: number
    viewsBeforeLaunch: number
    siteViewsInPeriod: number
    siteViewsAllTime: number
    totalPublished: number
    subscriberCount: number
    subscribersInPeriod: number
    subscriberChange: number | null
  }
  trafficData: { label: string; views: number; published: number }[]
}


function StatCard({
  label, value, trend,
}: {
  label: string
  value: number | string
  trend?: number | null
}) {
  return (
    <div className="h-full border-t border-rule-strong pt-2">
      <p className="text-meta text-muted">{label}</p>
      <p className="mt-0.5 text-[1.5rem] font-semibold leading-tight text-ink tabular-nums">
        {typeof value === 'number' ? value.toLocaleString() : value}
      </p>
      {trend != null && (
        <p className={`mt-1 text-meta ${trend > 0 ? 'text-ok' : trend < 0 ? 'text-error' : 'text-faint'}`}>
          {trend > 0 ? `+${trend}%` : trend < 0 ? `${trend}%` : 'No change'} vs previous period
        </p>
      )}
    </div>
  )
}

const PERIOD_LABELS: Record<Period, string> = {
  '24h': 'last 24 hours',
  '7d': 'last 7 days',
  '30d': 'last 30 days',
  '90d': 'last 90 days',
}

export function OverviewTab({ data, loading, period }: { data: OverviewData | null; loading: boolean; period: Period }) {
  const lineData = {
    labels: data?.trafficData.map(d => d.label) ?? [],
    datasets: [{
      label: 'Article views',
      data: data?.trafficData.map(d => d.views) ?? [],
      borderColor: '#c9a227',
      backgroundColor: 'rgba(201,162,39,0.08)',
      borderWidth: 2.5,
      pointRadius: 0,
      pointHoverRadius: 5,
      pointHoverBackgroundColor: '#c9a227',
      tension: 0.4,
      fill: true,
    }],
  }

  const lineOptions: ChartOptions<'line'> = {
    responsive: true,
    maintainAspectRatio: true,
    aspectRatio: period === '90d' ? 4 : 3.2,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: COLORS.NAVY, titleColor: COLORS.GOLD, bodyColor: COLORS.CREAM,
        padding: 12, cornerRadius: 0,
        callbacks: { label: item => ` ${(item.raw as number).toLocaleString()} views` },
      },
    },
    scales: {
      x: {
        grid: { display: false },
        ticks: {
          color: 'rgba(26,39,68,0.45)', font: { size: 10 }, maxRotation: 0,
          maxTicksLimit: period === '24h' ? 12 : period === '90d' ? 12 : 10,
        },
        border: { display: false },
      },
      y: {
        grid: { color: 'rgba(26,39,68,0.06)' },
        ticks: { color: 'rgba(26,39,68,0.45)', font: { size: 10 }, maxTicksLimit: 5 },
        border: { display: false },
        beginAtZero: true,
      },
    },
  }

  if (loading || !data) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="border border-rule p-5 animate-pulse">
              <div className="h-2.5 bg-[var(--bg-subtle)] w-20 mb-3" />
              <div className="h-8 bg-[var(--bg-subtle)] w-24" />
            </div>
          ))}
        </div>
        <div className="border border-rule p-6 animate-pulse h-64" />
      </div>
    )
  }

  const { summary } = data
  const hasViewData = data.trafficData.some((d) => d.views > 0)
  const hasAnyData = summary.siteViewsAllTime > 0 || summary.subscriberCount > 0

  return (
    <div key="overview" className="space-y-6">
      {/* Getting-started hint for a brand-new site with no tracked activity yet,
          so the all-zero overview reads as "nothing has happened yet" rather
          than looking broken. */}
      {!hasAnyData && (
        <div className="bg-wash border border-rule px-5 py-4 text-sm text-[var(--fg-muted)]">
          <span className="font-semibold text-[var(--fg)]">No analytics data yet.</span>{' '}
          Views and subscriber numbers will appear here as readers visit the site and sign up.
        </div>
      )}

      {/* Stat cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div>
          <StatCard label={`Article views: ${PERIOD_LABELS[period]}`} value={summary.viewsInPeriod} trend={summary.viewsChange} />
        </div>
        <div>
          <StatCard label="Total article views all time" value={summary.totalViews} />
        </div>
        <div>
          <StatCard label="Published articles" value={summary.totalPublished} />
        </div>
        <div>
          <StatCard label="Subscribers" value={summary.subscriberCount} trend={summary.subscriberChange} />
        </div>
      </div>

      {/* Site-wide visits are page views, not unique people. Keep the existing
          editorial cards and chart intact, and add this separate subsection. */}
      <div className="space-y-3">
        <h2 className="text-meta font-semibold text-[var(--fg)]">Site traffic</h2>
        <div className="grid grid-cols-2 gap-4">
          <StatCard label={`Site page views: ${PERIOD_LABELS[period]}`} value={summary.siteViewsInPeriod} />
          <StatCard label="Recorded site page views to date" value={summary.siteViewsAllTime} />
        </div>
        <p className="text-meta text-[var(--fg-faint)]">
          Includes article views and other public page views. These are page loads, not unique visitors.
          Non-article page tracking began on 27 October 2026. Earlier public-page visits cannot be reconstructed.
        </p>
        <div className="border-t border-rule pt-4 grid grid-cols-2 gap-4">
          <div>
            <p className="text-meta text-[var(--fg-faint)] mb-1">Article views since public launch · 23 October</p>
            <p className="text-xl font-semibold text-[var(--fg)] tabular-nums">{summary.viewsSinceLaunch.toLocaleString()}</p>
          </div>
          <div>
            <p className="text-meta text-[var(--fg-faint)] mb-1">Earlier recorded article views</p>
            <p className="text-xl font-semibold text-[var(--fg)] tabular-nums">{summary.viewsBeforeLaunch.toLocaleString()}</p>
          </div>
        </div>
      </div>

      <WeeklyGrowthReview />

      {/* Comparison row */}
      <div
        className="grid grid-cols-2 gap-4"
      >
        {[
          { label: 'Article views this period', curr: summary.viewsInPeriod, change: summary.viewsChange },
          { label: 'New subscribers', curr: summary.subscribersInPeriod, change: summary.subscriberChange },
        ].map(({ label, curr, change }) => (
          <div key={label} className="border border-rule px-5 py-3 flex items-center justify-between">
            <span className="text-meta text-[var(--fg-faint)]">{label}</span>
            <div className="flex items-center gap-3">
              <span className="text-sm font-semibold text-[var(--fg)] font-serif">
                {curr.toLocaleString()}
              </span>
              {change != null && (
                <span className={`flex items-center gap-0.5 text-meta font-semibold ${
                  change > 0 ? 'text-ok' : change < 0 ? 'text-error' : 'text-[var(--fg-faint)]'
                }`}>
                  {change > 0 ? `+${change}%` : change < 0 ? `${change}%` : '0%'}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Views chart */}
      <div
        className="border border-rule"
      >
        <div className="px-6 py-4 border-b border-rule flex items-center justify-between">
          <h2 className="text-meta font-semibold text-[var(--fg)]">Article views over time</h2>
          <span className="text-meta text-[var(--fg-faint)]">{PERIOD_LABELS[period]}</span>
        </div>
        <div className="p-6">
          {hasViewData ? (
            <Line data={lineData} options={lineOptions} />
          ) : (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <p className="text-[var(--fg)] text-sm font-semibold mb-1">No article views in {PERIOD_LABELS[period]}</p>
              <p className="text-[var(--fg-faint)] text-sm max-w-xs">
                The traffic chart fills in as readers view articles. Try a longer period or check back soon.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
