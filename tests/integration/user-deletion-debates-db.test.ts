/**
 * Deleting an account whose articles argue a side of a debate, against a REAL Postgres.
 *
 * Before the fix every admin delete path (POST /api/admin/delete-user, DELETE /api/admin/users/[userId],
 * DELETE /api/editorial/users/[id]) deleted the user's articles while a debate still pointed at them, so
 * Postgres refused with debates_forArticleId_fkey / debates_againstArticleId_fkey and the whole deletion
 * rolled back as a 500. The first test pins that the constraint is real; the rest drive the real route
 * handlers and check what is left: the debate and its votes gone, the user's articles gone, the other
 * writer's article kept in the Trash, and one audit row per debate.
 *
 * Real: Prisma, foreign keys and cascades, the route handlers, `getVerifiedSessionUser`.
 * Faked at the boundary only: the NextAuth session, email delivery and cache expiry.
 *
 *   npm run test:setup-db      (or any local database with the debate lifecycle columns)
 */
import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { Client } from 'pg'
import { assertSafeTestDatabaseHost } from '../../scripts/lib/assertSafeTestDatabaseHost'

const TEST_DB = process.env.TEST_DATABASE_URL

async function schemaIsReady(): Promise<boolean> {
  if (!TEST_DB) return false
  assertSafeTestDatabaseHost(TEST_DB, 'TEST_DATABASE_URL')
  const client = new Client({ connectionString: TEST_DB, connectionTimeoutMillis: 1500 })
  try {
    await client.connect()
    const { rowCount } = await client.query(
      `select 1 from information_schema.columns where table_name = 'debates' and column_name = 'deletedAt'`,
    )
    return rowCount === 1
  } catch {
    return false
  } finally {
    await client.end().catch(() => {})
  }
}

const ready = await schemaIsReady()
if (!ready) console.warn('[user-deletion-debates-db] skipped: no local test database with debates.deletedAt')
const suite = ready ? describe : describe.skip

const { state } = vi.hoisted(() => {
  process.env.NEXTAUTH_SECRET = 'test-only-secret'
  process.env.NEXTAUTH_URL = 'http://localhost:3000'
  return { state: { prisma: undefined as unknown, session: null as null | { id: string } } }
})

vi.mock('@/lib/prisma', () => ({
  prisma: new Proxy({}, { get: (_target, key) => (state.prisma as Record<string | symbol, unknown>)[key] }),
}))
vi.mock('next-auth', async (importOriginal) => {
  const actual = await importOriginal<typeof import('next-auth')>()
  return { ...actual, getServerSession: async () => (state.session ? { user: { id: state.session.id } } : null) }
})
vi.mock('next/headers', () => ({ cookies: async () => ({ get: () => undefined }) }))
vi.mock('@/lib/email', () => ({ sendEmail: vi.fn(async () => undefined) }))
vi.mock('@/lib/revalidateArticles', () => ({ revalidateArticleLists: vi.fn(async () => true) }))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn(), updateTag: vi.fn() }))

import { POST as deleteByEmail } from '@/app/api/admin/delete-user/route'
import { DELETE as deleteAdminUser } from '@/app/api/admin/users/[userId]/route'
import { DELETE as deleteEditorialUser } from '@/app/api/editorial/users/[id]/route'
import { removeDebatesForAuthor, USER_DELETION_DEBATE_REASON } from '@/lib/userDebateRemoval'

let db: PrismaClient
const tag = `udd-${Date.now()}`
let adminId = ''
let otherWriterId = ''
let counter = 0

const mkUser = (label: string, role: 'ADMIN' | 'WRITER' | 'READER') =>
  db.user.create({ data: { email: `${tag}-${label}@ed.ac.uk`, name: `${label} ${tag}`, role, emailVerified: new Date() } })

