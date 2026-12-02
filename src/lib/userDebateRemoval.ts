/**
 * Clearing a user's debates before their articles are deleted with their account.
 *
 * A debate points at its two articles with ON DELETE RESTRICT foreign keys
 * (debates_forArticleId_fkey, debates_againstArticleId_fkey). Deleting an account deletes every
 * article it wrote, so an account whose article argues one side of any debate (published,
 * unpublished or soft-deleted) could not be deleted: the article delete failed on the foreign key
 * and the whole transaction rolled back with a 500.
 *
 * This removes those debates first, inside the caller's transaction, by the same rules as an
 * administrator's permanent delete ("purge", src/lib/debateLifecycle.ts):
 *   - the debate row goes, and its votes go with it (DebateVote ON DELETE CASCADE);
 *   - the OTHER side's article, written by someone else, is moved to the Trash (deletedAt = now)
 *     rather than deleted, so an editor can restore it within the retention window. One already
 *     in the Trash keeps its original deletedAt, as purge does;
 *   - one audit row per debate, DEBATE_PERMANENTLY_DELETED, says why (`reason`).
 *
 * Lock order follows debateLifecycle.ts: every article involved is locked first, ascending by
 * id, and only then are the debates written. If a debate that uses one of the user's articles
 * is created after the read below, the article delete still fails on the foreign key and the
 * whole deletion rolls back, which is the correct outcome: nothing is half-deleted.
 */
import { Prisma } from '@prisma/client'
import { debateVisibility } from '@/lib/debateVisibility'

type Tx = Prisma.TransactionClient

export const USER_DELETION_DEBATE_REASON = 'author-account-deleted'

export interface RemovedDebate {
  id: string
  title: string
  votesRemoved: number
}

export interface DebateRemovalResult {
  debates: RemovedDebate[]
  /** Other writers' articles moved to the Trash because their debate went. */
  articlesTrashed: number
}

export async function removeDebatesForAuthor(
  tx: Tx,
  authorId: string,
  actorId: string,
  now: Date = new Date(),
): Promise<DebateRemovalResult> {
  const debates = await tx.debate.findMany({
    where: { OR: [{ forArticle: { authorId } }, { againstArticle: { authorId } }] },
    select: {
      id: true, title: true, forArticleId: true, againstArticleId: true,
      deletedAt: true, unpublishedAt: true,
    },
    orderBy: { id: 'asc' },
  })
  if (debates.length === 0) return { debates: [], articlesTrashed: 0 }

  const articleIds = [...new Set(debates.flatMap((d) => [d.forArticleId, d.againstArticleId]))].sort()
  await tx.$queryRaw`SELECT id FROM articles WHERE id IN (${Prisma.join(articleIds)}) ORDER BY id FOR NO KEY UPDATE`

  const removed: RemovedDebate[] = []
  for (const debate of debates) {
    const votesRemoved = await tx.debateVote.count({ where: { debateId: debate.id } })
    await tx.debate.delete({ where: { id: debate.id } })
    await tx.auditLog.create({
      data: {
        action: 'DEBATE_PERMANENTLY_DELETED',
        targetId: debate.id,
        targetType: 'debate',
        performedBy: actorId,
        metadata: {
          title: debate.title,
          from: debateVisibility(debate),
          to: 'removed',
          articleIds: [debate.forArticleId, debate.againstArticleId],
          votesRemoved,
          reason: USER_DELETION_DEBATE_REASON,
          deletedUserId: authorId,
        },
      },
    })
    removed.push({ id: debate.id, title: debate.title, votesRemoved })
  }

  // The user's own articles are deleted by the caller next. The other side stays, in the Trash.
  const { count: articlesTrashed } = await tx.article.updateMany({
    where: { id: { in: articleIds }, authorId: { not: authorId }, deletedAt: null },
    data: { deletedAt: now },
  })

  return { debates: removed, articlesTrashed }
}
