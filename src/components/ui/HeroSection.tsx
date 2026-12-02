import { ArticleCard } from '@/components/ui/ArticleCard'

interface ArticleBase {
  id: string
  slug: string
  title: string
  excerpt: string | null
  readTime: string
  coverImage: string | null
  publishedAt: Date | string | null
  author: { name: string | null }
  category: { name: string; slug: string } | null
}

interface HeroSectionProps {
  /**
   * The front page's lead stories, already ordered and capped by orderHomeCarousel (newest first,
   * or the order an editor saved in the portal's "Homepage carousel" panel).
   */
  articles: ArticleBase[]
}

/**
 * The top of the front page: the first story leads, the next two sit beside it. Every story an
 * editor chose is visible at once, in the editor's order, instead of rotating through one slot.
 * Server-rendered, no client JavaScript.
 */
export function HeroSection({ articles }: HeroSectionProps) {
  const [lead, ...rest] = articles
  if (!lead) return null
  // A lead without a picture runs across the full width as a text lead, with the other two
  // stories side by side beneath it, instead of leaving an empty column under the headline.
  const textLead = !lead.coverImage
  return (
    <section aria-label="Lead stories" className={`lead-stories${textLead ? ' lead-stories--text' : ''}`}>
      <div className="lead-stories__main">
        <ArticleCard article={lead} variant="lead" headingLevel={2} priority />
      </div>
      {rest.length > 0 && (
        <div className="lead-stories__side">
          {rest.map((article) => (
            <ArticleCard key={article.id} article={article} variant="secondary" headingLevel={2} />
          ))}
        </div>
      )}
    </section>
  )
}
