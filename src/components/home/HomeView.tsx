import { readTimeLabel as estimateReadTime } from '@/lib/readTime'
import Link from 'next/link'
import { unstable_cache } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { publicDebateWhere } from '@/lib/debateVisibility'
import { findTrendingTagRows } from '@/lib/publicArticleReads'
import { publishedArticleWhere, ARTICLES_CACHE_TAG, PUBLIC_PAGE_REVALIDATE_SECONDS } from '@/lib/articleQueries'
import { ClientDate } from '@/components/ui/ClientDate'
import { NewsletterSignup } from '@/components/ui/NewsletterSignup'
import { CategoryTabs } from '@/components/ui/CategoryTabs'
import { ContinueReading } from '@/components/ui/ContinueReading'
import { ArticleCard } from '@/components/ui/ArticleCard'
import { DebatePanel, type DebateData } from '@/components/ui/DebatePanel'
import { EconomicTicker } from '@/components/ui/EconomicTicker'
import { displayAuthorName } from '@/lib/authorUtils'
import { safeJsonLd } from '@/lib/jsonLd'
import { HeroSection } from '@/components/ui/HeroSection'
import { ArticleEmptyState } from '@/components/ui/ArticleEmptyState'
import { getSectionEmptyState, siteEmptyState } from '@/lib/sectionEmptyStates'
import { ARTICLE_CARD_SELECT, toArticleCard } from '@/lib/publicArticleCards'
import { HOME_CAROUSEL_SETTING_KEY, orderHomeCarousel, parseHomeCarouselSetting } from '@/lib/homeCarousel'
import type { Metadata } from 'next'
import { SITE_NAME, SITE_URL } from '@/lib/constants'
import { canonicalAlternates, pageOpenGraph, pageTwitter } from '@/lib/seo'
import { BRAND_MARK } from '@/lib/brand'

// The homepage view, rendered by src/app/(home)/home-section/[category]/page.tsx: next.config.ts
// rewrites / there as the "All" view and /?category=<slug> as that tab, so the URL is unchanged.
// Every view is cached at the CDN (ISR) and identical for every visitor, so nothing here may read
// the session, cookies, headers or searchParams: the debate panel asks for the viewer's own vote
// after load. Every editorial change expires every view at once through revalidateArticleLists().
//
// There is deliberately no loading.tsx beside that route. With a loading boundary Next completes
// each tab navigation at once with the loading shell and commits the real one (and the URL) only
// when React retries after the server data arrives. Under CPU load that retry sometimes never
// happens: the RSC request returns 200 and the click is silently lost. Without the boundary the
// router waits for the data and commits. See tests/unit/home-no-loading-boundary.test.ts.
//
// Every list below is wrapped in the Next data cache, and every read lets a database failure
// propagate: a cached page must never be a degraded one. A failed first render shows the retryable
// error page; a failed background refresh keeps serving the last good copy.

/** The segment next.config.ts rewrites / (no category) to: the "All" view. Never a category slug. */
export const ALL_VIEW_SEGMENT = '_'

const PUBLIC_LIST_CACHE = { revalidate: PUBLIC_PAGE_REVALIDATE_SECONDS, tags: [ARTICLES_CACHE_TAG] }

const getHomeCarouselSetting = unstable_cache(async () => {
  return prisma.siteSetting.findUnique({
    where: { key: HOME_CAROUSEL_SETTING_KEY },
    select: { value: true },
  })
}, ['home-carousel-settings'], PUBLIC_LIST_CACHE)

const getMostReadArticles = unstable_cache(async () => {
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
  const topIds = await prisma.articleView.groupBy({
    by: ['articleId'],
    where: { viewedAt: { gte: weekAgo } },
    _count: { articleId: true },
    orderBy: { _count: { articleId: 'desc' } },
    take: 5,
  })
  if (topIds.length === 0) {
    return prisma.article.findMany({
      where: publishedArticleWhere(),
      orderBy: { viewCount: 'desc' },
      take: 5,
      select: { id: true, title: true, slug: true, viewCount: true, author: { select: { name: true } }, category: { select: { name: true } } },
    })
  }
  const ids = topIds.map((r) => r.articleId)
  const articles = await prisma.article.findMany({
    where: publishedArticleWhere({ id: { in: ids } }),
    select: { id: true, title: true, slug: true, viewCount: true, author: { select: { name: true } }, category: { select: { name: true } } },
  })
  // Sort by weekly views order
  return ids.map((id) => articles.find((a) => a.id === id)).filter(Boolean)
}, ['home-most-read'], PUBLIC_LIST_CACHE)

