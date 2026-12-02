import { articleShareUrl } from '@/lib/shareUrl'
import { publishedArticleWhere } from '@/lib/articleQueries'
import { findArticleRedirect } from '@/lib/articleRedirects'
import { getPublicArticle as getArticle } from '@/lib/publicPageData'
import { notFound, permanentRedirect } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'
import { prisma } from '@/lib/prisma'
import { renderContent } from '@/lib/articleRender'
import { safeJsonLd } from '@/lib/jsonLd'
import { format } from 'date-fns'
import { ShareButtons } from '@/components/ui/ShareButtons'
import { BookmarkButton } from '@/components/ui/BookmarkButton'
import { ReadingTracker } from '@/components/ui/ReadingTracker'
import { ReadingProgress } from '@/components/ui/ReadingProgress'
import { ArticleAnchorLinks } from '@/components/ui/ArticleAnchorLinks'
import { GlossaryTooltips } from '@/components/ui/GlossaryTooltips'
import { FootnotePopovers } from '@/components/ui/FootnotePopovers'
import { applyGlossaryLinks } from '@/lib/glossary/data'
import { ViewCounter } from '@/components/ui/ViewCounter'
import { PrintButton } from '@/components/ui/PrintButton'
import { SaveAsPdfButton } from '@/components/ui/SaveAsPdfButton'
import { BlurImage } from '@/components/ui/BlurImage'
import { CommentSection } from '@/components/ui/CommentSection'
import { readTimeLabel } from '@/lib/readTime'
import { getInitials, displayAuthorName } from '@/lib/authorUtils'
import { ArticleCard } from '@/components/ui/ArticleCard'
import type { Metadata } from 'next'
import { articleDescription, articleShareImages, canonicalAlternates, pageTwitter } from '@/lib/seo'
import { BRAND_MARK } from '@/lib/brand'
import { SITE_NAME, SITE_URL } from '@/lib/constants'
import { loadPublicCorrections, correctionsStructuredData } from '@/lib/corrections/public'
import { CorrectionNotice, CorrectionsSection } from '@/components/article/ArticleCorrections'
import { ArticleOpeningPosition } from '@/components/article/ArticleOpeningPosition'
import { coverMetadataKey, parseCoverMetadata } from '@/lib/coverImageMetadata'
// Stylesheet and fonts for server-typeset equations. CSS only: no KaTeX JavaScript
// reaches the browser, and the fonts download only when a page uses them.
import 'katex/dist/katex.min.css'
import { bannerHeightClass, coverFramingImageStyle, coverFramingKey, parseCoverFraming } from '@/lib/coverFraming'

interface Props {
  params: Promise<{ slug: string }>
}

// Served from the CDN (ISR): rendered on the first request for a slug, then cached for
// PUBLIC_PAGE_REVALIDATE_SECONDS (literal below) and expired at once by revalidateArticleLists()
// on every publish, withdrawal, trash, restore, correction or byline change (and per article by the
// cover-framing route). The page is identical for every visitor: the signed-in reader's controls
// (comments, bookmark, reading progress) read the client session and their own API routes. Nothing
// here may read the session, cookies, headers or searchParams. A failed article read throws, so it
// is never cached (retryable error page; a failed background refresh keeps the last good copy).
// A slug's 404 (unpublished, trashed, unknown) is cached and expired the same way, and a retired
// address's redirect is cached like a page. Pinned by tests/unit/public-page-caching.test.ts.
export const revalidate = 3600
export function generateStaticParams() {
  return []
}

function getArticleUrl(slug: string): string {
  return `${SITE_URL.replace(/\/$/, '')}/articles/${slug}`
}

/**
 * Slugs that 404 today can be legacy URLs for a duplicate article that
 * prisma/dedupe-articles.ts soft-deleted (see PR #85) — Search Console kept
 * indexed links to the removed copy, which now 404 instead of reaching the
 * surviving canonical article. Only soft-deleted rows are eligible (a slug
 * that never existed still 404s), and the match is by exact title against
 * dedupe-articles.ts's own normalisation, so this can only ever point at the
 * live replacement of a real former duplicate, never an unrelated article.
 */
