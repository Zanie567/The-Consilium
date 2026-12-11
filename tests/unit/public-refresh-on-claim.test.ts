/** Claiming an invitation can attach an existing public team card to the account, at sign-in. */
import { beforeEach, describe, expect, it, vi } from 'vitest'

const refresh = vi.hoisted(() => vi.fn(async () => true))
vi.mock('@/lib/revalidateArticles', () => ({ revalidateArticleLists: refresh }))
vi.mock('@/lib/prisma', () => ({ prisma: {} }))

import { claimInvitationForUser } from '@/lib/membership'

const client = (result: unknown) => ({ $transaction: async () => result }) as never

beforeEach(() => refresh.mockClear())

describe('claiming an invitation', () => {
  it('expires the cached pages when something was claimed', async () => {
    await claimInvitationForUser('u1', client({ claimed: true, role: 'WRITER' }))
    expect(refresh).toHaveBeenCalledTimes(1)
  })

  it('does nothing on an ordinary sign-in with no invitation waiting', async () => {
    await claimInvitationForUser('u1', client({ claimed: false, reason: 'no-invitation' }))
    expect(refresh).not.toHaveBeenCalled()
  })
})
