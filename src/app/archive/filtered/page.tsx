import type { Metadata } from 'next'
import { ArchiveView, archiveMetadata } from '@/components/archive/ArchiveView'
import {
  normaliseCategorySlug,
  normaliseSearchTerm,
  normaliseTagSlugs,
  parsePageParam,
  type SearchParamValue,
} from '@/lib/archivePagination'

// A searched, filtered or later page of the archive, rendered per request. Reached as /archive?…
// through a rewrite in next.config.ts.
interface Props {
  // Each value is `string | string[] | undefined`, because Next resolves a
  // repeated query parameter (`?q=a&q=b`) to an array. Declaring these as plain
  // strings is what previously let an array reach Prisma, where it threw and
  // turned a crafted URL into a 500.
  searchParams: Promise<{
    q?: SearchParamValue
    category?: SearchParamValue
    page?: SearchParamValue
    tag?: SearchParamValue
  }>
}

async function readQuery(searchParams: Props['searchParams']) {
  const params = await searchParams
  return {
    q: normaliseSearchTerm(params.q),
    categorySlug: normaliseCategorySlug(params.category),
    tags: normaliseTagSlugs(params.tag),
    page: parsePageParam(params.page),
  }
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  return archiveMetadata(await readQuery(searchParams))
}

export default async function FilteredArchivePage({ searchParams }: Props) {
  return <ArchiveView {...(await readQuery(searchParams))} />
}
