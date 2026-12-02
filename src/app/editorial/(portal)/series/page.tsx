import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { SeriesManager } from '@/components/editorial/SeriesManager'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Article Series | Editorial',
  robots: { index: false, follow: false },
}

export default async function SeriesPage() {
  const session = await getServerSession(authOptions)
  if (!session) redirect('/editorial/login')
  if (session.user.role !== 'ADMIN' && session.user.role !== 'EDITOR') redirect('/editorial')

  const [allSeries, publishedArticles] = await Promise.all([
    prisma.series.findMany({
      include: {
        articles: {
          select: { id: true, title: true, slug: true, seriesOrder: true, updatedAt: true },
          orderBy: { seriesOrder: { sort: 'asc', nulls: 'last' } },
        },
      },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.article.findMany({
      where: { status: 'PUBLISHED', deletedAt: null },
      select: { id: true, title: true, seriesId: true, seriesOrder: true, updatedAt: true },
      orderBy: { publishedAt: { sort: 'desc', nulls: 'last' } },
    }),
  ])

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-4xl">
      <div className="mb-6 sm:mb-8 pl-10 md:pl-0">
        <h1
          className="portal-title mb-1"
        >
          Article Series
        </h1>
        <p className="text-[var(--fg-muted)] text-sm">
          Group related articles into a series with navigation between parts.
        </p>
      </div>
      <div>
        <SeriesManager
          initialSeries={allSeries.map(series => ({ ...series, articles: series.articles.map(article => ({ ...article, updatedAt: article.updatedAt.toISOString() })) }))}
          articles={publishedArticles.map(article => ({ ...article, updatedAt: article.updatedAt.toISOString() }))}
        />
      </div>
    </div>
  )
}
