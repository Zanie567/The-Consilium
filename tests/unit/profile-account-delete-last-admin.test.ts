/**
 * DELETE /api/profile/account: a person deleting their own account.
 *
 * The rule under test: the last active administrator cannot delete their own account. Every other way of removing
 * an administrator (role change, revocation, the admin delete routes) already refuses this. Without it, deleting the
 * only ADMIN row re-opens the public first-administrator setup (POST /api/editorial/setup), which lets anyone on the
 * internet create a new ADMIN account.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest'
import { NextRequest } from 'next/server'

const { prismaMock, authMock } = vi.hoisted(() => {
  const prismaMock = {
    $transaction: vi.fn(),
    $executeRaw: vi.fn(),
    user: { findUnique: vi.fn(), count: vi.fn(), delete: vi.fn() },
  }
  return { prismaMock, authMock: { requireVerifiedSessionUser: vi.fn() } }
})
vi.mock('@/lib/prisma', () => ({ prisma: prismaMock }))
vi.mock('@/lib/auth', () => authMock)
vi.mock('@/lib/teamPhotoStorage', () => ({ removeTeamPhoto: vi.fn() }))
vi.mock('@/lib/revalidateArticles', () => ({ revalidateArticleLists: vi.fn() }))

import { DELETE } from '@/app/api/profile/account/route'

function remove(confirmEmail: unknown) {
  return DELETE(
    new NextRequest('http://localhost/api/profile/account', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ confirmEmail }),
    }),
  )
}

function signedInAs(role: string) {
  authMock.requireVerifiedSessionUser.mockResolvedValue({
    ok: true,
    user: { id: 'user-1', role, name: 'Someone', email: 'someone@ed.ac.uk' },
  })
  prismaMock.user.findUnique.mockResolvedValue({ email: 'someone@ed.ac.uk', role })
}

beforeEach(() => {
  vi.clearAllMocks()
  prismaMock.$transaction.mockImplementation(async (fn: (tx: unknown) => unknown) => fn(prismaMock))
  prismaMock.$executeRaw.mockResolvedValue(1)
  prismaMock.user.delete.mockResolvedValue({ id: 'user-1' })
  prismaMock.user.count.mockResolvedValue(0)
})

describe('DELETE /api/profile/account', () => {
  it('refuses to delete the last active administrator, and deletes nothing', async () => {
    signedInAs('ADMIN')
    prismaMock.user.count.mockResolvedValue(0)

    const response = await remove('someone@ed.ac.uk')

    expect(response.status).toBe(409)
    expect(await response.json()).toMatchObject({ code: 'LAST_ADMIN' })
    expect(prismaMock.user.delete).not.toHaveBeenCalled()
    // The count asks for OTHER active, unbanned administrators.
    expect(prismaMock.user.count).toHaveBeenCalledWith({
      where: { role: 'ADMIN', isActive: true, isBanned: false, id: { not: 'user-1' } },
    })
  })

  it('lets an administrator delete their account when another active administrator remains', async () => {
    signedInAs('ADMIN')
    prismaMock.user.count.mockResolvedValue(1)

    const response = await remove('someone@ed.ac.uk')

    expect(response.status).toBe(200)
    expect(prismaMock.user.delete).toHaveBeenCalledWith({ where: { id: 'user-1' } })
  })

  it('serialises administrator removals with a transaction-scoped advisory lock', async () => {
    signedInAs('ADMIN')
    prismaMock.user.count.mockResolvedValue(1)

    await remove('someone@ed.ac.uk')

    expect(prismaMock.$executeRaw).toHaveBeenCalledTimes(1)
    const [sql] = prismaMock.$executeRaw.mock.calls[0] as [TemplateStringsArray]
    expect(sql.join('?')).toContain('pg_advisory_xact_lock')
  })

  it.each(['READER', 'WRITER', 'EDITOR', 'GROWTH'])('lets a %s delete their account without an administrator check', async (role) => {
    signedInAs(role)

    const response = await remove('someone@ed.ac.uk')

    expect(response.status).toBe(200)
    expect(prismaMock.user.count).not.toHaveBeenCalled()
    expect(prismaMock.user.delete).toHaveBeenCalledWith({ where: { id: 'user-1' } })
  })

  it('still requires the email confirmation to match, case-insensitively', async () => {
    signedInAs('READER')

    expect((await remove('other@ed.ac.uk')).status).toBe(400)
    expect((await remove('')).status).toBe(400)
    expect(prismaMock.user.delete).not.toHaveBeenCalled()

    expect((await remove('SOMEONE@ed.ac.uk')).status).toBe(200)
  })
})
