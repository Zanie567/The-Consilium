import { notFound, permanentRedirect } from 'next/navigation'
import Link from 'next/link'
import { getPublicTag } from '@/lib/publicPageData'
import { ArticleCard } from '@/components/ui/ArticleCard'
import { ArticleEmptyState } from '@/components/ui/ArticleEmptyState'
import { getTagEmptyState } from '@/lib/sectionEmptyStates'
import type { Metadata } from 'next'
import { canonicalAlternates, NOINDEX_ROBOTS } from '@/lib/seo'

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
  const tag = await getPublicTag(slug)
  if (!tag || tag.mergedInto) return {}
  return {
    title: tag.name,
    description: `All articles tagged with "${tag.name}" in The Consilium.`,
    alternates: canonicalAlternates(`/tag/${tag.slug}`),
    // A one-article topic remains browseable and its links followable, but is not
    // advertised as a separate search landing page until it has more coverage.
    robots: tag.articles.length < 2 ? NOINDEX_ROBOTS : undefined,
  }
}

export default async function TagPage({ params }: Props) {
  const { slug } = await params

  // A failed read throws (retryable error page); only a successful null is a 404.
  const tag = await getPublicTag(slug)

  if (!tag) notFound()
  // Merged into another tag: the old address keeps working by sending readers (and search
  // engines, with a permanent redirect) to the tag that now holds its articles.
  if (tag.mergedInto) permanentRedirect(`/tag/${tag.mergedInto.slug}`)

  const articles = tag.articles.map((at) => at.article)

  return (
    <div className="bg-[var(--bg)]">
      <header className="page-wrap page-head">
        <p className="meta mb-2">Topic</p>
        <h1 className="page-title">{tag.name}</h1>
        <p className="meta mt-3">
          {articles.length} article{articles.length !== 1 ? 's' : ''}
          {' · '}
          <Link href={`/archive?tag=${encodeURIComponent(tag.slug)}`} className="underline underline-offset-2">Browse all {tag.name} articles and filter by format</Link>
        </p>
      </header>

      <div className="page-wrap pt-6 pb-16">
        {articles.length === 0 ? (
          <ArticleEmptyState
            state={getTagEmptyState(tag.name)}
            action={{ href: '/archive', label: 'Browse the archive' }}
          />
        ) : (
          <ol className="story-list story-list--columns">
            {articles.map((article) => (
              <li key={article.id}>
                <ArticleCard article={{ ...article, author: { name: article.author.name, id: article.author.id, slug: article.author.slug } }} />
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  )
}
