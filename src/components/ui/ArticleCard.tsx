import Link from 'next/link'
import { format } from 'date-fns'
import { BlurImage } from '@/components/ui/BlurImage'
import { BookmarkButton } from '@/components/ui/BookmarkButton'
import { displayAuthorName } from '@/lib/authorUtils'

interface Article {
  id: string
  slug: string
  title: string
  excerpt: string | null
  coverImage: string | null
  /** Precomputed by toArticleCard so the article body never reaches a cached list. */
  readTime?: string
  publishedAt: Date | string | null
  /** With an id (and ideally a slug) the byline links to the author's page. */
  author: { name: string | null; id?: string; slug?: string | null }
  category: { name: string; slug: string } | null
}

interface ArticleCardProps {
  article: Article
  /** Override the section label (e.g. hide it with `null` on a section page, where it is already known). */
  badgeLabel?: string | null
  /**
   * `list` (default): a row in a list of stories, picture to the right.
   * `lead`: the front page's main story, picture above, largest headline.
   * `secondary`: the two stories beside the lead, picture above, mid-size headline.
   */
  variant?: 'list' | 'lead' | 'secondary'
  /** Heading level for the headline, so a list sits correctly under its section heading. */
  headingLevel?: 2 | 3
  /** Load the picture eagerly (the lead story is the largest thing on the front page). */
  priority?: boolean
}

/**
 * A story unit, set the way newspapers set teasers: section label, headline, standfirst, then the
 * byline, date and read time. No box, shadow or hover lift; stories in a list are separated by the
 * list's own rules. A story without a cover image is simply a text story; there is no placeholder.
 */
export function ArticleCard({ article, badgeLabel, variant = 'list', headingLevel = 3, priority = false }: ArticleCardProps) {
  const label = badgeLabel === undefined ? article.category?.name : badgeLabel
  const href = `/articles/${article.slug}`
  const Heading = headingLevel === 2 ? 'h2' : 'h3'
  const date = article.publishedAt ? format(new Date(article.publishedAt), 'd MMMM yyyy') : null
  const stacked = variant !== 'list'

  const image = article.coverImage ? (
    <Link
      href={href}
      tabIndex={-1}
      aria-hidden
      className={
        stacked
          ? `story-picture relative mb-4 block ${variant === 'lead' ? 'aspect-[3/2]' : 'aspect-[16/10]'}`
          : 'story-picture relative order-last block aspect-[4/3] w-24 shrink-0 self-start sm:w-36'
      }
    >
      <BlurImage
        src={article.coverImage}
        alt=""
        fill
        priority={priority}
        className="object-cover"
        sizes={variant === 'lead' ? '(max-width: 1024px) 100vw, 60vw' : variant === 'secondary' ? '(max-width: 1024px) 100vw, 30vw' : '144px'}
      />
    </Link>
  ) : null

  return (
    <article className={`story story--${variant} ${stacked ? '' : 'flex gap-4 sm:gap-6'}`}>
      {stacked && image}
      <div className="min-w-0 flex-1">
        {label && (
          <p className="kicker mb-1.5">
            {/* The article's own section links to that section's page; an overridden label is plain text. */}
            {article.category && label === article.category.name ? (
              <Link href={`/category/${article.category.slug}`} className="hover:underline decoration-1 underline-offset-4">{label}</Link>
            ) : (
              label
            )}
          </p>
        )}
        <Heading className="story-headline">
          <Link href={href}>{article.title}</Link>
        </Heading>
        {article.excerpt && <p className="story-standfirst">{article.excerpt}</p>}
        <div className="meta mt-2 flex flex-wrap items-center gap-x-2">
          {article.author.id ? (
            <Link href={`/author/${article.author.slug ?? article.author.id}`} className="text-[var(--fg-muted)] hover:underline">
              {displayAuthorName(article.author.name)}
            </Link>
          ) : (
            <span className="text-[var(--fg-muted)]">{displayAuthorName(article.author.name)}</span>
          )}
          {date && <><span aria-hidden>·</span><time dateTime={new Date(article.publishedAt as string | Date).toISOString()}>{date}</time></>}
          {article.readTime && <><span aria-hidden>·</span><span>{article.readTime}</span></>}
          <BookmarkButton articleId={article.id} articleTitle={article.title} />
        </div>
      </div>
      {!stacked && image}
    </article>
  )
}
