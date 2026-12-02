import { articleStatusLabel } from '@/lib/articleStatusLabel'
import { wordCountFromContent } from '@/lib/readTime'
import { requirePortalRole } from '@/lib/portalAccess'
import { AdminOverview } from '@/components/admin/AdminOverview'
import { loadAdminOverview } from '@/lib/adminOverview'
import { prisma } from '@/lib/prisma'
import Link from 'next/link'
import { format, formatDistanceToNow } from 'date-fns'
import { ACHIEVEMENT_TYPES, COMMISSIONING_BRIEF_KEY, STREAK_INTERVAL_WEEKS } from '@/lib/constants'
import { isStreakStillActive } from '@/lib/gamification/streaks'
import { NotificationBell } from '@/components/editorial/NotificationBell'
import { DraftsSection } from '@/components/editorial/DraftsSection'
import { TrophySection, type TrophyRecord } from '@/components/editorial/TrophySection'
import { StreakCard } from '@/components/editorial/StreakCard'
import { StreakCadenceControl } from '@/components/editorial/StreakCadenceControl'
import { TeamProfileNudge } from '@/components/editorial/TeamProfileNudge'
import { FirstPublishBanner } from '@/components/editorial/FirstPublishBanner'
import { SeriesCompleteBadges } from '@/components/editorial/SeriesCompleteBadges'
import { CommissioningBriefEditor } from '@/components/editorial/CommissioningBriefEditor'
import { ReadQualityBadge } from '@/components/editorial/ReadQualityBadge'
import type { Metadata } from 'next'
import { loadEditorCategoryScope } from '@/lib/articleCategoryAccess'
import { articleWhereForEditorScope, type EditorCategoryScope } from '@/lib/articleCategoryScope'

export const metadata: Metadata = {
  title: 'Dashboard | Editorial',
  robots: { index: false, follow: false },
}

