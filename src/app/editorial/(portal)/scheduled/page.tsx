import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import {
  EDITORIAL_TIME_ZONE_LABEL,
  formatEditorialScheduleDisplay,
} from '@/lib/editorialSchedule'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Scheduled Articles | Editorial',
  robots: { index: false, follow: false },
}

export default async function ScheduledPage() {
  const session = await getServerSession(authOptions)
  if (!session) redirect('/editorial/login')
  if (session.user.role !== 'ADMIN' && session.user.role !== 'EDITOR') {
    redirect('/editorial')
  }

  const articles = await prisma.article.findMany({
    where: { status: 'SCHEDULED', deletedAt: null },
    orderBy: { scheduledAt: 'asc' },
    include: { author: true, category: true },
  })

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-4xl">
      <div className="mb-6 sm:mb-8 pl-10 md:pl-0">
        <h1
          className="portal-title mb-1"
        >
          Scheduled Articles
        </h1>
        <p className="text-[var(--fg-muted)] text-sm">
          {articles.length === 0
            ? 'No articles are currently scheduled.'
            : `${articles.length} article${articles.length === 1 ? '' : 's'} queued for publication.`}
        </p>
        <p className="text-[var(--fg-faint)] text-meta mt-2">
          All schedule times are shown in {EDITORIAL_TIME_ZONE_LABEL}.
        </p>
      </div>

      {articles.length > 0 && (
        <div>
          <div className="space-y-0 divide-y divide-[var(--border)] border border-rule">
            {articles.map((article) => {
              const now = new Date()
              const due = article.scheduledAt ? new Date(article.scheduledAt) : null
              const overdue = due && due < now

              return (
                <div key={article.id} className="flex items-start justify-between gap-4 px-5 py-4 bg-[var(--bg-elevated)] hover:bg-[var(--bg-subtle)] transition-colors">
                  <div className="flex-1 min-w-0">
                    <Link
                      href={`/editorial/articles/${article.id}/edit`}
                      className="font-semibold text-[var(--fg)] hover:text-ink transition-colors text-sm line-clamp-1 font-serif"
                    >
                      {/* Bug 7 */}
                      {article.title || <span className="italic text-[var(--fg-faint)]">(Untitled)</span>}
                    </Link>
                    <p className="text-[var(--fg-faint)] text-meta mt-0.5">
                      {article.author.name}
                      {article.category && ` · ${article.category.name}`}
                    </p>
                  </div>

                  <div className="shrink-0 text-right">
                    {due ? (
                      <>
                        <p className={`text-meta font-semibold ${overdue ? 'text-error' : 'text-info'}`}>
                          {overdue ? 'Overdue' : formatEditorialScheduleDisplay(due, { includeYear: true })}
                        </p>
                      </>
                    ) : (
                      <p className="text-warn text-meta font-semibold">No date set</p>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {articles.length === 0 && (
        <div>
          <div className="border border-dashed border-rule py-16 text-center">
            <p className="text-[var(--fg-faint)] text-sm">
              Articles set to &ldquo;Scheduled&rdquo; status will appear here.
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