const getArticles = unstable_cache(async (categorySlug?: string) => {
  const rows = await prisma.article.findMany({
    // Homepage hero + grid: published articles EXCLUDING debates.
    // Debate articles are surfaced on the homepage only through the dedicated
    // DebatePanel (and the /opinion-debate experience); listing each side again
    // in the general "all articles" feed was redundant and read as duplicates.
    // They still appear on their category page and in the archive.
    where: publishedArticleWhere(
      categorySlug
        ? { isDebate: false, category: { slug: categorySlug } }
        : { isDebate: false },
    ),
    orderBy: { publishedAt: { sort: 'desc', nulls: 'last' } },
    take: 16,
    // Card columns only: this list lives in the shared data cache (see publicArticleCards.ts).
    select: ARTICLE_CARD_SELECT,
  })
  return rows.map(toArticleCard)
}, ['home-grid'], PUBLIC_LIST_CACHE)

const getCategories = unstable_cache(async () => {
  return await prisma.category.findMany({ orderBy: { name: 'asc' } })
}, ['home-categories'], PUBLIC_LIST_CACHE)


// The anonymous view of the live debate: vote counts only once the debate has closed (the results
// are hidden until a reader votes). DebatePanel then fetches this viewer's vote from
// /api/debates/active. Read directly (not data-cached) so the page's own cache bounds its age.
async function getActiveDebate(): Promise<DebateData | null> {
  const debate = await prisma.debate.findFirst({
    where: publicDebateWhere({ isActive: true }),
    include: {
      forArticle: { select: { id: true, title: true, slug: true, excerpt: true, content: true, author: { select: { name: true } } } },
      againstArticle: { select: { id: true, title: true, slug: true, excerpt: true, content: true, author: { select: { name: true } } } },
      _count: { select: { votes: true } },
    },
  })
  if (!debate) return null

  const isClosed = debate.closesAt ? new Date() > debate.closesAt : false

  const hasVoted = isClosed
  let forPct = 0, againstPct = 0, forCount = 0, againstCount = 0

  if (hasVoted) {
    const counts = await prisma.debateVote.groupBy({
      by: ['side'], where: { debateId: debate.id }, _count: { side: true },
    })
    forCount = counts.find((c) => c.side === 'FOR')?._count.side ?? 0
    againstCount = counts.find((c) => c.side === 'AGAINST')?._count.side ?? 0
    const total = forCount + againstCount
    forPct = total > 0 ? Math.round((forCount / total) * 100) : 0
    againstPct = total > 0 ? 100 - forPct : 0
  }

  return {
    id: debate.id,
    title: debate.title,
    description: debate.description,
    isClosed,
    closesAt: debate.closesAt?.toISOString() ?? null,
    forArticle: {
      id: debate.forArticle.id,
      title: debate.forArticle.title,
      slug: debate.forArticle.slug,
      excerpt: debate.forArticle.excerpt,
      author: debate.forArticle.author.name,
      readTime: estimateReadTime(debate.forArticle.content),
    },
    againstArticle: {
      id: debate.againstArticle.id,
      title: debate.againstArticle.title,
      slug: debate.againstArticle.slug,
      excerpt: debate.againstArticle.excerpt,
      author: debate.againstArticle.author.name,
      readTime: estimateReadTime(debate.againstArticle.content),
    },
    hasVoted,
    userSide: null,
    totalVotes: debate._count.votes,
    ...(hasVoted && { forCount, againstCount, forPct, againstPct }),
  }
}

