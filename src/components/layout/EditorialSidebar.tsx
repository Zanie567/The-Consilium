'use client'

import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import { signOut } from 'next-auth/react'
import { ThemeToggle } from '@/components/ui/ThemeToggle'
import { buildNav } from '@/lib/adminNav'

interface User {
  name?: string | null
  email?: string | null
  image?: string | null
  role: string
}

export function EditorialSidebar({
  user,
  trashCount = 0,
  onNavClick,
}: {
  user: User
  trashCount?: number
  onNavClick?: () => void
}) {
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const isActive = (href: string, exact?: boolean) => {
    const [hrefPath, hrefQuery] = href.split('?')
    if (hrefQuery) {
      if (pathname !== hrefPath) return false
      const hrefParams = new URLSearchParams(hrefQuery)
      for (const [key, val] of hrefParams.entries()) {
        if (searchParams.get(key) !== val) return false
      }
      return true
    }
    if (exact) return pathname === hrefPath
    if (hrefPath === '/editorial/articles') {
      if (searchParams.get('mine') === 'true') return false
      return (
        pathname === '/editorial/articles' ||
        (pathname.startsWith('/editorial/articles/') && pathname !== '/editorial/articles/new')
      )
    }
    return pathname.startsWith(hrefPath) && hrefPath !== '/editorial'
  }

  const groups = buildNav({ role: user.role, trashCount })
  const roleName = user.role.charAt(0) + user.role.slice(1).toLowerCase()

  return (
    <aside
      // h-full, not sticky + h-screen: the shell above is already pinned to
      // the viewport, so the sidebar just fills it. h-screen (100vh) would
      // overflow the 100dvh shell on mobile and clip the sign-out button.
      className="w-[232px] shrink-0 flex flex-col h-full overflow-y-auto overflow-x-hidden bg-wash border-r border-rule"
    >
      {/* Masthead: the publication's name, then what this place is. */}
      <div className="px-5 pt-5 pb-4">
        <Link prefetch={false} href="/" className="block font-serif text-[1.25rem] font-semibold leading-tight text-ink hover:underline decoration-gold underline-offset-4">
          The Consilium
        </Link>
        <p className="text-meta text-muted mt-0.5">Editorial Portal</p>
      </div>

      {/* The nav scrolls on its own so the account block and Sign Out stay pinned below it. */}
      <nav className="flex-1 overflow-y-auto pb-4" aria-label="Editorial navigation">
        {groups.map((group) => {
          if (group.items.length === 0) return null
          return (
            <div key={group.id} data-nav-group={group.id} className={group.label ? 'mt-4' : 'mt-1'}>
              {group.label && (
                <p className="px-5 pb-1 text-meta font-semibold text-faint">{group.label}</p>
              )}
              <ul>
                {group.items.map((item) => {
                  const active = isActive(item.href, item.exact)
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        prefetch={false}
                        onClick={onNavClick}
                        aria-current={active ? 'page' : undefined}
                        className={[
                          'flex items-baseline gap-2 pl-[18px] pr-5 py-[7px] text-ui border-l-2 transition-colors duration-100',
                          active
                            ? 'border-gold text-ink font-semibold'
                            : 'border-transparent text-muted hover:text-ink',
                        ].join(' ')}
                      >
                        <span className="truncate">{item.label}</span>
                        {item.badge !== undefined && (
                          <span className="ml-auto text-meta text-faint tabular-nums" aria-label={`${item.badge} items`}>
                            {item.badge}
                          </span>
                        )}
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </div>
          )
        })}
      </nav>

      {/* The signed-in person, the theme switch and sign out. */}
      <div className="border-t border-rule px-5 py-3 shrink-0">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-meta font-semibold text-ink truncate">{user.name ?? user.email}</p>
            <p className="text-meta text-faint">{roleName}</p>
          </div>
          <ThemeToggle />
        </div>
        <button
          onClick={async () => {
            onNavClick?.()
            await signOut({ callbackUrl: '/editorial/login' })
          }}
          className="mt-2 min-h-[36px] text-meta font-semibold text-muted hover:text-ink underline decoration-rule-strong underline-offset-4 hover:decoration-gold"
        >
          Sign Out
        </button>
      </div>
    </aside>
  )
}
