import { notFound } from 'next/navigation'
import { publishedArticleWhere } from '@/lib/articleQueries'
import Image from 'next/image'
import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { ArticleCard } from '@/components/ui/ArticleCard'
import type { Metadata } from 'next'
import { canonicalAlternates } from '@/lib/seo'
import { normaliseSearchText, type SearchParamValue } from '@/lib/searchText'
import { getInitials } from '@/lib/authorUtils'
import { ArticleEmptyState } from '@/components/ui/ArticleEmptyState'
import { getAuthorEmptyState } from '@/lib/sectionEmptyStates'
import { visibleAuthorProfile, visiblePublicTitleLabel } from '@/lib/teamProfiles'

interface Props {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ category?: SearchParamValue }>
}

const authorSelect = {
  id: true, name: true, email: true, slug: true, bio: true, image: true, isActive: true, isBanned: true, displayTitles: true,
  teamProfile: { select: { name: true, role: true, publicTier: true, bio: true, image: true, isActive: true } },
} as const

async function getAuthor(slug: string) {
  try {
    // Try by stored slug first, then fall back to name-derived lookup
    const bySlug = await prisma.user.findUnique({
      where: { slug },
      select: authorSelect,
    })
    if (bySlug) return bySlug

    // Fallback: match by ID (for authors without slugs set yet)
    return await prisma.user.findUnique({
      where: { id: slug },
      select: authorSelect,
    })
  } catch { return null }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const author = await getAuthor(slug)
  if (!author) return {}
  return {
    title: author.name ?? 'Author',
    description: visibleAuthorProfile(author).bio ?? `Articles by ${author.name ?? 'this author'} in The Consilium.`,
    // Deliberately built from the author record, not the incoming param: the
    // lookup falls back to matching on id, so /author/<id> and /author/<slug>
    // render the same page. Both should point at the slug form.
    alternates: canonicalAlternates(`/author/${author.slug ?? author.id}`),
  }
}

export default async function AuthorPage({ params, searchParams }: Props) {
  const { slug } = await params
  const categoryFilter = normaliseSearchText((await searchParams).category, 200)

  const author = await getAuthor(slug)
  if (!author) notFound()

  const articles = await prisma.article.findMany({
    where: publishedArticleWhere({
      authorId: author.id,
      ...(categoryFilter ? { category: { slug: categoryFilter } } : {}),
    }),
    orderBy: { publishedAt: { sort: 'desc', nulls: 'last' } },
    include: { category: true },
  }).catch(() => [])

  // All categories this author has written in
  const allCategories = await prisma.category.findMany({
    where: {
      articles: { some: publishedArticleWhere({ authorId: author.id }) },
    },
    orderBy: { name: 'asc' },
  }).catch(() => [])

  const authorSlug = author.slug ?? author.id
  // Read on every request (the page is dynamic), so profile edits show without a deploy.
  const profile = visibleAuthorProfile(author)

  return (
    <div className="bg-[var(--bg)]">
      <header className="page-wrap page-head">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
          <div className="shrink-0">
            {profile.image ? (
              <Image
                src={profile.image}
                alt={author.name ?? ''}
                width={96}
                height={96}
                className="h-24 w-24 rounded-full object-cover"
              />
            ) : (
              <div className="w-24 h-24 rounded-full bg-[var(--bg-subtle)] flex items-center justify-center" aria-hidden>
                <span className="font-serif text-3xl font-semibold text-[var(--fg-muted)]">
                  {getInitials(author.name)}
                </span>
              </div>
            )}
          </div>
          <div className="min-w-0">
            <p className="meta mb-2">{visiblePublicTitleLabel(author) ?? 'Contributor'}</p>
            <h1 className="page-title">{author.name}</h1>
            {profile.bio && (
              <p className="standfirst mt-3 max-w-[60ch]">{profile.bio}</p>
            )}
            <p className="meta mt-3">
              {articles.length} published article{articles.length !== 1 ? 's' : ''}
            </p>
          </div>
        </div>
      </header>

      <div className="page-wrap pt-6 pb-16">
        {/* Category filter: plain links; the current one is marked for assistive technology too. */}
        {allCategories.length > 1 && (
          <nav aria-label="Filter by section" className="mb-8 flex flex-wrap gap-x-6 gap-y-2 border-b border-[var(--rule)] font-sans text-[length:var(--step--1)]">
            {[{ slug: null as string | null, name: 'All' }, ...allCategories].map((cat) => {
              const current = cat.slug === null ? !categoryFilter : categoryFilter === cat.slug
              return (
                <Link
                  key={cat.slug ?? 'all'}
                  href={cat.slug ? `/author/${authorSlug}?category=${cat.slug}` : `/author/${authorSlug}`}
                  aria-current={current ? 'page' : undefined}
                  className={`-mb-px border-b-2 py-2 ${current ? 'border-[var(--accent)] text-[var(--fg)] font-semibold' : 'border-transparent text-[var(--fg-muted)] hover:text-[var(--fg)]'}`}
                >
                  {cat.name}
                </Link>
              )
            })}
          </nav>
        )}

        {articles.length === 0 ? (
          <ArticleEmptyState
            state={getAuthorEmptyState(Boolean(categoryFilter))}
            action={
              categoryFilter
                ? { href: `/author/${slug}`, label: 'All their articles' }
                : undefined
            }
          />
        ) : (
          <ol className="story-list story-list--columns">
            {articles.map((article) => (
              <li key={article.id}>
                <ArticleCard article={{ ...article, author: { name: author.name } }} />
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  )
}
