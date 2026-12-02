import { notFound } from 'next/navigation'
import { unstable_cache } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { getPublicCategory } from '@/lib/publicPageData'
import { ARTICLE_CARD_SELECT, toArticleCard } from '@/lib/publicArticleCards'
import { publishedArticleWhere, ARTICLES_CACHE_TAG, PUBLIC_PAGE_REVALIDATE_SECONDS } from '@/lib/articleQueries'
import { ArticleCard } from '@/components/ui/ArticleCard'
import { ArticleEmptyState } from '@/components/ui/ArticleEmptyState'
import { getSectionEmptyState } from '@/lib/sectionEmptyStates'
import type { Metadata } from 'next'
import { canonicalAlternates } from '@/lib/seo'

interface Props {
  params: Promise<{ slug: string }>
}

// Served from the CDN (ISR): rendered on the first request for a slug, then cached for
// PUBLIC_PAGE_REVALIDATE_SECONDS (literal below) and expired at once by revalidateArticleLists()
// whenever anything public changes. Nothing on this page may read the session, cookies, headers or
// searchParams, which would make it per-request again. A failed database read throws, so it is never
// cached: the first render shows the retryable error page, and a failed background refresh keeps
// serving the last good copy. An unknown slug's 404 is cached too, and is expired the same way when
// the slug is published. Pinned by tests/unit/public-page-caching.test.ts.
export const revalidate = 3600
export function generateStaticParams() {
  return []
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const category = await getPublicCategory(slug)
  if (!category) return {}
  return {
    title: category.name,
    description: `Read all ${category.name} articles from The Consilium`,
    alternates: canonicalAlternates(`/category/${category.slug}`),
  }
}

// Cached per category id. A burst of prefetch/navigation requests for the same
// category is served from the Next data cache instead of re-querying Postgres
// on every request (Priority 2). Busted immediately by revalidateTag on publish.
const getCachedCategoryArticles = unstable_cache(
  async (categoryId: string) => {
    const rows = await prisma.article.findMany({
      // Every published article in this category, INCLUDING debate articles.
      // The old `isDebate: false` filter hid 6 of 7 published Opinion pieces.
      where: publishedArticleWhere({ categoryId }),
      orderBy: { publishedAt: { sort: 'desc', nulls: 'last' } },
      // Card columns only, never bodies or author accounts: this list lives in the
      // shared data cache, and every entry has to stay under its 2 MB item limit.
      select: ARTICLE_CARD_SELECT,
    })
    return rows.map(toArticleCard)
  },
  ['category-articles'],
  { revalidate: PUBLIC_PAGE_REVALIDATE_SECONDS, tags: [ARTICLES_CACHE_TAG] },
)

export default async function CategoryPage({ params }: Props) {
  const { slug } = await params

  const category = await getPublicCategory(slug)

  if (!category) notFound()

  const articles = await getCachedCategoryArticles(category.id)

  const emptyState = getSectionEmptyState(slug, category.name)

  return (
    <div className="bg-[var(--bg)]">
      <header className="page-wrap page-head">
        <p className="meta mb-2">Section</p>
        <h1 className="page-title">
          {category.name || slug.charAt(0).toUpperCase() + slug.slice(1)}
        </h1>
        <p className="meta mt-3">
          {articles.length} article{articles.length !== 1 ? 's' : ''}
        </p>
      </header>

      <div className="page-wrap pt-6 pb-16">
        {articles.length > 0 ? (
          <ol className="story-list story-list--columns">
            {articles.map((article) => (
              <li key={article.id}>
                <ArticleCard article={article} badgeLabel={null} />
              </li>
            ))}
          </ol>
        ) : (
          <ArticleEmptyState
            state={emptyState}
            action={{ href: '/', label: 'Back to the front page' }}
          />
        )}
      </div>
    </div>
  )
}