const mkArticle = (authorId: string, label: string) =>
  db.article.create({
    data: {
      title: `${tag} ${label}`,
      slug: `${tag}-${label}-${++counter}`.toLowerCase(),
      content: '{"type":"doc","content":[]}',
      authorId,
      status: 'PUBLISHED',
      publishedAt: new Date(),
      isDebate: true,
    },
  })

/** A debate with one side by `authorId`, the other by another writer, and one reader's vote. */
async function debateAgainstOtherWriter(authorId: string, label: string, opts: { deleted?: boolean; userArguesFor?: boolean } = {}) {
  const mine = await mkArticle(authorId, `${label}-mine`)
  const theirs = await mkArticle(otherWriterId, `${label}-theirs`)
  const [forArticleId, againstArticleId] = opts.userArguesFor === false ? [theirs.id, mine.id] : [mine.id, theirs.id]
  const debate = await db.debate.create({
    data: {
      title: `${tag} ${label}`,
      forArticleId,
      againstArticleId,
      ...(opts.deleted ? { deletedAt: new Date(), unpublishedAt: new Date() } : {}),
    },
  })
  await db.debateVote.create({ data: { debateId: debate.id, side: 'FOR', anonymousId: `${tag}-${label}` } })
  return { debate, mine, theirs }
}

const json = (url: string, method: string, body: unknown) =>
  new NextRequest(`http://localhost${url}`, { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })

async function expectCleared(userId: string, made: { debate: { id: string }; mine: { id: string }; theirs: { id: string } }) {
  expect(await db.user.count({ where: { id: userId } })).toBe(0)
  expect(await db.debate.count({ where: { id: made.debate.id } })).toBe(0)
  expect(await db.debateVote.count({ where: { debateId: made.debate.id } })).toBe(0)
  expect(await db.article.count({ where: { id: made.mine.id } })).toBe(0)
  // The other writer's side is kept, in the Trash, where an editor can restore it.
  const theirs = await db.article.findUniqueOrThrow({ where: { id: made.theirs.id } })
  expect(theirs.deletedAt).not.toBeNull()
  const audit = await db.auditLog.findMany({ where: { targetId: made.debate.id, targetType: 'debate' } })
  expect(audit).toHaveLength(1)
  expect(audit[0]).toMatchObject({ action: 'DEBATE_PERMANENTLY_DELETED', performedBy: adminId })
  expect(audit[0].metadata).toMatchObject({ reason: USER_DELETION_DEBATE_REASON, deletedUserId: userId, votesRemoved: 1, to: 'removed' })
}