const getTrendingTags = unstable_cache(async () => {
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
  // Get tags on articles published in the last 30 days, ordered by view count
  // Same visibility rule as every public list, so a hidden debate's tags never trend.
  const rows = await findTrendingTagRows(prisma, thirtyDaysAgo)
  // Aggregate view counts per tag
  const tally = new Map<string, { tag: { id: string; name: string; slug: string }; views: number; count: number }>()
  for (const row of rows) {
    const key = row.tagId
    const existing = tally.get(key)
    if (existing) {
      existing.views += row.article.viewCount
      existing.count += 1
    } else {
      tally.set(key, { tag: row.tag, views: row.article.viewCount, count: 1 })
    }
  }
  return Array.from(tally.values())
    .sort((a, b) => b.views + b.count * 2 - (a.views + a.count * 2))
    .slice(0, 8)
}, ['home-trending-tags'], PUBLIC_LIST_CACHE)

// Shared by both homepage routes. Title is inherited from layout's default value.
// Do not set a title here so the template does not double-wrap it. Every ?category= view
// declares / as its canonical, as before.
export const homeMetadata: Metadata = {
  description: 'Economics analysis, opinion, and research from the University of Edinburgh.',
  alternates: canonicalAlternates('/'),
  // Built rather than written out: the previous partial object replaced the
  // root layout's openGraph wholesale, so the homepage was shipping no
  // og:image, siteName or locale at all.
  openGraph: pageOpenGraph('/', { title: 'The Consilium', description: 'Ratione et Consilio' }),
  twitter: pageTwitter({ title: 'The Consilium', description: 'Ratione et Consilio' }),
}