export default async function EditorialDashboard() {
  const session = await requirePortalRole(['ADMIN', 'EDITOR', 'WRITER', 'GROWTH'])

  const userId = session.user.id
  const role = session.user.role
  const isAdmin = role === 'ADMIN'
  const isEditor = role === 'ADMIN' || role === 'EDITOR'
  const isGrowth = role === 'GROWTH'
  const isWriter = role === 'WRITER'
  // Streaks, achievement banners and the streak card are for authors only.
  const isWriterOrAdmin = isWriter || isAdmin

  let editorScope: EditorCategoryScope | null = null
  if (role === 'EDITOR') {
    editorScope = await loadEditorCategoryScope(userId)
  }

  // Wrap all DB queries so a failure surfaces as an error banner rather
  // than silently returning empty data that makes the dashboard look healthy.
  let fetchError = false
  const [myArticles, pendingArticles, publishedCount, myDrafts, totalViews, userCount] =
    await Promise.all([
      // Growth users don't need the articles table list.
      // Five, not eight: this is the dashboard preview of the article table and
      // it has a "View all" link. At eight rows it was the tallest block on the
      // page by some way, and the full list one click away is paginated anyway.
      isGrowth
        ? Promise.resolve([])
        : prisma.article.findMany({
            where: {
              deletedAt: null,
              ...(role === 'WRITER' ? { authorId: userId } : {}),
              ...(editorScope ? articleWhereForEditorScope(editorScope) : {}),
            },
            orderBy: { updatedAt: 'desc' },
            take: 5,
            include: { category: true, author: true },
          }),

      isEditor
        ? prisma.article.findMany({
            where: {
              status: 'PENDING_REVIEW',
              deletedAt: null,
              ...(editorScope ? articleWhereForEditorScope(editorScope) : {}),
            },
            orderBy: { updatedAt: 'asc' },
            take: 10,
            include: { author: true, category: true, _count: { select: { views: true } } },
          })
        : Promise.resolve([]),

      prisma.article.count({
        where: {
          status: 'PUBLISHED',
          deletedAt: null,
          ...(role === 'WRITER' ? { authorId: userId } : {}),
          ...(editorScope ? articleWhereForEditorScope(editorScope) : {}),
        },
      }),

      // Growth users don't have drafts
      isGrowth
        ? Promise.resolve([])
        : prisma.article.findMany({
            where: { authorId: userId, status: 'DRAFT', deletedAt: null },
            orderBy: { updatedAt: 'desc' },
            take: 10,
            select: {
              id: true,
              title: true,
              updatedAt: true,
              content: true,
              category: { select: { name: true } },
            },
          }) as Promise<{ id: string; title: string; updatedAt: Date; content: string; category: { name: string } | null }[]>,

      // Growth users also see total views
      isEditor || isGrowth
        ? prisma.article.aggregate({
            where: {
              deletedAt: null,
              ...(editorScope ? articleWhereForEditorScope(editorScope) : {}),
            },
            _sum: { viewCount: true },
          })
            .then((r) => r._sum.viewCount ?? 0)
        : Promise.resolve(0),

      // Single source of truth: total registered accounts — the same number the
      // "Users" card links to on /editorial/users (GET /api/admin/stats → total).
      // Previously this counted only ADMIN/EDITOR/WRITER, so the dashboard showed
      // "7" while the users page showed "12" for the same data (Priority 4).
      isEditor
        ? prisma.user.count()
        : Promise.resolve(0),
    ]).catch((err) => {
      console.error('[editorial/dashboard] DB error:', err)
      // eslint-disable-next-line react-hooks/immutability -- server component, no render cycle
      fetchError = true
      return [[], [], 0, [], 0, 0] as const
    })

  const statusClass: Record<string, string> = {
    DRAFT: 'status--draft',
    PENDING_REVIEW: 'status--review',
    PUBLISHED: 'status--published',
    SCHEDULED: 'status--scheduled',
    REJECTED: 'status--rejected',
    ARCHIVED: 'status--archived',
  }

  const wordCount = wordCountFromContent

  const rawTrophies = !isGrowth
    ? await prisma.articleTrophy
        .findMany({
          where: { article: { authorId: userId, deletedAt: null } },
          include: { article: { select: { title: true, slug: true } } },
          orderBy: { awardedAt: 'desc' },
        })
        .catch((err) => {
          console.error('[editorial/dashboard] Trophy fetch error:', err)
          fetchError = true
          return []
        })
    : []

  const myTrophies: TrophyRecord[] = rawTrophies.map((t) => ({
    id: t.id,
    trophy: t.trophy,
    awardedAt: t.awardedAt.toISOString(),
    seenAt: t.seenAt?.toISOString() ?? null,
    article: t.article,
  }))

  // Publishing streak (WRITER + ADMIN only), fetched server-side via Prisma the
  // same way trophies are, rather than through the /api/user/streak route.
  const streak = isWriterOrAdmin
    ? await prisma.writerStreak.findUnique({ where: { userId } }).catch((err) => {
        console.error('[editorial/dashboard] Streak fetch error:', err)
        return null
      })
    : null

  // Unseen one-time achievements (WRITER + ADMIN only) that drive the dashboard
  // banners. Seen ones are filtered out in the query so they never render.
  const unseenAchievements = isWriterOrAdmin
    ? await prisma.writerAchievement
        .findMany({ where: { userId, seenAt: null }, orderBy: { awardedAt: 'desc' } })
        .catch((err) => {
          console.error('[editorial/dashboard] Achievement fetch error:', err)
          return []
        })
    : []

  const firstPublishAchievement =
    unseenAchievements.find((a) => a.type === ACHIEVEMENT_TYPES.FIRST_PUBLISH) ?? null
  const seriesCompleteAchievements = unseenAchievements.filter(
    (a) => a.type === ACHIEVEMENT_TYPES.SERIES_COMPLETE
  )

  // Resolve series titles for the series-complete badges (referenceId is the series id).
  const seriesAchievementIds = seriesCompleteAchievements
    .map((a) => a.referenceId)
    .filter((id): id is string => Boolean(id))
  const seriesTitles = seriesAchievementIds.length
    ? await prisma.series
        .findMany({ where: { id: { in: seriesAchievementIds } }, select: { id: true, title: true } })
        .catch(() => [] as { id: string; title: string }[])
    : []
  const seriesTitleById = new Map(seriesTitles.map((s) => [s.id, s.title]))

  // Commissioning brief: writers see the text, ADMIN/GROWTH edit it. Fetched
  // server-side; the read is guarded because the site_settings table may not exist
  // yet (see the WAITING FOR SCHEMA note), in which case the brief is treated as absent.
  const commissioningBrief =
    isWriter || isAdmin || isGrowth
      ? await prisma.siteSetting
          .findUnique({ where: { key: COMMISSIONING_BRIEF_KEY }, select: { value: true } })
          .then((s) => s?.value ?? null)
          .catch(() => null)
      : null

  const growthMetrics = isGrowth
    ? await loadGrowthMetrics()
    : null

  // Administrators get an operational overview; no other role sees these figures.
  const adminOverview = isAdmin ? await loadAdminOverview() : null

  const lede = isGrowth
    ? 'Audience growth, engagement and community activity.'
    : isAdmin
    ? 'You have full editorial access.'
    : isEditor
    ? 'The review queue and the articles in your sections.'
    : 'Your articles, drafts and what the desk is looking for.'

  return (
    <div className="portal-page">
      {/* Surface DB errors rather than silently rendering empty data */}
      {fetchError && (
        <p className="portal-alert mb-6">
          Some dashboard data could not be loaded. This is usually a temporary database issue.
          Please refresh the page.
        </p>
      )}

      <header className="portal-head">
        <div>
          <h1 className="portal-title">{isGrowth ? 'Growth dashboard' : 'Welcome back.'}</h1>
          <p className="portal-lede">{lede}</p>
        </div>
        <div className="portal-actions">
          {!isGrowth && (
            <Link href="/editorial/articles/new" className="button button--primary">
              New article
            </Link>
          )}
          <NotificationBell userId={session.user.id} />
        </div>
      </header>

      {adminOverview && <AdminOverview overview={adminOverview} />}

      <TeamProfileNudge userId={userId} />

      {/* One-time achievement notes (first publish, then series completion) */}
      {firstPublishAchievement && (
        <FirstPublishBanner achievementId={firstPublishAchievement.id} />
      )}
      {seriesCompleteAchievements.length > 0 && (
        <SeriesCompleteBadges
          items={seriesCompleteAchievements.map((a) => ({
            id: a.id,
            title: a.referenceId ? seriesTitleById.get(a.referenceId) ?? null : null,
          }))}
        />
      )}

      {/* Your figures: a row of numbers with their labels, no boxes. */}
      <section className="portal-section" aria-labelledby="dash-figures">
        <div className="portal-section-head">
          <h2 id="dash-figures" className="portal-heading">{isWriter ? 'Your figures' : 'At a glance'}</h2>
        </div>
        <dl className="portal-figures">
          {!isGrowth && <Figure label="My Drafts" value={myDrafts.length} />}
          <Figure label="Published" value={publishedCount} />
          {isEditor && <Figure label="Pending Review" value={pendingArticles.length} />}
          {(isEditor || isGrowth) && <Figure label="Total Views" value={totalViews.toLocaleString()} />}
          {isAdmin && <Figure label="Users" value={userCount} href="/editorial/users" />}
          {isWriterOrAdmin && (
            <StreakCard
              currentStreak={
                streak?.currentStreak && streak.lastPublishedAt &&
                isStreakStillActive(streak.lastPublishedAt, streak.intervalWeeks ?? STREAK_INTERVAL_WEEKS.DEFAULT)
                  ? streak.currentStreak
                  : 0
              }
            />
          )}
        </dl>
        {/* Streak cadence - writers/admins choose how often they must publish */}
        {isWriterOrAdmin && (
          <div className="mt-4">
            <StreakCadenceControl
              initialIntervalWeeks={streak?.intervalWeeks ?? STREAK_INTERVAL_WEEKS.DEFAULT}
            />
          </div>
        )}
      </section>

      {growthMetrics && (
        <section className="portal-section grid grid-cols-1 gap-x-10 gap-y-8 lg:grid-cols-2">
          <div>
            <div className="portal-section-head"><h2 className="portal-heading">Audience growth</h2></div>
            <dl className="portal-figures">
              <Figure label="Subscribers" value={growthMetrics.subscriberCount.toLocaleString()} />
              <Figure label="New in 30 days" value={growthMetrics.newSubscribers.toLocaleString()} />
              <Figure label="Views in 30 days" value={growthMetrics.viewsLast30.toLocaleString()} />
              <Figure label="Total views" value={totalViews.toLocaleString()} />
            </dl>
          </div>
          <div>
            <div className="portal-section-head"><h2 className="portal-heading">Where readers came from</h2><span className="portal-meta">Last 30 days</span></div>
            {growthMetrics.sources.length > 0 ? (
              <ul className="portal-list">
                {growthMetrics.sources.map((source) => (
                  <li key={source.label} className="flex items-baseline justify-between gap-4 text-ui">
                    <span className="text-muted">{source.label}</span>
                    <span className="font-semibold tabular-nums">{source.count.toLocaleString()}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-ui text-faint">No source data yet.</p>
            )}
          </div>
        </section>
      )}

      {/* Pending review queue */}
      {isEditor && pendingArticles.length > 0 && (
        <section className="portal-section" aria-labelledby="dash-review">
          <div className="portal-section-head">
            <h2 id="dash-review" className="portal-heading">
              Pending Review <span className="portal-count">{pendingArticles.length} waiting</span>
            </h2>
            <Link href="/editorial/review" className="portal-link">Review queue</Link>
          </div>
          <ul className="portal-list">
            {pendingArticles.map((article) => (
              <li key={article.id} className="flex items-start gap-4">
                <div className="flex-1 min-w-0">
                  <Link href={`/editorial/review/${article.id}`} className="portal-row-title text-ui line-clamp-2">
                    {/* Bug 7 */}
                    {article.title || <span className="italic text-faint">(Untitled)</span>}
                  </Link>
                  <p className="portal-meta mt-0.5">
                    {article.author.name} · {article.category?.name ?? 'Uncategorised'} ·{' '}
                    {wordCount(article.content).toLocaleString()} words ·{' '}
                    submitted {formatDistanceToNow(new Date(article.updatedAt), { addSuffix: true })}
                  </p>
                </div>
                <Link href={`/editorial/review/${article.id}`} className="button shrink-0">
                  Review
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Commissioning brief editor - ADMIN and GROWTH only. Writers see the
          rendered brief above their article table instead. */}
      {(isAdmin || isGrowth) && (
        <section className="portal-section">
          <CommissioningBriefEditor initialBrief={commissioningBrief} userRole={role} />
        </section>
      )}

      {/* Commissioning brief - writers only. Signals what the desk wants now. */}
      {isWriter && commissioningBrief && commissioningBrief.trim() !== '' && (
        <section className="portal-section">
          <div className="portal-section-head"><h2 className="portal-heading">What we are looking for</h2></div>
          <p className="portal-note whitespace-pre-line">{commissioningBrief}</p>
        </section>
      )}

      {/* My Drafts - hidden for growth */}
      {!isGrowth && myDrafts.length > 0 && (
        <section className="portal-section" aria-labelledby="dash-drafts">
          <div className="portal-section-head">
            <h2 id="dash-drafts" className="portal-heading">
              My Drafts <span className="portal-count">{myDrafts.length} saved</span>
            </h2>
            <Link href="/editorial/articles?status=DRAFT" className="portal-link">All drafts</Link>
          </div>
          <DraftsSection
            drafts={myDrafts.map((draft) => ({
              id: draft.id,
              title: draft.title,
              updatedAt: draft.updatedAt,
              wordCount: wordCount(draft.content),
              category: draft.category,
            }))}
          />
        </section>
      )}

      {/* Recent articles table - hidden for growth */}
      {!isGrowth && (
        <section className="portal-section" aria-labelledby="dash-recent">
          <div className="portal-section-head">
            <h2 id="dash-recent" className="portal-heading">{role === 'WRITER' ? 'My Articles' : 'Recent Articles'}</h2>
            <Link href="/editorial/articles" className="portal-link">All articles</Link>
          </div>
          {myArticles.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="portal-table">
                <thead>
                  <tr>
                    <th scope="col">Article</th>
                    <th scope="col" className="hidden sm:table-cell">Category</th>
                    <th scope="col" className="hidden md:table-cell">Updated</th>
                    {isWriter && <th scope="col" className="hidden lg:table-cell">Quality</th>}
                    <th scope="col" className="text-right">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {myArticles.map((article) => (
                    <tr key={article.id}>
                      <td>
                        <Link href={`/editorial/articles/${article.id}/edit`} className="portal-row-title line-clamp-1">
                          {/* Bug 7 */}
                          {article.title || <span className="italic text-faint">(Untitled)</span>}
                        </Link>
                        {isEditor && <p className="portal-meta mt-0.5">{article.author.name}</p>}
                        {article.editorialCommendation && (
                          <p className="mt-1 border-l-2 border-gold pl-2 text-meta italic text-muted">
                            {article.editorialCommendation}
                          </p>
                        )}
                      </td>
                      <td className="portal-meta hidden sm:table-cell">{article.category?.name ?? 'Uncategorised'}</td>
                      <td className="portal-meta hidden md:table-cell whitespace-nowrap">{format(new Date(article.updatedAt), 'd MMM yyyy')}</td>
                      {isWriter && (
                        <td className="hidden lg:table-cell">
                          {article.status === 'PUBLISHED' && <ReadQualityBadge score={article.engagementScore} />}
                        </td>
                      )}
                      <td className="text-right">
                        <span className={`status ${statusClass[article.status] ?? ''}`}>{articleStatusLabel(article.status)}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-ui text-muted py-6">
              No articles yet.{' '}
              <Link href="/editorial/articles/new" className="portal-link">Write your first article.</Link>
            </p>
          )}
        </section>
      )}

      {/* Shortcuts, as plain links */}
      <nav className="portal-section" aria-label="Shortcuts">
        <div className="portal-section-head"><h2 className="portal-heading">Elsewhere in the portal</h2></div>
        <ul className="flex flex-wrap gap-x-6 gap-y-2">
          {isGrowth ? (
            <>
              <li><Link href="/editorial/analytics" className="portal-link">Analytics</Link></li>
              <li><Link href="/editorial/growth/subscribers" className="portal-link">Subscribers</Link></li>
              <li><Link href="/editorial/growth/writer-activity" className="portal-link">Writer Activity</Link></li>
              <li><Link href="/editorial/growth/engagement" className="portal-link">Engagement</Link></li>
            </>
          ) : (
            <>
              <li><Link href="/editorial/articles" className="portal-link">All Articles</Link></li>
              <li><Link href="/editorial/readers" className="portal-link">Your Readers</Link></li>
              {isAdmin && <li><Link href="/editorial/users" className="portal-link">Manage Users</Link></li>}
              {isEditor && <li><Link href="/editorial/series" className="portal-link">Article Series</Link></li>}
            </>
          )}
        </ul>
      </nav>

      {/* Trophies - hidden for growth users */}
      {!isGrowth && myTrophies.length > 0 && (
        <section className="portal-section">
          <TrophySection trophies={myTrophies} />
        </section>
      )}
    </div>
  )
}

function Figure({ label, value, href }: { label: string; value: number | string; href?: string }) {
  const body = (
    <>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </>
  )
  return href ? (
    <Link href={href} className="portal-figure block">{body}</Link>
  ) : (
    <div className="portal-figure">{body}</div>
  )
}

async function loadGrowthMetrics() {
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
  const [subscriberCount, newSubscribers, viewsLast30, recentViews] = await Promise.all([
    prisma.subscriber.count({ where: { status: 'ACTIVE' } }).catch(() => 0),
    prisma.subscriber.count({ where: { status: 'ACTIVE', confirmedAt: { gte: since } } }).catch(() => 0),
    prisma.articleView.count({ where: { viewedAt: { gte: since } } }).catch(() => 0),
    prisma.articleView
      .findMany({
        where: { viewedAt: { gte: since } },
        select: { source: true, referrer: true },
        take: 500,
      })
      .catch(() => [] as { source: string | null; referrer: string | null }[]),
  ])

  const counts = new Map<string, number>()
  for (const view of recentViews) {
    const label = view.source || classifyReferrer(view.referrer)
    counts.set(label, (counts.get(label) ?? 0) + 1)
  }

  return {
    subscriberCount,
    newSubscribers,
    viewsLast30,
    sources: Array.from(counts.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5),
  }
}

function classifyReferrer(referrer: string | null): string {
  if (!referrer) return 'Direct'
  try {
    const host = new URL(referrer).hostname.replace(/^www\./, '')
    if (host.includes('google')) return 'Search'
    if (host.includes('linkedin')) return 'LinkedIn'
    if (host.includes('instagram')) return 'Instagram'
    if (host.includes('twitter') || host.includes('x.com') || host.includes('t.co')) return 'X'
    return host || 'Other'
  } catch {
    return 'Other'
  }
}
