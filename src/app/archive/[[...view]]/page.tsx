import { notFound } from 'next/navigation'
import { ArchiveView, archiveMetadata, type ArchiveQuery } from '@/components/archive/ArchiveView'

// The archive's unfiltered first page, served from the CDN (ISR): rendered on the first request and
// expired at once by revalidateArticleLists(). A search, filter or later page is rewritten by
// next.config.ts to ../filtered and rendered per request, because the CDN keeps one copy per path and
// ignores the query string. This route must not read searchParams, the session or cookies.
export const revalidate = 86400
export function generateStaticParams() {
  return []
}

const UNFILTERED: ArchiveQuery = { tags: [], page: 1 }

export const metadata = archiveMetadata(UNFILTERED)

export default async function ArchivePage({ params }: { params: Promise<{ view?: string[] }> }) {
  if ((await params).view) notFound()
  return <ArchiveView {...UNFILTERED} cached />
}
