/**
 * Public pages are cached for a day, so every change that shows on one must expire them at once.
 * Article changes already did; this covers the people and tag changes that did not need to while
 * /team and author pages were rendered per request.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'

const refresh = vi.hoisted(() => vi.fn(async () => true))
const signedIn = vi.hoisted(() => ({ value: true }))
vi.mock('@/lib/revalidateArticles', () => ({ revalidateArticleLists: refresh }))
vi.mock('@/lib/testingAudit', () => ({ withTestingAudit: (handler: unknown) => handler }))
vi.mock('@/lib/auth', () => {
  const admin = { id: 'admin-1', role: 'ADMIN', name: 'Admin', email: 'admin@example.test' }
  return {
    authOptions: {},
    getVerifiedSessionUser: async () => (signedIn.value ? admin : null),
    requireVerifiedSessionUser: async () =>
      signedIn.value ? { ok: true, user: admin } : { ok: false, response: new Response(null, { status: 401 }) },
  }
})
vi.mock('@/lib/prisma', () => {
  const model = new Proxy({}, { get: () => vi.fn(async () => ({ id: 'x', userId: 'user-2', role: 'WRITER', name: 'Sam', email: 'sam@example.test' })) })
  return { prisma: new Proxy({}, { get: () => model }) }
})
vi.mock('@/lib/email', () => new Proxy({}, {
  get: (_, key) => (key === 'then' ? undefined : key === 'sendEmail' ? async () => {} : () => ({ subject: '', html: '' })),
  has: () => true,
}))
vi.mock('@/lib/teamCards', () => {
  class TeamCardError extends Error {}
  const ok = async () => ({ id: 'card-1' })
  return {
    TeamCardError, createCard: ok, updateCard: ok, deleteCard: ok, linkCardToAccount: ok,
    unlinkCard: ok, setCardVisibility: ok, replacePlaceholderWithCard: ok, reorderCards: ok,
  }
})
vi.mock('@/lib/membership', () => {
  class MembershipError extends Error {}
  const membership = { id: 'm1', userId: 'user-2', role: 'WRITER', email: 'sam@example.test' }
  return {
    MembershipError,
    inviteMember: async () => ({ outcome: 'invited', membership }),
    listMembers: async () => [],
    isAssignableRole: () => true,
    resolveMembershipId: async () => 'm1',
    setMemberRole: async () => ({ oldRole: 'READER', newRole: 'WRITER' }),
    updateMemberProfileFields: async () => {},
    revokeMember: async () => ({}),
    reinstateMember: async () => ({}),
    normalizeEmail: (email: string) => email.toLowerCase(),
  }
})
vi.mock('@/lib/tags/manage', () => ({
  reviewSuggestion: async () => ({}),
  addTagAlias: async () => ({}),
  removeTagAlias: async () => {},
  tagErrorBody: () => null,
}))

type Handler = (request: never, context: never) => Promise<Response>
const call = async (load: () => Promise<Record<string, unknown>>, method: string, body: unknown) => {
  const route = await load()
  const request = new Request('http://localhost/api', {
    method,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
  const params = Promise.resolve({ id: 'x', userId: 'user-2', aliasId: 'a1' })
  return (route[method] as Handler)(request as never, { params } as never)
}

const stamp = '2026-01-01T00:00:00.000Z'
const WRITES: [string, () => Promise<Record<string, unknown>>, string, unknown][] = [
  ['create a team card', () => import('@/app/api/team/route'), 'POST', { name: 'Sam' }],
  ['edit a team card', () => import('@/app/api/team/[id]/route'), 'PUT', { name: 'Sam' }],
  ['delete a team card', () => import('@/app/api/team/[id]/route'), 'DELETE', {}],
  ['link a card', () => import('@/app/api/admin/team-cards/[id]/link/route'), 'POST', { userId: 'user-2' }],
  ['unlink a card', () => import('@/app/api/admin/team-cards/[id]/link/route'), 'DELETE', {}],
  ['show or hide a card', () => import('@/app/api/admin/team-cards/[id]/visibility/route'), 'POST', { visible: false }],
  ['reorder cards', () => import('@/app/api/admin/team-cards/reorder/route'), 'POST', { ids: ['x'] }],
  ['replace a placeholder card', () => import('@/app/api/admin/team-cards/[id]/replace-placeholder/route'), 'POST', { userId: 'u', placeholderId: 'p', expectedUpdatedAt: stamp, expectedPlaceholderUpdatedAt: stamp }],
  ['invite a member', () => import('@/app/api/admin/members/route'), 'POST', { email: 'sam@example.test', role: 'WRITER' }],
  ['edit a member', () => import('@/app/api/admin/members/[id]/route'), 'PATCH', { position: 'Writer' }],
  ['revoke a member', () => import('@/app/api/admin/members/[id]/revoke/route'), 'POST', { hideProfile: true }],
  ['reinstate a member', () => import('@/app/api/admin/members/[id]/reinstate/route'), 'POST', { role: 'WRITER' }],
  ['change a role', () => import('@/app/api/admin/users/[userId]/role/route'), 'PATCH', { role: 'WRITER' }],
  ['ban an account', () => import('@/app/api/admin/users/[userId]/ban/route'), 'POST', { reason: 'spam' }],
  ['unban an account', () => import('@/app/api/admin/users/[userId]/unban/route'), 'POST', {}],
  ['review a tag suggestion', () => import('@/app/api/editorial/tags/suggestions/[id]/route'), 'PATCH', { action: 'approve' }],
  ['add a tag alias', () => import('@/app/api/editorial/tags/[id]/aliases/route'), 'POST', { name: 'Trade' }],
  ['remove a tag alias', () => import('@/app/api/editorial/tags/[id]/aliases/[aliasId]/route'), 'DELETE', {}],
]

beforeEach(() => {
  refresh.mockClear()
  signedIn.value = true
})

describe('a change that shows on a public page expires the cached pages', () => {
  it.each(WRITES)('%s', async (_, load, method, body) => {
    // The ban route refuses to ban an admin; the Prisma stub above answers WRITER.
    const response = await call(load, method, body)
    expect(response.status).toBeLessThan(400)
    expect(refresh).toHaveBeenCalledTimes(1)
  })

  it.each(WRITES)('but not for a refused request: %s', async (_, load, method, body) => {
    signedIn.value = false
    const response = await call(load, method, body)
    expect([401, 403]).toContain(response.status)
    expect(refresh).not.toHaveBeenCalled()
  })
})
