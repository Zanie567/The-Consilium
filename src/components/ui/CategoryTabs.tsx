'use client'

import Link from 'next/link'

interface Category {
  id: string
  name: string
  slug: string
}

interface CategoryTabsProps {
  categories: Category[]
  currentSlug?: string
}

export function CategoryTabs({ categories, currentSlug }: CategoryTabsProps) {
  const tabs = [
    { href: '/', label: 'All', slug: undefined as string | undefined },
    ...categories.map((c) => ({ href: `/?category=${c.slug}`, label: c.name, slug: c.slug })),
  ]

  return (
    <div className="border-b border-[var(--rule)]">
      <div
        className="flex overflow-x-auto scrollbar-none gap-6"
        role="tablist"
        aria-label="Article categories"
      >
        {tabs.map((tab) => {
          const isActive = tab.slug === currentSlug
          return (
            <Link
              key={tab.href}
              href={tab.href}
              // Every tab targets the same route with a different query. Eagerly
              // prefetching every variant on every response creates a swarm of
              // overlapping RSC requests; under rapid real navigation an older
              // variant could leave the latest click on the previous category.
              // Fetch the selected variant when it is actually chosen.
              prefetch={false}
              role="tab"
              aria-selected={isActive}
              className={`relative flex-shrink-0 py-2.5 font-sans text-[length:var(--step--1)] whitespace-nowrap transition-colors duration-100 ${
                isActive
                  ? 'text-[var(--fg)] font-semibold'
                  : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
              }`}
            >
              {tab.label}
              {/* Grows in under the selected tab (globals.css .tab-indicator). */}
              <span aria-hidden className="tab-indicator absolute bottom-0 left-0 right-0 h-[2px] bg-[var(--accent)]" data-active={isActive ? '' : undefined} />
            </Link>
          )
        })}
      </div>
    </div>
  )
}