export async function HomeView({ categorySlug }: { categorySlug?: string }) {
  const [articles, categories, mostRead, trendingTags, activeDebate, carouselSetting] = await Promise.all([
    getArticles(categorySlug),
    getCategories(),
    getMostReadArticles(),
    getTrendingTags(),
    getActiveDebate(),
    getHomeCarouselSetting(),
  ])

  // The featured hero is only shown on the unfiltered "All" view. On a
  // category-filtered view it must NOT be rendered, otherwise it would show the
  // global featured article that may not belong to the category.
  const showHero = !categorySlug && articles.length > 0
  // Newest-first is the default. Editors can temporarily reorder/replace the
  // three visible stories. As soon as a newer story is published, the stored
  // order expires and the newest three become the carousel automatically.
  // Reuse these same articles for the grid exclusion, preventing duplicates.
  const heroArticles = showHero
    ? orderHomeCarousel(articles, parseHomeCarouselSetting(carouselSetting?.value))
    : []
  const heroIds = new Set(heroArticles.map((a) => a.id))
  const articleGrid = showHero ? articles.filter((a) => !heroIds.has(a.id)) : articles
  // Empty-state copy for the grid. On a category tab it names the section ("News
  // Coming Soon"); on the unfiltered view it speaks for the whole publication. A
  // slug with no matching category (a hand-edited URL) still gets section-shaped
  // copy rather than claiming the site has published nothing.
  const activeCategory = categorySlug
    ? categories.find((c) => c.slug === categorySlug)
    : undefined
  const gridEmptyState = categorySlug
    ? getSectionEmptyState(categorySlug, activeCategory?.name ?? 'This Section')
    : siteEmptyState
  // The site-level "nothing published yet" block, shown where the hero would be.
  // It requires a genuinely empty page, not merely a missing hero: `featured` is
  // also null when every published article is a debate, or when that query failed
  // and was swallowed — and announcing "our first articles are on the way" above a
  // full grid of articles would be plainly wrong. When it renders, the grid's own
  // empty state is suppressed so the same block does not appear twice.
  const showSiteEmptyState = !categorySlug && !showHero && articles.length === 0
  const websiteStructuredData = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: SITE_NAME,
    url: SITE_URL,
    description: 'Economics analysis, opinion, and research from the University of Edinburgh',
  }
  const organizationStructuredData = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: SITE_NAME,
    url: SITE_URL,
    logo: `${SITE_URL}${BRAND_MARK.url}`,
    description: 'The official publication of the University of Edinburgh Economics Society',
  }

  type MostReadRow = { id: string; title: string; slug: string; viewCount: number; author: { name: string | null }; category: { name: string } | null }
  const mostReadRows = mostRead.filter(Boolean) as MostReadRow[]
  const listHeading = categorySlug ? (activeCategory?.name ?? 'Latest') : 'Latest'

  return (
    <div className="bg-[var(--bg)]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(websiteStructuredData) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(organizationStructuredData) }}
      />
      {/* ── Folio line ───────────────────────────────────────────────────────
          The header already carries the name, so the front page opens the way a
          paper's does: the date, the publisher and the motto, then the news. */}
      <div className="page-wrap">
        <h1 className="sr-only">The Consilium</h1>
        <div className="folio">
          <p><ClientDate /></p>
          <p className="hidden sm:block">University of Edinburgh Economics Society</p>
          <p className="folio-motto">Ratione et Consilio</p>
        </div>
      </div>

      {/* ── Economic data ──────────────────────────────────────────────────── */}
      <EconomicTicker />

      <div className="page-wrap pt-8 pb-16 sm:pt-10">

        {/* ── Lead stories ─────────────────────────────────────────────────── */}
        {/* Only on the unfiltered "All" view; category views list their own stories below. */}
        {showHero ? (
          <HeroSection articles={heroArticles} />
        ) : showSiteEmptyState ? (
          <ArticleEmptyState state={siteEmptyState} className="mb-12" />
        ) : null}

        {/* ── Sections ─────────────────────────────────────────────────────── */}
        <div className={showHero ? 'mt-12' : ''}>
          <CategoryTabs categories={categories} currentSlug={categorySlug} />
        </div>

        {/* ── Latest ───────────────────────────────────────────────────────── */}
        {articleGrid.length > 0 ? (
          <section aria-labelledby="latest-heading" className="mt-8">
            <h2 id="latest-heading" className="sr-only">{listHeading}</h2>
            <ol className="story-list story-list--columns">
              {articleGrid.map((article) => (
                <li key={article.id}>
                  <ArticleCard article={article} />
                </li>
              ))}
            </ol>
          </section>
        ) : !showHero && !showSiteEmptyState ? (
          // Only an empty-state message when nothing is actually on screen. On the
          // "All" view the hero may already be showing the sole published article —
          // don't claim there are none. `showSiteEmptyState` means the block above
          // already said it once.
          <ArticleEmptyState
            state={gridEmptyState}
            action={categorySlug ? { href: '/', label: 'All sections' } : undefined}
          />
        ) : null}

        {articles.length >= 16 && (
          <p className="mt-8">
            <Link href="/archive" className="text-link">Every article, in the archive</Link>
          </p>
        )}

        {/* ── Debate ───────────────────────────────────────────────────────── */}
        {activeDebate && !categorySlug && (
          <DebatePanel initialData={activeDebate} personalise />
        )}

        {/* ── Most read and topics ─────────────────────────────────────────── */}
        {!categorySlug && (mostReadRows.length > 1 || trendingTags.length > 0) && (
          <div className="mt-16 grid gap-12 lg:grid-cols-12">
            {mostReadRows.length > 1 && (
              <section aria-labelledby="most-read-heading" className="section-open lg:col-span-7">
                <h2 id="most-read-heading" className="section-heading">Most read this week</h2>
                <ol className="most-read">
                  {mostReadRows.map((article, i) => (
                    <li key={article.id}>
                      <span className="most-read-number" aria-hidden>{i + 1}</span>
                      <div className="min-w-0">
                        <h3 className="story-headline">
                          <Link href={`/articles/${article.slug}`}>{article.title}</Link>
                        </h3>
                        <p className="meta mt-1">
                          {displayAuthorName(article.author.name)}
                          {article.category && ` · ${article.category.name}`}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              </section>
            )}

            {trendingTags.length > 0 && (
              <section aria-labelledby="topics-heading" className="section-open lg:col-span-5">
                <h2 id="topics-heading" className="section-heading">Topics this month</h2>
                <ul className="topic-list">
                  {trendingTags.map(({ tag }) => (
                    <li key={tag.id}>
                      <Link href={`/tag/${tag.slug}`}>{tag.name}</Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}

        {/* ── Continue Reading ──────────────────────────────────────────────── */}
        {!categorySlug && (
          <ContinueReading />
        )}
      </div>

      {/* ── Newsletter ───────────────────────────────────────────────────────── */}
      <NewsletterSignup />
    </div>
  )
}
