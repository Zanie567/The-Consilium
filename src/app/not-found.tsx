import Link from 'next/link'
import type { Metadata } from 'next'
import { NOINDEX_ROBOTS } from '@/lib/seo'

export const metadata: Metadata = {
  title: 'Page Not Found',
  robots: NOINDEX_ROBOTS,
}

const SECTIONS = [
  { href: '/category/news', label: 'News' },
  { href: '/category/opinion', label: 'Opinion' },
  { href: '/category/analysis', label: 'Analysis' },
  { href: '/category/interviews', label: 'Interviews' },
  { href: '/opinion-debate', label: 'Debate' },
  { href: '/archive', label: 'Archive' },
]

export default function NotFound() {
  return (
    <div className="bg-[var(--bg)]">
      <div className="page-wrap py-16 lg:py-24">
        <div className="max-w-[40rem]">
          <p className="meta mb-3">Error 404</p>
          <h1 className="page-title">Page not found</h1>
          <p className="standfirst mt-4">
            The page you&rsquo;re looking for doesn&rsquo;t exist or may have been moved. If you followed a
            link to an article, it may have been renamed: try searching for it.
          </p>
          <p className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
            <Link href="/" className="button button--primary">Go to the front page</Link>
            <Link href="/search" className="text-link">Search The Consilium</Link>
          </p>
          <nav aria-label="Sections" className="section-open mt-14">
            <h2 className="meta mb-3">Or start from a section</h2>
            <ul className="flex flex-wrap gap-x-6 gap-y-2 font-serif text-[length:var(--step-1)]">
              {SECTIONS.map(({ href, label }) => (
                <li key={href}>
                  <Link href={href} className="text-[var(--fg)] underline decoration-[var(--rule-strong)] underline-offset-4 hover:decoration-[var(--accent)]">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </div>
    </div>
  )
}
