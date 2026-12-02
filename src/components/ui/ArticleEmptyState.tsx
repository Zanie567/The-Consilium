import Link from 'next/link'
import type { SectionEmptyState } from '@/lib/sectionEmptyStates'

interface ArticleEmptyStateProps {
  state: SectionEmptyState
  /** Optional way out — "Back to the front page", "Clear filters", … */
  action?: { href: string; label: string }
  className?: string
}

/**
 * The single empty state for every public article list. Copy comes from
 * `@/lib/sectionEmptyStates` so the wording for a given section is identical
 * wherever the reader hits it. Set as text, like any other notice in the
 * publication: no illustration, no icon in a circle.
 */
export function ArticleEmptyState({ state, action, className = '' }: ArticleEmptyStateProps) {
  return (
    <div className={`py-12 max-w-[36rem] ${className}`}>
      <h2 className="section-heading">{state.title}</h2>
      <p className="mt-2 text-[var(--fg-muted)] leading-relaxed">{state.description}</p>
      {action && (
        <p className="mt-6">
          <Link href={action.href} className="text-link">{action.label}</Link>
        </p>
      )}
    </div>
  )
}
