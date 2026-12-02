import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { TEAM_PROFILE_ROLES, assessProfile } from '@/lib/teamProfiles'

/**
 * Dashboard prompt for a team member whose Meet the Team card still needs something
 * only they can supply (name, photo, description). Renders nothing once those are
 * done, for readers, and if the lookup fails. Completing the card is optional.
 */
export async function TeamProfileNudge({ userId }: { userId: string }) {
  const account = await prisma.user
    .findUnique({
      where: { id: userId },
      select: {
        name: true,
        role: true,
        teamProfile: { select: { name: true, bio: true, image: true, role: true, isActive: true } },
      },
    })
    .catch(() => null)
  if (!account || !(TEAM_PROFILE_ROLES as readonly string[]).includes(account.role)) return null

  const card = account.teamProfile
  const assessment = assessProfile({
    name: card?.name || account.name,
    bio: card?.bio,
    image: card?.image,
    position: card?.role,
    visible: card?.isActive ?? false,
  })
  if (assessment.missingFromMember.length === 0) return null

  return (
    <div className="portal-note portal-section flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
      <p>
        <span className="font-semibold">Complete your team profile.</span>{' '}
        <span className="text-muted">
          Add your photo and a short description for the Our Team page. It&apos;s optional, and takes a minute.
        </span>
      </p>
      <Link href="/editorial/team-profile" className="portal-link shrink-0">
        Complete profile
      </Link>
    </div>
  )
}