async function findDuplicateRedirectTarget(slug: string): Promise<string | null> {
  const removed = await prisma.article.findUnique({
    where: { slug },
    select: { title: true, deletedAt: true },
  })
  if (!removed?.deletedAt) return null

  const canonical = await prisma.article.findFirst({
    where: publishedArticleWhere({ title: { equals: removed.title, mode: 'insensitive' } }),
    select: { slug: true },
    orderBy: { publishedAt: 'desc' },
  })
  return canonical?.slug ?? null
}

// ── Relevance-scored related articles ────────────────────────────────────────
const STOP_WORDS = new Set([
  'the','a','an','and','or','but','in','on','at','to','for','of','with','by',
  'from','as','is','was','are','were','be','been','have','has','had','do','does',
  'did','will','would','could','should','that','this','these','those','it','its',
  'not','more','also','than','into','their','there','which','when','how','why',
])

function extractKeywords(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, '')
      .split(/\s+/)
      .filter((w) => w.length > 3 && !STOP_WORDS.has(w))
  )
}

async function getRelatedArticles(
  currentId: string,
  categoryId: string | null | undefined,
  title: string,
  excerpt: string | null
) {
  try {
    const candidates = await prisma.article.findMany({
      where: publishedArticleWhere({ id: { not: currentId } }),
      take: 40,
      orderBy: { publishedAt: { sort: 'desc', nulls: 'last' } },
      include: { author: true, category: true },
    })

    const sourceWords = extractKeywords(`${title} ${excerpt ?? ''}`)
    const now = Date.now()

    const scored = candidates.map((c) => {
      let score = 0

      // Category match - highest weight
      if (categoryId && c.categoryId === categoryId) score += 10

      // Keyword overlap between titles and excerpts
      const candidateWords = extractKeywords(`${c.title} ${c.excerpt ?? ''}`)
      for (const word of candidateWords) {
        if (sourceWords.has(word)) score += 1.5
      }

      // Recency bonus
      if (c.publishedAt) {
        const daysSince = (now - c.publishedAt.getTime()) / 86_400_000
        if (daysSince < 14) score += 3
        else if (daysSince < 60) score += 1.5
        else if (daysSince < 180) score += 0.5
      }

      return { article: c, score }
    })

    // Rank by score, then top up with the most recent remaining candidates so the
    // row always shows up to 3 articles even when few share keywords/category.
    const ranked = scored.sort((a, b) => b.score - a.score).map((s) => s.article)

    // De-duplicate by id and defensively exclude the current article. A single
    // findMany cannot return duplicates, but this guards against any future change
    // (e.g. a join-based query) re-introducing them.
    const seen = new Set<string>([currentId])
    const unique: typeof candidates = []
    for (const article of ranked) {
      if (seen.has(article.id)) continue
      seen.add(article.id)
      unique.push(article)
      if (unique.length === 3) break
    }
    return unique
  } catch { return [] }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const article = await getArticle(slug)
  if (!article) return {}
  const articleUrl = getArticleUrl(article.slug)
  const shareImages = articleShareImages(article.coverImage, article.title)
  const description = articleDescription(article.excerpt)

  return {
    title: {
      absolute: `${article.title} | ${SITE_NAME}`,
    },
    description,
    authors: article.author.name ? [{ name: article.author.name }] : undefined,
    alternates: canonicalAlternates(`/articles/${article.slug}`),
    openGraph: {
      title: article.title,
      description,
      type: 'article',
      url: articleUrl,
      // siteName/locale are spelled out because this object replaces the root
      // layout's openGraph rather than merging into it, and an article without
      // a cover image would otherwise ship no share image at all.
      siteName: SITE_NAME,
      locale: 'en_GB',
      publishedTime: article.publishedAt?.toISOString(),
      modifiedTime: article.updatedAt.toISOString(),
      authors: article.author.name ? [article.author.name] : undefined,
      images: shareImages,
    },
    twitter: pageTwitter({
      title: article.title,
      description,
      images: shareImages,
    }),
  }
}

