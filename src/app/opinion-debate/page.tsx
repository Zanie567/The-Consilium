import { readTimeLabel as estimateReadTime } from '@/lib/readTime'
import { cookies } from 'next/headers'
import { getServerSession } from 'next-auth'
import { prisma } from '@/lib/prisma'
import { publicDebateWhere } from '@/lib/debateVisibility'
import { authOptions } from '@/lib/auth'
import { DebatePanel, type DebateData } from '@/components/ui/DebatePanel'
import type { Metadata } from 'next'
import { canonicalAlternates, pageOpenGraph } from '@/lib/seo'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Opinion Debate',
  description: 'Read both sides of the argument, then cast your vote. The Consilium opinion debate series.',
  openGraph: pageOpenGraph('/opinion-debate', {
    title: 'Opinion Debate | The Consilium',
    description: 'Read both sides of the argument, then cast your vote.',
  }),
  alternates: canonicalAlternates('/opinion-debate'),
}


async function getDebates(userId?: string, anonymousId?: string): Promise<DebateData[]> {
  try {
    const debates = await prisma.debate.findMany({
      where: publicDebateWhere(),
      orderBy: [{ isActive: 'desc' }, { createdAt: 'desc' }],
      include: {
        forArticle: {
          select: { id: true, title: true, slug: true, excerpt: true, content: true, author: { select: { name: true } } },
        },
        againstArticle: {
          select: { id: true, title: true, slug: true, excerpt: true, content: true, author: { select: { name: true } } },
        },
        _count: { select: { votes: true } },
      },
    })

    return Promise.all(
      debates.map(async (debate) => {
        const isClosed = debate.closesAt ? new Date() > debate.closesAt : !debate.isActive

        let existingVote: { side: string } | null = null
        if (userId) {
          existingVote = await prisma.debateVote.findFirst({
            where: { debateId: debate.id, userId },
            select: { side: true },
          })
        } else if (anonymousId) {
          existingVote = await prisma.debateVote.findFirst({
            where: { debateId: debate.id, anonymousId },
            select: { side: true },
          })
        }

        const hasVoted = existingVote !== null || isClosed
        let forCount = 0, againstCount = 0, forPct = 0, againstPct = 0

        if (hasVoted) {
          const counts = await prisma.debateVote.groupBy({
            by: ['side'],
            where: { debateId: debate.id },
            _count: { side: true },
          })
          forCount = counts.find((c) => c.side === 'FOR')?._count.side ?? 0
          againstCount = counts.find((c) => c.side === 'AGAINST')?._count.side ?? 0
          const total = forCount + againstCount
          forPct = total > 0 ? Math.round((forCount / total) * 100) : 0
          againstPct = total > 0 ? 100 - forPct : 0
        }

        return {
          id: debate.id,
          title: debate.title,
          description: debate.description,
          isClosed,
          closesAt: debate.closesAt?.toISOString() ?? null,
          forArticle: {
            id: debate.forArticle.id,
            title: debate.forArticle.title,
            slug: debate.forArticle.slug,
            excerpt: debate.forArticle.excerpt,
            author: debate.forArticle.author.name,
            readTime: estimateReadTime(debate.forArticle.content),
          },
          againstArticle: {
            id: debate.againstArticle.id,
            title: debate.againstArticle.title,
            slug: debate.againstArticle.slug,
            excerpt: debate.againstArticle.excerpt,
            author: debate.againstArticle.author.name,
            readTime: estimateReadTime(debate.againstArticle.content),
          },
          hasVoted,
          userSide: (existingVote?.side as 'FOR' | 'AGAINST') ?? null,
          totalVotes: debate._count.votes,
          ...(hasVoted && { forCount, againstCount, forPct, againstPct }),
        } satisfies DebateData
      })
    )
  } catch {
    return []
  }
}

export default async function OpinionDebatePage() {
  const session = await getServerSession(authOptions)
  const cookieStore = await cookies()
  const anonymousId = cookieStore.get('consilium_anon_id')?.value
  const debates = await getDebates(session?.user?.id, anonymousId)

  const active = debates.filter((d) => !d.isClosed)
  const past   = debates.filter((d) => d.isClosed)

  return (
    <div className="bg-[var(--bg)]">
      {/* Hero */}
      <header className="page-wrap page-head">
        <h1 className="page-title">Opinion Debate</h1>
        <p className="standfirst mt-3 max-w-[40rem]">
          Two writers. One question. Read both sides of the argument, then cast your vote.
          Results are hidden until after you vote.
        </p>
      </header>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        {/* Active debates - hidden entirely when none are live */}
        {active.length > 0 && (
          <section className="mb-16">
            <div>
              <h2 className="section-heading mb-6 border-t border-rule-strong pt-3">Open for votes</h2>
            </div>
            {active.map((debate) => (
              <DebatePanel key={debate.id} initialData={debate} compact />
            ))}
          </section>
        )}

        {/* Past debates - starts immediately below header when no active debate */}
        {past.length > 0 && (
          <section>
            <div>
              <div className="flex items-center gap-3 mb-8">
                <span className="text-accent-ink text-meta font-bold">
                  Past Debates
                </span>
                <div className="flex-1 h-px bg-[var(--border)]" />
                <span className="text-[var(--fg-faint)] text-meta">
                  Results Shown
                </span>
              </div>
            </div>
            <div className="space-y-10">
              {past.map((debate) => (
                <DebatePanel key={debate.id} initialData={debate} compact />
              ))}
            </div>
          </section>
        )}

        {debates.length === 0 && (
          <div>
            <div className="py-24 text-center border border-dashed border-rule">
              <p
                className="text-3xl font-bold text-[var(--fg-faint)] mb-3 font-serif"
              >
                No debates yet
              </p>
              <p className="text-[var(--fg-faint)] text-sm">Check back soon for our first debate.</p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
