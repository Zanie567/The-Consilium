import { getServerSession } from 'next-auth'
import { wordCountFromContent } from '@/lib/readTime'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { formatDistanceToNow } from 'date-fns'
import { loadEditorCategoryScope } from '@/lib/articleCategoryAccess'
import { articleWhereForEditorScope, type EditorCategoryScope } from '@/lib/articleCategoryScope'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Review Queue | Editorial',
  robots: { index: false, follow: false },
}

export default async function ReviewQueuePage() {
  const session = await getServerSession(authOptions)
  if (!session) redirect('/editorial/login')
  if (session.user.role !== 'ADMIN' && session.user.role !== 'EDITOR') {
    redirect('/editorial')
  }

  let editorScope: EditorCategoryScope | null = null
  if (session.user.role === 'EDITOR') {
    editorScope = await loadEditorCategoryScope(session.user.id)
  }

  const articles = await prisma.article.findMany({
    where: {
      status: 'PENDING_REVIEW',
      deletedAt: null,
      ...(editorScope ? articleWhereForEditorScope(editorScope) : {}),
    },
    orderBy: { updatedAt: 'asc' },
    include: { author: true, category: true },
  }).catch(() => [])

  const wordCount = wordCountFromContent

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-4xl">
      <div className="mb-6 sm:mb-8 pl-10 md:pl-0">
        <h1
          className="portal-title mb-1"
        >
          Review Queue
        </h1>
        <p className="text-[var(--fg-muted)] text-sm">
          {articles.length === 0
            ? 'No articles are waiting for review.'
            : `${articles.length} article${articles.length !== 1 ? 's' : ''} waiting for review.`}
        </p>
      </div>

      {articles.length === 0 ? (
        <div>
          <div className="border border-rule px-6 py-16 text-center">
            <p className="text-[var(--fg-faint)] text-sm">The queue is clear.</p>
            <Link href="/editorial" className="text-accent-ink text-meta hover:underline mt-2 inline-block">
              Back to dashboard
            </Link>
          </div>
        </div>
      ) : (
        <div>
          <div className="border border-rule overflow-hidden">
            {articles.map((article, i) => (
              <div
                key={article.id}
                className={`flex items-start sm:items-center gap-3 sm:gap-4 px-4 sm:px-6 py-4 hover:bg-[var(--bg-subtle)] transition-colors ${
                  i > 0 ? 'border-t border-rule' : ''
                }`}
              >
                <div className="flex-1 min-w-0">
                  <Link
                    href={`/editorial/review/${article.id}`}
                    className="font-semibold text-[var(--fg)] hover:text-ink transition-colors line-clamp-2 sm:line-clamp-1 text-sm"
                  >
                    {article.title || <span className="italic text-[var(--fg-faint)]">(Untitled)</span>}
                  </Link>
                  <p className="text-[var(--fg-faint)] text-meta mt-0.5 line-clamp-2">
                    {article.author.name}
                    {article.category ? ` · ${article.category.name}` : ''}
                    {' · '}{wordCount(article.content).toLocaleString()} words
                    {' · '}submitted {formatDistanceToNow(new Date(article.updatedAt), { addSuffix: true })}
                  </p>
                </div>
                <Link
                  href={`/editorial/review/${article.id}`}
                  className="button--primary shrink-0 text-meta font-semibold px-3 sm:px-4 py-2 sm:py-1.5 transition-colors min-h-[44px] flex items-center"
                >
                  Review
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
