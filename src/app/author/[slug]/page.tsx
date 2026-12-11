import type { Metadata } from 'next'
import { AuthorView, authorMetadata } from '@/components/author/AuthorView'

// An author's page, served from the CDN (ISR): rendered on the first request and expired at once by
// revalidateArticleLists() when an article or profile changes. A category filter (?category=) is
// rewritten by next.config.ts to ./filtered and rendered per request. This route must not read
// searchParams, the session or cookies.
export const revalidate = 86400
export function generateStaticParams() {
  return []
}

interface Props {
  params: Promise<{ slug: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return authorMetadata((await params).slug)
}

export default async function AuthorPage({ params }: Props) {
  return <AuthorView slug={(await params).slug} />
}
