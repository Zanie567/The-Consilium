/**
 * The portal navigation, as data. One definition drives the sidebar for every role, so what a
 * writer, editor, growth member or administrator sees is decided here and can be unit-tested
 * without rendering anything.
 *
 * Hiding a link is NOT access control: every page and API behind these links re-checks the role
 * on the server. This module only decides what is worth offering.
 *
 * Groups, in order:
 *   (Overview)            Dashboard, Team Profile (own profile, for roles that have one)
 *   Content               articles, drafts, series, scheduling, tags (tag managers), trash, debates
 *   Review                review queue, comments                             editors and admins
 *   People & Audience     Team Members, Users, Subscribers, Newsletter       admins (subscribers, newsletter: editors too)
 *   Insights              analytics, readers, predictions, glossary, leaderboard
 *   Administration        Login Attempts, Data Management                    admins
 *   Testing               role testing, kept apart from everyday administration (admins)
 */
import {
  CALENDAR_ACCESS_ROLES,
  GLOSSARY_MANAGE_ROLES,
  PREDICTIONS_MANAGE_ROLES,
  TAG_MANAGE_ROLES,
  isAllowedRole,
} from '@/lib/rbac'
import { TEAM_PROFILE_ROLES } from '@/lib/teamProfiles'

export interface NavItemSpec {
  href: string
  label: string
  /** Active only on exactly this path (not on sub-paths). */
  exact?: boolean
  badge?: number
}

export interface NavGroupSpec {
  id: 'overview' | 'content' | 'review' | 'people' | 'insights' | 'administration' | 'testing' | 'growth'
  label?: string
  items: NavItemSpec[]
}

export interface NavInput {
  role: string
  /** Number of trashed articles, shown as a badge on Trash. */
  trashCount?: number
}

export function buildNav({ role, trashCount = 0 }: NavInput): NavGroupSpec[] {
  const isAdmin = role === 'ADMIN'
  const isEditor = role === 'ADMIN' || role === 'EDITOR'
  const canEditOwnProfile = isAllowedRole(role, TEAM_PROFILE_ROLES)

  if (role === 'GROWTH') {
    return [
      {
        id: 'growth',
        label: 'Growth',
        items: [
          { href: '/editorial', label: 'Dashboard', exact: true },
          { href: '/editorial/analytics', label: 'Analytics' },
          { href: '/editorial/growth/subscribers', label: 'Subscribers', exact: true },
          { href: '/editorial/newsletter', label: 'Newsletter' },
          { href: '/editorial/growth/engagement', label: 'Engagement', exact: true },
          { href: '/editorial/team-profile', label: 'Team Profile', exact: true },
        ],
      },
    ]
  }

  const groups: NavGroupSpec[] = [
    {
      id: 'overview',
      items: [
        { href: '/editorial', label: 'Dashboard', exact: true },
        ...(canEditOwnProfile ? [{ href: '/editorial/team-profile', label: 'Team Profile', exact: true }] : []),
      ],
    },
    {
      id: 'content',
      label: 'Content',
      items: [
        { href: '/editorial/recovery', label: 'Local draft recovery' },
        { href: '/editorial/articles', label: role === 'WRITER' ? 'My Articles' : 'All Articles' },
        { href: '/editorial/articles?mine=true&status=DRAFT', label: 'My Drafts', exact: true },
        { href: '/editorial/articles/new', label: 'New Article', exact: true },
        ...(isEditor
          ? [
              { href: '/editorial/debates', label: 'Debates' },
              { href: '/editorial/series', label: 'Article Series' },
              { href: '/editorial/scheduled', label: 'Scheduled' },
            ]
          : []),
        ...(isAllowedRole(role, CALENDAR_ACCESS_ROLES) ? [{ href: '/editorial/calendar', label: 'Calendar' }] : []),
        ...(isAllowedRole(role, TAG_MANAGE_ROLES) ? [{ href: '/editorial/tags', label: 'Tags' }] : []),
        ...(isEditor
          ? [{ href: '/editorial/trash', label: 'Trash', exact: true, ...(trashCount > 0 ? { badge: trashCount } : {}) }]
          : []),
      ],
    },
  ]

  if (isEditor) {
    groups.push({
      id: 'review',
      label: 'Review',
      items: [
        { href: '/editorial/review', label: 'Review Queue' },
        { href: '/editorial/comments', label: 'Comments' },
      ],
    })
    groups.push({
      id: 'people',
      label: 'People and audience',
      items: [
        ...(isAdmin
          ? [
              { href: '/editorial/members', label: 'Team Members' },
              { href: '/editorial/users', label: 'Users' },
            ]
          : []),
        { href: '/admin/subscribers', label: 'Subscribers' },
        { href: '/editorial/newsletter', label: 'Newsletter' },
      ],
    })
  }

  const insights: NavItemSpec[] = [
    ...(isAdmin ? [{ href: '/editorial/analytics', label: 'Analytics' }] : []),
    { href: '/editorial/readers', label: 'Your Readers' },
    ...(isAllowedRole(role, PREDICTIONS_MANAGE_ROLES) ? [{ href: '/editorial/predictions', label: 'Predictions' }] : []),
    ...(isAllowedRole(role, GLOSSARY_MANAGE_ROLES) ? [{ href: '/editorial/glossary', label: 'Glossary' }] : []),
    ...(role === 'WRITER' ? [{ href: '/editorial/leaderboard', label: 'Leaderboard', exact: true }] : []),
  ]
  groups.push({ id: 'insights', label: 'Insights', items: insights })

  if (isAdmin) {
    groups.push({
      id: 'administration',
      label: 'Administration',
      items: [
        { href: '/admin/login-attempts', label: 'Login Attempts' },
        { href: '/admin/data', label: 'Data Management' },
      ],
    })
    groups.push({
      id: 'testing',
      label: 'Testing',
      items: [{ href: '/admin/testing', label: 'Testing' }],
    })
  }

  return groups
}

/** Every href offered to a role, flattened. Handy for tests and for "is this link ours?" checks. */
export function navHrefs(input: NavInput): string[] {
  return buildNav(input).flatMap((g) => g.items.map((i) => i.href))
}
