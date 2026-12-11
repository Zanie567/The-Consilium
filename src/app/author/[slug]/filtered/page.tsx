import type { Metadata } from 'next'
import { AuthorView, authorMetadata } from '@/components/author/AuthorView'
import { normaliseSearchText, type SearchParamValue } from '@/lib/searchText'

// An author's articles in one category, rendered per request. Reached as /author/<slug>?category=…
// through a rewrite in next.config.ts.
interface Props {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ category?: SearchParamValue }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return authorMetadata((await params).slug)
}

export default async function FilteredAuthorPage({ params, searchParams }: Props) {
  const categoryFilter = normaliseSearchText((await searchParams).category, 200)
  return <AuthorView slug={(await params).slug} categoryFilter={categoryFilter} />
}
