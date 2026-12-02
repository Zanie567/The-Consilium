'use client'


export interface EngagementData {
  reading?: {
    visits: number
    thirtySecondReads: number
    ninetySecondReads: number
    engagedReads: number
    fiveMinuteReads: number
    fiveMinuteReaders: number
    averageActiveSeconds: number
    consentedReaders: number
    returningReaders: number
    top: { id: string; title: string; visits: number; engaged: number; seconds: number }[]
    daily: { day: string; visits: number; engaged: number; five: number; seconds: number }[]
  } | null
  commentRates: {
    id: string
    title: string
    category: string | null
    views: number
    comments: number
    commentRate: number
  }[]
  mostDiscussed: {
    id: string
    title: string
    viewCount: number
    category: string | null
    commentCount: number
  }[]
  debateParticipation: {
    title: string
    totalVotes: number
    forPct: number
    againstPct: number
    voteRate: number
  }[]
  upvoteTrend: { current: number; previous: number; change: number | null }
  mostSaved: { id: string; title: string; authorName: string | null; count: number }[]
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

export function EngagementTab({
  data,
  loading,
}: {
  data: EngagementData | null
  loading: boolean
}) {
  if (loading || !data) {
    return (
      <div className="space-y-6">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="border border-rule p-6 animate-pulse h-48"
          />
        ))}
      </div>
    )
  }

  const { upvoteTrend } = data

  return (
    <div
      key="engagement"
      className="space-y-6"
    >
      <TabCard title="Active reading">
        {data.reading ? (
          <div className="p-6 space-y-5">
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
              {[
                ['Tracked reading sessions', data.reading.visits],
                ['30s+ active reads', data.reading.thirtySecondReads],
                ['90s+ active reads', data.reading.ninetySecondReads],
                ['5min+ active reads', data.reading.engagedReads],
                ['Readers with 5 active minutes', data.reading.fiveMinuteReaders],
                ['Average active seconds', data.reading.averageActiveSeconds],
              ].map(([label, value]) => (
                <div key={label}>
                  <p className="text-meta text-[var(--fg-faint)]">{label}</p>
                  <p className="text-2xl font-semibold">{value}</p>
                </div>
              ))}
            </div>
            <p className="text-meta text-[var(--fg-muted)]">
              Active time counts while visible, focused and interacting within 60 seconds.
              Approximate, capped at two hours per visit. Returning readership:{' '}
              {data.reading.returningReaders} of {data.reading.consentedReaders} consented readers
              seen on an earlier UTC day within 90 days. Unconsented readers are excluded from this
              measure.
            </p>
            <h3 className="text-sm font-semibold">Highest active reading time</h3>
            {data.reading.top.length ? (
              <ol className="space-y-2">
                {data.reading.top.map((row) => (
                  <li key={row.id} className="flex gap-4 text-sm">
                    <span className="flex-1 min-w-0 break-words">{row.title}</span>
                    <span>
                      {Math.round(row.seconds / 60)} active min · {row.engaged} engaged reads
                    </span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-sm">No reading data yet.</p>
            )}
            {data.reading.daily.length > 0 && (
              <details>
                <summary className="text-sm cursor-pointer">Performance by UTC day</summary>
                <div className="overflow-x-auto">
                  <table className="w-full text-meta mt-3">
                    <thead>
                      <tr>
                        <th scope="col">Day</th>
                        <th scope="col">Visits</th>
                        <th scope="col">Engaged reads</th>
                        <th scope="col">Five minutes</th>
                        <th scope="col">Active minutes</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.reading.daily.map((row) => (
                        <tr key={row.day}>
                          <th scope="row">{row.day}</th>
                          <td>{row.visits}</td>
                          <td>{row.engaged}</td>
                          <td>{row.five}</td>
                          <td>{Math.round(row.seconds / 60)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            )}
          </div>
        ) : (
          <p role="status" className="p-6 text-sm">
            Active-reading metrics are temporarily unavailable.
          </p>
        )}
      </TabCard>
      {/* Comment rate + upvote trend stat */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <TabCard title="Comment rate by article">
            {data.commentRates.length === 0 ? (
              <p className="px-6 py-8 text-center text-[var(--fg-faint)] text-sm">
                No comment data yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-rule">
                      <th className="px-6 py-3 text-left text-[var(--fg-faint)] text-meta font-semibold">
                        Article
                      </th>
                      <th className="px-4 py-3 text-right text-[var(--fg-faint)] text-meta font-semibold hidden sm:table-cell">
                        Views
                      </th>
                      <th className="px-4 py-3 text-right text-[var(--fg-faint)] text-meta font-semibold">
                        Comments
                      </th>
                      <th className="px-4 py-3 text-right text-[var(--fg-faint)] text-meta font-semibold">
                        Per 100 views
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {data.commentRates.map((a) => (
                      <tr key={a.id} className="hover:bg-[var(--bg-subtle)] transition-colors">
                        <td className="px-6 py-3">
                          <p className="font-medium text-[var(--fg)] line-clamp-1">{a.title}</p>
                          {a.category && (
                            <p className="text-meta text-[var(--fg-faint)]">{a.category}</p>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right text-[var(--fg-faint)] tabular-nums hidden sm:table-cell">
                          {a.views.toLocaleString()}
                        </td>
                        <td className="px-4 py-3 text-right font-medium text-[var(--fg)] tabular-nums">
                          {a.comments}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <span className="text-accent-ink font-semibold tabular-nums">{a.commentRate}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </TabCard>
        </div>

        <div>
          <TabCard title="Comment upvotes">
            <div className="p-6">
              <p
                className="text-4xl font-semibold text-[var(--fg)] mb-1 font-serif"
              >
                {upvoteTrend.current.toLocaleString()}
              </p>
              <p className="text-meta text-[var(--fg-faint)] mb-4">upvotes this period</p>
              {upvoteTrend.change != null && (
                <div
                  className={`flex items-center gap-1 text-meta font-semibold ${
                    upvoteTrend.change > 0
                      ? 'text-ok'
                      : upvoteTrend.change < 0
                        ? 'text-error'
                        : 'text-[var(--fg-faint)]'
                  }`}
                >
                  <span>
                    {upvoteTrend.change > 0 ? `+${upvoteTrend.change}%` : `${upvoteTrend.change}%`}{' '}
                    vs prev period
                  </span>
                </div>
              )}
              <div className="mt-4 pt-4 border-t border-rule">
                <p className="text-meta text-[var(--fg-faint)] mb-1">
                  Previous period
                </p>
                <p
                  className="text-lg font-semibold text-[var(--fg-muted)] font-serif"
                >
                  {upvoteTrend.previous.toLocaleString()}
                </p>
              </div>
            </div>
          </TabCard>
        </div>
      </div>

      {/* Most discussed */}
      <div>
        <TabCard title="Most discussed articles">
          {data.mostDiscussed.length === 0 ? (
            <p className="px-6 py-8 text-center text-[var(--fg-faint)] text-sm">
              No discussions yet.
            </p>
          ) : (
            <div className="divide-y divide-[var(--border)]">
              {data.mostDiscussed.map((a, i) => (
                <div
                  key={a.id}
                  className="flex items-center gap-4 px-6 py-3.5 hover:bg-[var(--bg-subtle)] transition-colors"
                >
                  <span className="text-[var(--fg-faint)] text-meta font-semibold w-5 shrink-0 text-right">
                    {i + 1}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-[var(--fg)] line-clamp-1">{a.title}</p>
                    {a.category && (
                      <p className="text-meta text-[var(--fg-faint)] mt-0.5">{a.category}</p>
                    )}
                  </div>
                  <div className="shrink-0 text-right">
                    <span className="text-sm font-semibold text-[var(--fg)] tabular-nums">
                      {a.commentCount}
                    </span>
                    <span className="text-meta text-[var(--fg-faint)] ml-1">comments</span>
                    <p className="text-meta text-[var(--fg-faint)] mt-0.5">
                      {a.viewCount.toLocaleString()} views
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </TabCard>
      </div>

      {/* Debate participation */}
      {data.debateParticipation.length > 0 && (
        <div>
          <TabCard title="Debate participation">
            <div className="divide-y divide-[var(--border)]">
              {data.debateParticipation.map((d) => (
                <div key={d.title} className="px-6 py-4">
                  <div className="flex items-start justify-between gap-4 mb-2">
                    <p className="text-sm font-semibold text-[var(--fg)] line-clamp-2 flex-1">
                      {d.title}
                    </p>
                    <span className="text-meta text-[var(--fg-faint)] shrink-0 tabular-nums">
                      {d.totalVotes} votes
                    </span>
                  </div>
                  <div className="flex items-center gap-2 mb-1.5">
                    <span className="text-meta text-info font-semibold w-8 text-right tabular-nums">
                      {d.forPct}%
                    </span>
                    <div className="flex-1 h-2 bg-[var(--border)] overflow-hidden flex">
                      <div className="h-full bg-navy dark:bg-cream" style={{ width: `${d.forPct}%` }} />
                      <div className="h-full flex-1 bg-gold" />
                    </div>
                    <span className="text-meta text-accent-ink font-semibold w-8 tabular-nums">
                      {d.againstPct}%
                    </span>
                  </div>
                  <p className="text-meta text-[var(--fg-faint)]">
                    {d.voteRate} votes per 100 article views in this period
                  </p>
                </div>
              ))}
            </div>
          </TabCard>
        </div>
      )}

      {/* Most saved */}
      <div>
        <TabCard title="Most saved articles">
          {data.mostSaved.length === 0 ? (
            <p className="px-6 py-8 text-center text-[var(--fg-faint)] text-sm">
              No bookmark data yet.
            </p>
          ) : (
            <div className="divide-y divide-[var(--border)]">
              {data.mostSaved.map((a, i) => (
                <div
                  key={a.id}
                  className="flex items-center gap-4 px-6 py-3.5 hover:bg-[var(--bg-subtle)] transition-colors"
                >
                  <span className="text-[var(--fg-faint)] text-meta font-semibold w-5 shrink-0 text-right">
                    {i + 1}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-[var(--fg)] line-clamp-1">{a.title}</p>
                    {a.authorName && (
                      <p className="text-meta text-[var(--fg-faint)] mt-0.5">{a.authorName}</p>
                    )}
                  </div>
                  <span className="shrink-0 text-sm font-semibold text-[var(--fg)] tabular-nums">
                    {a.count}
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
