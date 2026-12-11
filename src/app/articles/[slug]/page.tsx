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
import { Clock } from 'lucide-react'
import { ShareButtons } from '@/components/ui/ShareButtons'
import { BookmarkButton } from '@/components/ui/BookmarkButton'
import { ReadingTracker } from '@/components/ui/ReadingTracker'
import { ReadingProgress } from '@/components/ui/ReadingProgress'
import { ArticleAnchorLinks } from '@/components/ui/ArticleAnchorLinks'
import { GlossaryTooltips } from '@/components/ui/GlossaryTooltips'
import { FootnotePopovers } from '@/components/ui/FootnotePopovers'
import { applyGlossaryLinks } from '@/lib/glossary/data'
import { AnimateIn, StaggerContainer, StaggerItem } from '@/components/ui/AnimateIn'
import { ViewCounter } from '@/components/ui/ViewCounter'
import { PrintButton } from '@/components/ui/PrintButton'
import { SaveAsPdfButton } from '@/components/ui/SaveAsPdfButton'
import { BlurImage } from '@/components/ui/BlurImage'
import { CommentSection } from '@/components/ui/CommentSection'
import { readTimeLabel } from '@/lib/readTime'
import { getInitials, displayAuthorName } from '@/lib/authorUtils'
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
export const revalidate = 86400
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
    <div className="min-h-screen bg-[var(--bg)]">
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
            <figcaption className="mx-auto max-w-[1100px] px-6 sm:px-8 py-2.5 flex flex-col sm:flex-row gap-1 sm:gap-4 justify-between text-[11px] leading-relaxed text-[var(--fg-muted)] border-b border-[var(--border)]">
              <span>{coverMetadata.caption}</span>
              <span className="shrink-0">
                Source:{' '}
                {coverMetadata.sourceUrl ? (
                  <a href={coverMetadata.sourceUrl} target="_blank" rel="noopener noreferrer"
                     className="underline underline-offset-2 hover:text-gold">
                    {coverMetadata.source}
                  </a>
                ) : coverMetadata.source}
              </span>
            </figcaption>
          )}
          <div className="mx-auto max-w-[1100px] px-6 sm:px-8 pb-2 pt-1 flex items-center justify-end gap-1.5 text-[10px] text-[var(--fg-faint)]" aria-label="Estimated reading time">
            <Clock size={11} className="shrink-0" />
            {readTimeLabel(article.content)}
          </div>
        </figure>
      )}

      <div className="max-w-[680px] mx-auto px-6 sm:px-8 lg:px-12 py-12 print-article-wrapper">

        {/* One restrained notice above everything; the detail is in the Corrections section below. */}
        <CorrectionNotice corrections={corrections} />

        {/* Category */}
        {article.category && (
          <AnimateIn variant="fade-in" duration={0.4}>
            <Link
              href={`/category/${article.category.slug}`}
              className="inline-block category-badge mb-7 hover:opacity-80 transition-opacity no-print"
            >
              {article.category.name}
            </Link>
          </AnimateIn>
        )}

        {/* Series badge */}
        {article.series && (
          <AnimateIn variant="fade-in" duration={0.4}>
            <div className="series-nav mb-6 no-print">
              <p className="text-xs font-bold text-gold uppercase tracking-widest mb-1">
                Series: {article.series.title}
              </p>
              <p className="text-[var(--fg-faint)] text-xs">
                Part {seriesPosition + 1} of {seriesArticles.length}
              </p>
            </div>
          </AnimateIn>
        )}

        {/* Title */}
        <AnimateIn variant="fade-up" delay={0.05} duration={0.6}>
          <h1
            data-article-opening-headline
            className="font-bold text-[var(--fg)] leading-tight mb-6 tracking-tight"
            style={{
              fontFamily: 'var(--font-serif)',
              fontSize: 'clamp(2rem, 4vw, 3.25rem)',
              fontWeight: 800,
            }}
          >
            {article.title}
          </h1>
        </AnimateIn>

        {/* Excerpt */}
        {article.excerpt && (
          <AnimateIn variant="fade-up" delay={0.1} duration={0.55}>
            <p className="text-[var(--fg-muted)] text-lg sm:text-xl leading-relaxed mb-8 border-l-[3px] border-gold pl-5 italic">
              {article.excerpt}
            </p>
          </AnimateIn>
        )}

        {/* Author + Date + Share + Print */}
        <AnimateIn variant="fade-up" delay={0.15} duration={0.5}>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-7 border-b border-[var(--border)] mb-12">
            <div className="flex items-center gap-4">
              <Link href={authorHref} className="shrink-0">
                {article.author.image ? (
                  <Image
                    src={article.author.image}
                    alt={article.author.name ?? ''}
                    width={44}
                    height={44}
                    className="rounded-full object-cover ring-2 ring-gold/20 hover:ring-gold/50 transition-all"
                  />
                ) : (
                  <div className="w-11 h-11 rounded-full bg-navy flex items-center justify-center text-gold font-bold text-base ring-2 ring-gold/20 hover:ring-gold/50 transition-all">
                    {getInitials(article.author.name)}
                  </div>
                )}
              </Link>
              <div>
                <Link
                  href={authorHref}
                  className="text-[var(--fg)] font-semibold text-sm hover:text-gold transition-colors"
                >
                  {displayAuthorName(article.author.name)}
                </Link>
                <p className="text-[var(--fg-faint)] text-xs mt-0.5">
                  {article.publishedAt ? format(new Date(article.publishedAt), 'd MMMM yyyy') : ''}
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
        </AnimateIn>

        {/* Article content */}
        <AnimateIn variant="fade-up" delay={0.2} duration={0.6}>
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
        </AnimateIn>

        {/* Tags */}
        {article.tags.length > 0 && (
          <div className="mt-8 pt-6 border-t border-[var(--border)] flex flex-wrap gap-2 items-center">
            <span className="text-[var(--fg-faint)] text-xs uppercase tracking-widest mr-1">Topics</span>
            {article.tags.map(({ tag }) => (
              <Link
                key={tag.id}
                href={`/tag/${tag.slug}`}
                className="text-xs font-semibold px-3 py-1 border border-[var(--border)] text-[var(--fg-muted)] hover:border-gold hover:text-gold transition-colors duration-200"
              >
                {tag.name}
              </Link>
            ))}
          </div>
        )}

        {/* Footnotes */}
        {footnotes.length > 0 && (
          <AnimateIn variant="fade-up" delay={0.05} className="mt-4">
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
          </AnimateIn>
        )}

        {/* Permanent public record of corrections, clarifications and updates */}
        <CorrectionsSection corrections={corrections} />

        {/* Series navigation */}
        {article.series && (prevInSeries || nextInSeries) && (
          <AnimateIn variant="fade-up" delay={0.05} className="mt-10 no-print">
            <div className="flex items-center justify-between gap-4 pt-7 border-t border-[var(--border)]">
              {prevInSeries ? (
                <Link href={`/articles/${prevInSeries.slug}`} className="flex flex-col group max-w-[48%]">
                  <span className="text-[var(--fg-faint)] text-xs uppercase tracking-widest mb-1">← Previous</span>
                  <span className="text-[var(--fg)] text-sm font-semibold group-hover:text-gold transition-colors line-clamp-2" style={{ fontFamily: 'var(--font-serif)' }}>
                    {prevInSeries.title}
                  </span>
                </Link>
              ) : <div />}
              {nextInSeries && (
                <Link href={`/articles/${nextInSeries.slug}`} className="flex flex-col items-end group max-w-[48%]">
                  <span className="text-[var(--fg-faint)] text-xs uppercase tracking-widest mb-1">Next →</span>
                  <span className="text-[var(--fg)] text-sm font-semibold group-hover:text-gold transition-colors line-clamp-2 text-right" style={{ fontFamily: 'var(--font-serif)' }}>
                    {nextInSeries.title}
                  </span>
                </Link>
              )}
            </div>
          </AnimateIn>
        )}

        {/* Author bio */}
        {article.author.bio && (
          <AnimateIn variant="fade-up" delay={0.05} className="mt-14">
            <div className="p-6 bg-[var(--bg-subtle)] border-l-[3px] border-gold rounded-r-sm">
              <p className="text-[0.65rem] text-gold font-bold uppercase tracking-widest mb-2">
                About the Author
              </p>
              <Link href={authorHref} className="font-semibold text-[var(--fg)] text-sm mb-1.5 hover:text-gold transition-colors block">
                {displayAuthorName(article.author.name)}
              </Link>
              <p className="text-[var(--fg-muted)] text-sm leading-relaxed">{article.author.bio}</p>
            </div>
          </AnimateIn>
        )}

        {/* ── Comment Section ─────────────────────────────────────────────── */}
        <div className="no-print">
          <CommentSection articleId={article.id} />
        </div>

        {/* Back link */}
        <div className="mt-12 pt-7 border-t border-[var(--border)] no-print">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-gold text-xs font-bold uppercase tracking-widest hover:gap-3 transition-all duration-200 group"
          >
            <span className="transition-transform duration-200 group-hover:-translate-x-1">←</span>
            Back to Homepage
          </Link>
        </div>
      </div>

      {/* ── Related Articles ── */}
      {related.length > 0 && (
        <div className="bg-[var(--bg-subtle)] border-t border-[var(--border)] py-16 px-4 no-print">
          <div className="max-w-7xl mx-auto">
            <AnimateIn variant="fade-up">
              <div className="flex items-center gap-4 mb-10 max-w-5xl mx-auto">
                <h2
                  className="text-2xl font-bold text-[var(--fg)]"
                  style={{ fontFamily: 'var(--font-serif)' }}
                >
                  Continue Reading
                </h2>
                <div className="flex-1 h-px bg-[var(--border)]" />
              </div>
            </AnimateIn>
            <StaggerContainer className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {related.map((rel) => (
                <StaggerItem key={rel.id}>
                  <article className="relative bg-[var(--bg-elevated)] border border-[var(--border)] overflow-hidden group card-hover shadow-[var(--shadow-card)] h-full flex flex-col">
                    <Link href={`/articles/${rel.slug}`} className="absolute inset-0 z-0" aria-label={rel.title} />
                    <div className="pointer-events-none relative h-44 bg-navy/10 overflow-hidden img-zoom flex-shrink-0">
                      {rel.coverImage ? (
                        <Image src={rel.coverImage} alt={rel.title} fill className="object-cover" sizes="(min-width: 1312px) 411px, (min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" />
                      ) : (
                        <div className="absolute inset-0 bg-gradient-to-br from-navy to-navy-light flex items-center justify-center">
                          <span className="text-gold/15 text-3xl font-bold select-none" style={{ fontFamily: 'var(--font-serif)' }}>TC</span>
                        </div>
                      )}
                      {rel.category && (
                        <div className="absolute top-3 left-3 z-10">
                          <span className="category-badge">{rel.category.name}</span>
                        </div>
                      )}
                    </div>
                    <div className="pointer-events-none relative z-10 p-5 flex flex-col flex-1">
                      <h3
                        className="font-bold text-[var(--fg)] text-base leading-snug group-hover:text-gold transition-colors duration-200 line-clamp-2 mb-2 flex-1"
                        style={{ fontFamily: 'var(--font-serif)' }}
                      >
                        {rel.title}
                      </h3>
                      {rel.excerpt && (
                        <p className="text-[var(--fg-muted)] text-sm leading-relaxed line-clamp-2 mb-3">
                          {rel.excerpt}
                        </p>
                      )}
                      <div className="flex items-center justify-between text-xs text-[var(--fg-faint)] mt-auto pt-3 border-t border-[var(--border)]">
                        <Link
                          href={`/author/${rel.author.slug ?? rel.author.id}`}
                          className="pointer-events-auto relative z-10 font-semibold text-[var(--fg-muted)] hover:text-gold transition-colors"
                        >
                          {displayAuthorName(rel.author.name)}
                        </Link>
                        {rel.publishedAt && (
                          <span>{format(new Date(rel.publishedAt), 'd MMM yyyy')}</span>
                        )}
                      </div>
                    </div>
                  </article>
                </StaggerItem>
              ))}
            </StaggerContainer>
          </div>
        </div>
      )}
    </div>
  )
}