// Content rendering lives in src/lib/articleRender.ts (shared with unit tests).

export default async function ArticlePage({ params }: Props) {
  const { slug } = await params
  const article = await getArticle(slug)

  if (!article) {
    // A retired address (approved slug migration). The proxy normally answers it with a 301 first;
    // this covers its short per-instance cache window.
    const current = await findArticleRedirect(slug)
    if (current) permanentRedirect(`/articles/${encodeURIComponent(current)}`)
    const target = await findDuplicateRedirectTarget(slug)
    if (target) permanentRedirect(`/articles/${target}`)
    notFound()
  }

  // Read separately from the article so a corrections-table problem can never 404 the article.
  // One optional settings lookup serves both photo credit and framing.
  // If settings storage is unavailable, the article still renders safely.
  const [related, corrections, coverSettings] = await Promise.all([
    getRelatedArticles(article.id, article.categoryId, article.title, article.excerpt),
    loadPublicCorrections(prisma, article),
    article.coverImage
      ? prisma.siteSetting.findMany({
          where: { key: { in: [coverMetadataKey(article.id), coverFramingKey(article.id)] } },
          select: { key: true, value: true },
        }).catch(() => [])
      : Promise.resolve([]),
  ])
  const getSetting = (key: string) => coverSettings.find((setting) => setting.key === key)?.value
  const coverMetadata = parseCoverMetadata(getSetting(coverMetadataKey(article.id)), article.coverImage)
  const coverFraming = parseCoverFraming(getSetting(coverFramingKey(article.id)), article.coverImage ?? '')
  const correctionComments = correctionsStructuredData(corrections)
  const { html: htmlContent, footnotes } = renderContent(article.content)
  // Glossary term linking runs on the sanitized HTML and returns it untouched
  // when the site-wide switch is off, so the page renders exactly as before.
  const glossary = await applyGlossaryLinks(article.id, article.updatedAt, htmlContent)

  // Series info
  const seriesArticles = article.series?.articles ?? []
  const seriesPosition = seriesArticles.findIndex((a) => a.id === article.id)
  const prevInSeries = seriesPosition > 0 ? seriesArticles[seriesPosition - 1] : null
  const nextInSeries = seriesPosition < seriesArticles.length - 1 ? seriesArticles[seriesPosition + 1] : null

  const authorHref = `/author/${article.author.slug ?? article.author.id}`
  const articleUrl = getArticleUrl(article.slug)
  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: article.title,
    description: articleDescription(article.excerpt),
    image: article.coverImage ?? undefined,
    author: {
      '@type': 'Person',
      name: article.author.name ?? SITE_NAME,
    },
    publisher: {
      '@type': 'Organization',
      name: SITE_NAME,
      url: SITE_URL,
      logo: { '@type': 'ImageObject', url: `${SITE_URL}${BRAND_MARK.url}`, width: BRAND_MARK.width, height: BRAND_MARK.height },
    },
    datePublished: article.publishedAt?.toISOString() ?? '',
    dateModified: article.updatedAt.toISOString(),
    url: articleUrl,
    mainEntityOfPage: articleUrl,
    ...(correctionComments.length > 0 ? { correction: correctionComments } : {}),
  }

  return (
    <div className="bg-[var(--bg)]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(structuredData) }}
      />
      <ReadingProgress />
      <ReadingTracker articleId={article.id} />
      {article.coverImage && <ArticleOpeningPosition articleId={article.id} />}
      <ViewCounter articleId={article.id} />

      {/* Print masthead - hidden on screen, shown when printing */}
      <div className="print-masthead hidden">
        <div className="print-masthead-title">The Consilium</div>
        <div className="print-masthead-sub">University of Edinburgh Economics Society</div>
      </div>

      {/* The cover and its attribution are a single semantic figure. */}
      {article.coverImage && (
        <figure className="m-0 no-print">
          <div className={`relative w-full overflow-hidden bg-navy/10 dark:bg-navy/20 ${bannerHeightClass[coverFraming.height]}`}>
            {/* Fit remains the safe legacy default; authorised editors and writers
                may deliberately choose crop, zoom, focal point and banner height. */}
            <BlurImage
              src={article.coverImage}
              alt={article.title}
              fill
              style={coverFramingImageStyle(coverFraming)}
              priority
              sizes="100vw"
            />
          </div>
          {coverMetadata && (
            <figcaption className="page-wrap py-2 flex flex-col sm:flex-row gap-1 sm:gap-4 justify-between meta">
              <span>{coverMetadata.caption}</span>
              <span className="shrink-0">
                Source:{' '}
                {coverMetadata.sourceUrl ? (
                  <a href={coverMetadata.sourceUrl} target="_blank" rel="noopener noreferrer"
                     className="underline underline-offset-2">
                    {coverMetadata.source}
                  </a>
                ) : coverMetadata.source}
              </span>
            </figcaption>
          )}
        </figure>
      )}

      <div className="max-w-[44rem] mx-auto px-5 sm:px-8 pt-8 pb-16 sm:pt-12 print-article-wrapper">

        {/* One restrained notice above everything; the detail is in the Corrections section below. */}
        <CorrectionNotice corrections={corrections} />

        <header className="mb-10">
          {/* Section, then series position: what a reader needs to place the piece. */}
          {article.category && (
            <Link href={`/category/${article.category.slug}`} className="kicker inline-block mb-3 no-print">
              {article.category.name}
            </Link>
          )}
          {article.series && (
            <p className="series-nav meta mb-3 no-print">
              <span>Part {seriesPosition + 1} of {seriesArticles.length}</span> in the series{' '}
              <span className="text-[var(--fg-muted)] font-semibold">{article.series.title}</span>
            </p>
          )}

          <h1 data-article-opening-headline className="article-headline">
            {article.title}
          </h1>

          {article.excerpt && (
            <p className="standfirst mt-4">
              {article.excerpt}
            </p>
          )}

          {/* Byline: author, date and read time, then the reader's tools. */}
          <div className="mt-6 flex flex-col gap-3 border-y border-[var(--rule)] py-4">
            <div className="flex items-center gap-3">
              <Link href={authorHref} className="shrink-0" tabIndex={-1} aria-hidden>
                {article.author.image ? (
                  <Image
                    src={article.author.image}
                    alt=""
                    width={40}
                    height={40}
                    className="rounded-full object-cover"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-[var(--bg-subtle)] flex items-center justify-center font-serif text-[var(--fg-muted)] font-semibold">
                    {getInitials(article.author.name)}
                  </div>
                )}
              </Link>
              <div className="font-sans text-[length:var(--step--1)] leading-snug">
                <p>
                  By{' '}
                  <Link href={authorHref} className="font-semibold text-[var(--fg)] hover:underline underline-offset-2">
                    {displayAuthorName(article.author.name)}
                  </Link>
                </p>
                <p className="text-[var(--fg-faint)]">
                  {article.publishedAt && (
                    <time dateTime={new Date(article.publishedAt).toISOString()}>{format(new Date(article.publishedAt), 'd MMMM yyyy')}</time>
                  )}
                  {/* "6 min read" says what it is; an aria-label on a plain span is not allowed by ARIA. */}
                  <span> · {readTimeLabel(article.content)}</span>
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 no-print">
              <PrintButton />
              <SaveAsPdfButton title={article.title} />
              <ShareButtons title={article.title} url={articleShareUrl(article.slug)} />
              <BookmarkButton articleId={article.id} />
            </div>
          </div>
        </header>

        {/* Article content */}
        <div>
          <div
            id="article-body"
            className="prose-consilium"
            dangerouslySetInnerHTML={{ __html: glossary.html }}
          />
          <ArticleAnchorLinks key={article.id} containerSelector="#article-body" />
          {glossary.hasLinks && <GlossaryTooltips key={article.id} containerSelector="#article-body" />}
          {/* Keyed on the article id so client-side navigation between two
              footnoted articles remounts the effect and rebinds listeners to
              the new #article-body markers (the div's innerHTML is swapped in
              place, which would otherwise leave listeners on detached nodes). */}
          {footnotes.length > 0 && <FootnotePopovers key={article.id} containerSelector="#article-body" />}
        </div>

        {/* Tags */}
        {article.tags.length > 0 && (
          <div className="mt-10 pt-4 border-t border-[var(--rule)] meta">
            <span className="font-semibold text-[var(--fg-muted)]">Topics: </span>
            {article.tags.map(({ tag }, i) => (
              <span key={tag.id}>
                {i > 0 && ', '}
                <Link href={`/tag/${tag.slug}`} className="text-[var(--fg)] underline decoration-[var(--rule-strong)] underline-offset-2 hover:decoration-[var(--accent)]">
                  {tag.name}
                </Link>
              </span>
            ))}
          </div>
        )}

        {/* Footnotes */}
        {footnotes.length > 0 && (
          <div className="mt-4">
            <div className="footnotes-section">
              <h4>References</h4>
              <ol>
                {footnotes.map((fn) => (
                  <li key={fn.index} id={`fn-${fn.index}`} tabIndex={-1}>
                    {fn.content}{' '}
                    <a
                      href={`#fnref-${fn.index}`}
                      className="footnote-backlink"
                      aria-label={`Back to reference ${fn.index} in the text`}
                    >
                      ↩
                    </a>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        )}

        {/* Permanent public record of corrections, clarifications and updates */}
        <CorrectionsSection corrections={corrections} />

        {/* Series navigation */}
        {article.series && (prevInSeries || nextInSeries) && (
          <nav aria-label="Series" className="mt-10 no-print">
            <div className="flex items-start justify-between gap-6 pt-4 border-t border-[var(--rule)]">
              {prevInSeries ? (
                <Link href={`/articles/${prevInSeries.slug}`} className="flex flex-col group max-w-[48%]">
                  <span className="meta mb-1">Previous in this series</span>
                  <span className="font-serif text-[var(--fg)] font-semibold leading-snug group-hover:underline line-clamp-2">
                    {prevInSeries.title}
                  </span>
                </Link>
              ) : <div />}
              {nextInSeries && (
                <Link href={`/articles/${nextInSeries.slug}`} className="flex flex-col items-end group max-w-[48%]">
                  <span className="meta mb-1">Next in this series</span>
                  <span className="font-serif text-[var(--fg)] font-semibold leading-snug group-hover:underline line-clamp-2 text-right">
                    {nextInSeries.title}
                  </span>
                </Link>
              )}
            </div>
          </nav>
        )}

        {/* Author bio */}
        {article.author.bio && (
          <aside aria-label="About the author" className="mt-12 pt-4 border-t-2 border-[var(--rule-strong)]">
            <p className="meta mb-1">About the author</p>
            <Link href={authorHref} className="font-serif text-[length:var(--step-1)] font-semibold text-[var(--fg)] hover:underline underline-offset-2">
              {displayAuthorName(article.author.name)}
            </Link>
            <p className="mt-1 text-[var(--fg-muted)] leading-relaxed">{article.author.bio}</p>
          </aside>
        )}

        {/* ── Comment Section ─────────────────────────────────────────────── */}
        <div className="no-print">
          <CommentSection articleId={article.id} />
        </div>

        {/* Back link */}
        <div className="mt-12 pt-4 border-t border-[var(--rule)] no-print">
          <Link href="/" className="text-link">Back to the front page</Link>
        </div>
      </div>

      {/* ── Related Articles ── */}
      {related.length > 0 && (
        <section aria-labelledby="related-heading" className="page-wrap pb-16 no-print">
          <div className="section-open">
            <h2 id="related-heading" className="section-heading">Continue reading</h2>
            <ol className="story-list mt-4 lg:grid lg:grid-cols-3 lg:gap-x-10">
              {related.map((rel) => (
                <li key={rel.id} className="lg:!border-t-0 lg:!pt-2">
                  <ArticleCard
                    article={{ ...rel, author: { name: rel.author.name, id: rel.author.id, slug: rel.author.slug } }}
                    variant="secondary"
                  />
                </li>
              ))}
            </ol>
          </div>
        </section>
      )}
    </div>
  )
}