suite('deleting a user whose articles are in a debate (real database)', () => {
  beforeAll(async () => {
    assertSafeTestDatabaseHost(TEST_DB!, 'TEST_DATABASE_URL')
    db = new PrismaClient({
      adapter: new PrismaPg({ connectionString: TEST_DB! }),
      omit: { user: { password: true } },
    }) as unknown as PrismaClient
    state.prisma = db
    adminId = (await mkUser('admin', 'ADMIN')).id
    otherWriterId = (await mkUser('other', 'WRITER')).id
    state.session = { id: adminId }
  })

  afterAll(async () => {
    const debates = await db.debate.findMany({ where: { title: { startsWith: tag } }, select: { id: true } })
    await db.auditLog.deleteMany({ where: { OR: [{ targetId: { in: debates.map((d) => d.id) } }, { performedBy: adminId }] } })
    await db.debate.deleteMany({ where: { title: { startsWith: tag } } })
    await db.article.deleteMany({ where: { slug: { startsWith: tag } } })
    await db.user.deleteMany({ where: { email: { startsWith: tag } } })
    await db.$disconnect()
  })

  it('the foreign key really refuses deleting an article a debate uses (the original failure)', async () => {
    const writer = await mkUser('fk-proof', 'WRITER')
    const made = await debateAgainstOtherWriter(writer.id, 'fk-proof')
    await expect(db.article.deleteMany({ where: { authorId: writer.id } })).rejects.toThrow(/foreign key|debates_(for|against)ArticleId_fkey|P2003/i)
    expect(await db.article.count({ where: { id: made.mine.id } })).toBe(1)
  })

  it('POST /api/admin/delete-user deletes the account and clears its debate first', async () => {
    const writer = await mkUser('by-email', 'WRITER')
    const made = await debateAgainstOtherWriter(writer.id, 'by-email')
    const res = await deleteByEmail(json('/api/admin/delete-user', 'POST', { email: writer.email }))
    expect(res.status).toBe(200)
    await expectCleared(writer.id, made)
  })

  it('DELETE /api/admin/users/[userId] deletes the account when its article argues AGAINST', async () => {
    const writer = await mkUser('by-id', 'WRITER')
    const made = await debateAgainstOtherWriter(writer.id, 'by-id', { userArguesFor: false })
    const res = await deleteAdminUser(json(`/api/admin/users/${writer.id}`, 'DELETE', { confirmEmail: writer.email }), {
      params: Promise.resolve({ userId: writer.id }),
    })
    expect(res.status).toBe(200)
    await expectCleared(writer.id, made)
  })

  it('DELETE /api/editorial/users/[id] also clears a soft-deleted debate', async () => {
    const writer = await mkUser('editorial', 'WRITER')
    const made = await debateAgainstOtherWriter(writer.id, 'editorial', { deleted: true })
    const res = await deleteEditorialUser(new Request(`http://localhost/api/editorial/users/${writer.id}`, { method: 'DELETE' }), {
      params: Promise.resolve({ id: writer.id }),
    })
    expect(res.status).toBe(200)
    await expectCleared(writer.id, made)
    const audit = await db.auditLog.findFirstOrThrow({ where: { targetId: made.debate.id } })
    expect(audit.metadata).toMatchObject({ from: 'deleted' })
  })

  it('a debate where the user wrote both sides leaves nothing in the Trash', async () => {
    const writer = await mkUser('both', 'WRITER')
    const forArticle = await mkArticle(writer.id, 'both-for')
    const againstArticle = await mkArticle(writer.id, 'both-against')
    const debate = await db.debate.create({ data: { title: `${tag} both`, forArticleId: forArticle.id, againstArticleId: againstArticle.id } })
    const result = await db.$transaction((tx) => removeDebatesForAuthor(tx, writer.id, adminId))
    expect(result).toMatchObject({ debates: [{ id: debate.id, votesRemoved: 0 }], articlesTrashed: 0 })
    expect(await db.article.count({ where: { id: { in: [forArticle.id, againstArticle.id] }, deletedAt: { not: null } } })).toBe(0)
  })

  it('an account with no debates is untouched by the debate step and writes no debate audit', async () => {
    const writer = await mkUser('none', 'WRITER')
    await mkArticle(writer.id, 'none')
    const before = await db.auditLog.count({ where: { targetType: 'debate', performedBy: adminId } })
    const result = await db.$transaction((tx) => removeDebatesForAuthor(tx, writer.id, adminId))
    expect(result).toEqual({ debates: [], articlesTrashed: 0 })
    expect(await db.auditLog.count({ where: { targetType: 'debate', performedBy: adminId } })).toBe(before)
  })

  it('a failure later in the deletion rolls the debate removal back too', async () => {
    const writer = await mkUser('rollback', 'WRITER')
    const made = await debateAgainstOtherWriter(writer.id, 'rollback')
    await expect(db.$transaction(async (tx) => {
      await removeDebatesForAuthor(tx, writer.id, adminId)
      throw new Error('simulated failure after the debate step')
    })).rejects.toThrow('simulated failure')
    expect(await db.debate.count({ where: { id: made.debate.id } })).toBe(1)
    expect(await db.debateVote.count({ where: { debateId: made.debate.id } })).toBe(1)
    expect((await db.article.findUniqueOrThrow({ where: { id: made.theirs.id } })).deletedAt).toBeNull()
  })
})
