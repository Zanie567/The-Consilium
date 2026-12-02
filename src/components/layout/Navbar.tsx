'use client'

import Link from 'next/link'
import { useState, useEffect, useRef } from 'react'
import { Menu, X, Search, LayoutDashboard, PlusCircle, UserCog } from 'lucide-react'
import { useSession, signOut } from 'next-auth/react'
import { usePathname, useRouter } from 'next/navigation'
import { ThemeToggle } from '@/components/ui/ThemeToggle'
import { usePresence } from '@/hooks/usePresence'
import { isAllowedRole, ARTICLE_MUTATION_ROLES } from '@/lib/rbac'

// The Pot Noodle Index is a separate project with its own entry.
const navLinks = [
  { href: '/', label: 'Home' },
  { href: '/category/news', label: 'News' },
  { href: '/category/opinion', label: 'Opinion' },
  { href: '/category/analysis', label: 'Analysis' },
  { href: '/category/interviews', label: 'Interviews' },
  { href: '/opinion-debate', label: 'Debate' },
  { href: '/pot-noodle-index', label: 'Pot Noodle Index' },
  { href: '/about', label: 'About' },
]

const INLINE_SIGNED_OUT = { show: 'min-[78.75rem]:flex', hide: 'min-[78.75rem]:hidden' }
const INLINE_SIGNED_IN = { show: 'min-[85rem]:flex', hide: 'min-[85rem]:hidden' }

function NavLink({
  href,
  label,
  active,
  onClick,
}: {
  href: string
  label: string
  active: boolean
  onClick?: () => void
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={`relative font-sans text-[0.9375rem] py-1 whitespace-nowrap transition-colors duration-100 ${
        active ? 'text-cream' : 'text-cream/80 hover:text-cream'
      }`}
    >
      {label}
      <span aria-hidden className="nav-underline-bar absolute -bottom-0.5 left-0 right-0 h-0.5 bg-gold" />
    </Link>
  )
}

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const { data: session } = useSession()
  const pathname = usePathname()
  const router = useRouter()
  const search = usePresence(searchOpen, 180)
  const drawer = usePresence(mobileOpen, 420)
  const mobileMenuRef = useRef<HTMLDivElement>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)

  // Close mobile menu on route change
  useEffect(() => { setMobileOpen(false); setSearchOpen(false) }, [pathname])

  // Focus search input when opened
  useEffect(() => {
    if (searchOpen) setTimeout(() => searchInputRef.current?.focus(), 50)
  }, [searchOpen])

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    if (searchQuery.trim()) {
      router.push(`/search?q=${encodeURIComponent(searchQuery.trim())}`)
      setSearchOpen(false)
      setSearchQuery('')
    }
  }

  // Close on Escape + lock background scroll while the drawer is open
  useEffect(() => {
    if (!mobileOpen) return
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false)
    }
    document.addEventListener('keydown', handler)
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', handler)
      document.body.style.overflow = prevOverflow
    }
  }, [mobileOpen])

  // Editorial portal has its own navigation - don't render the public navbar there
  if (pathname.startsWith('/editorial') || pathname.startsWith('/admin')) return null

  // Inline-bar breakpoint: wider when signed in (see the note on the desktop nav below).
  const bp = session ? INLINE_SIGNED_IN : INLINE_SIGNED_OUT

  const isActive = (href: string) => {
    if (href === '/') return pathname === '/'
    return pathname.startsWith(href)
  }

  return (
    <>
      <header
        style={{ top: 'var(--testing-banner-height, 0px)' }}
        // Solid navy with one gold hairline: the masthead is the brand's single strong use of gold.
        className="on-navy sticky top-0 z-50 bg-navy border-b border-gold/70"
      >
        <div
          className="w-full h-16 pl-3 pr-4 sm:pl-5 sm:pr-6 lg:pl-7 lg:pr-8 flex items-center justify-between"
        >
          {/* Masthead */}
          <Link
            href="/"
            className="font-serif text-gold text-[1.375rem] sm:text-[1.625rem] font-semibold leading-none whitespace-nowrap shrink-0"
          >
            The Consilium
          </Link>

          {/* Desktop nav */}
          {/* When the bar is inline. Eight sections (the Pot Noodle Index has its own entry)
              fit a signed-out bar from 1260px (78.75rem): 1260 rather than 1280 so a 1280px window still gets it after the browser reserves its scrollbar
              (WebKit reports 1274px; Windows Chrome 1263px). A signed-in account adds profile and
              sign-out controls, and staff add two shortcuts: about 1,330px in all, so for them the
              bar goes inline from 1360px (85rem), which still covers 1366px and 1440px laptops.
              Narrower windows use the menu drawer, which carries every link and account action.
              The staff shortcuts show text labels only from 1720px, where they fit. Both class sets
              are written out in full so Tailwind generates them. */}
          <nav className={`hidden ${bp.show} items-center gap-5 2xl:gap-7`} aria-label="Main navigation">
            {navLinks.map((link) => (
              <NavLink
                key={link.href}
                href={link.href}
                label={link.label}
                active={isActive(link.href)}
              />
            ))}
          </nav>

          {/* Desktop right actions */}
          <div className={`hidden ${bp.show} items-center gap-3 shrink-0`}>
            <button
              onClick={() => setSearchOpen((o) => !o)}
              aria-label="Search"
              className="text-cream/80 hover:text-cream transition-colors duration-100 p-1"
            >
              <Search size={18} aria-hidden />
            </button>
            <ThemeToggle />
            {session ? (
              <div className="flex items-center gap-3 pl-3 border-l border-navy-light">
                {isAllowedRole(session.user.role, ARTICLE_MUTATION_ROLES) &&
                  !pathname.startsWith('/editorial') &&
                  !pathname.startsWith('/admin') && (
                  <>
                    {/* Icon-only below 1720px so the bar fits; the accessible names stay
                        "Dashboard" and "New Article" at every width. */}
                    <Link
                      href="/editorial"
                      aria-label="Dashboard"
                      className="flex min-h-6 min-w-6 items-center justify-center gap-1 text-cream/80 text-sm hover:text-cream transition-colors"
                      title="Editorial dashboard"
                    >
                      <LayoutDashboard size={14} aria-hidden className="min-[107.5rem]:hidden" />
                      <span className="hidden min-[107.5rem]:inline">Dashboard</span>
                    </Link>
                    <Link
                      href="/editorial/articles/new"
                      aria-label="New Article"
                      className="flex min-h-6 min-w-6 items-center justify-center gap-1 text-cream/80 text-sm hover:text-cream transition-colors"
                      title="Write a new article"
                    >
                      <PlusCircle size={14} aria-hidden className="min-[107.5rem]:hidden" />
                      <span className="hidden min-[107.5rem]:inline">New Article</span>
                    </Link>
                  </>
                )}
                <Link
                  href="/profile"
                  className="text-cream/80 text-sm hover:text-cream transition-colors"
                >
                  Profile
                </Link>
                <Link
                  href="/profile?tab=settings"
                  aria-label="Edit profile"
                  title="Edit profile"
                  className="flex min-h-6 min-w-6 items-center justify-center text-cream/80 text-sm hover:text-cream transition-colors"
                >
                  {/* Icon-only below 1720px, like the staff shortcuts. */}
                  <UserCog size={14} aria-hidden className="min-[107.5rem]:hidden" />
                  <span className="hidden min-[107.5rem]:inline">Edit profile</span>
                </Link>
                <button
                  onClick={() => signOut()}
                  className="text-cream/80 text-sm hover:text-cream transition-colors"
                >
                  Sign out
                </button>
              </div>
            ) : (
              <Link
                href="/login"
                className="ml-1 text-cream text-sm underline decoration-gold/80 underline-offset-4 hover:decoration-2"
              >
                Sign in
              </Link>
            )}
          </div>

          {/* Mobile/tablet: search + theme + hamburger */}
          <div className={`${bp.hide} flex items-center gap-1`}>
            <button
              onClick={() => setSearchOpen((o) => !o)}
              aria-label="Search"
              className="text-cream/80 hover:text-cream transition-colors w-11 h-11 flex items-center justify-center"
            >
              <Search size={18} aria-hidden />
            </button>
            <ThemeToggle />
            <button
              className="menu-toggle relative text-cream w-11 h-11 flex items-center justify-center"
              onClick={() => setMobileOpen((o) => !o)}
              aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileOpen}
            >
              <span className="menu-icon" data-active={!mobileOpen} aria-hidden><Menu size={22} /></span>
              <span className="menu-icon" data-active={mobileOpen} aria-hidden><X size={22} /></span>
            </button>
          </div>
        </div>
      </header>

      {/* Search overlay */}
      {search.mounted && (
          <div
            data-shown={search.shown ? '' : undefined}
            className="on-navy presence-rise fixed top-16 inset-x-0 z-40 bg-navy border-b border-gold/70 py-4 px-4"
            style={{ top: 'calc(4rem + var(--testing-banner-height, 0px))', '--presence-y': '-8px', '--presence-ms': '180ms' } as React.CSSProperties}
          >
            <form onSubmit={handleSearch} className="max-w-2xl mx-auto flex items-center gap-3">
              <input
                ref={searchInputRef}
                type="search"
                aria-label="Search articles, authors and topics"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search articles, authors, topics…"
                autoComplete="off"
                className="flex-1 bg-transparent text-cream placeholder-cream/60 text-base border-b border-cream/40 focus:border-cream py-1.5 outline-none"
              />
              <button
                type="submit"
                className="text-cream text-sm font-semibold underline decoration-gold/80 underline-offset-4 hover:decoration-2 shrink-0"
              >
                Search
              </button>
              <button
                type="button"
                aria-label="Close search"
                onClick={() => setSearchOpen(false)}
                className="text-cream/80 hover:text-cream transition-colors"
              >
                <X size={18} aria-hidden />
              </button>
            </form>
          </div>
      )}

      {/* Mobile menu - right-side drawer with backdrop */}
      {drawer.mounted && (
          <>
            {/* Backdrop */}
            <div
              data-shown={drawer.shown ? '' : undefined}
              className={`presence-fade ${bp.hide} fixed inset-0 z-[94] bg-navy/60`}
              aria-hidden
              onClick={() => setMobileOpen(false)}
            />

            {/* Drawer panel */}
            <div
              ref={mobileMenuRef}
              data-shown={drawer.shown ? '' : undefined}
              className={`on-navy presence-drawer ${bp.hide} fixed top-0 right-0 bottom-0 w-72 z-[95] bg-navy border-l border-gold/40 overflow-y-auto flex flex-col`}
              style={{ top: 'var(--testing-banner-height, 0px)' }}
            >
              {/* Drawer header */}
              <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
                <span className="font-serif text-gold text-lg font-semibold">
                  The Consilium
                </span>
                <button
                  onClick={() => setMobileOpen(false)}
                  aria-label="Close menu"
                  className="text-cream/80 hover:text-cream transition-colors p-1"
                >
                  <X size={18} aria-hidden />
                </button>
              </div>

              {/* Nav links */}
              <nav className="flex-1 px-5 py-4 flex flex-col gap-0.5" aria-label="Mobile navigation">
                {navLinks.map((link) => (
                  <div key={link.href}>
                    <Link
                      href={link.href}
                      onClick={() => setMobileOpen(false)}
                      aria-current={isActive(link.href) ? 'page' : undefined}
                      className={`block py-3 text-[1.0625rem] border-b border-white/10 ${
                        isActive(link.href) ? 'text-cream font-semibold' : 'text-cream/80 hover:text-cream'
                      }`}
                    >
                      {link.label}
                    </Link>
                  </div>
                ))}
              </nav>

              {/* Auth footer */}
              <div className="px-5 py-4 border-t border-white/10 flex flex-col gap-3">
                {session && isAllowedRole(session.user.role, ARTICLE_MUTATION_ROLES) && (
                  <div className="flex items-center gap-4 pb-3 border-b border-white/10">
                    <Link
                      href="/editorial"
                      onClick={() => setMobileOpen(false)}
                      className="flex items-center gap-1.5 text-cream/80 text-sm hover:text-cream transition-colors"
                    >
                      
                      <span>Dashboard</span>
                    </Link>
                    <Link
                      href="/editorial/articles/new"
                      onClick={() => setMobileOpen(false)}
                      className="flex items-center gap-1.5 text-cream/80 text-sm hover:text-cream transition-colors"
                    >
                      
                      <span>New Article</span>
                    </Link>
                  </div>
                )}
                <div className="flex items-center gap-4">
                {session ? (
                  <>
                    <Link
                      href="/profile"
                      onClick={() => setMobileOpen(false)}
                      className="text-cream/80 text-sm hover:text-cream transition-colors"
                    >
                      Profile
                    </Link>
                    <Link
                      href="/profile?tab=settings"
                      onClick={() => setMobileOpen(false)}
                      className="text-cream/80 text-sm hover:text-cream transition-colors"
                    >
                      Edit profile
                    </Link>
                    <button
                      onClick={() => { signOut(); setMobileOpen(false) }}
                      className="text-cream/80 text-sm hover:text-cream transition-colors"
                    >
                      Sign out
                    </button>
                  </>
                ) : (
                  <Link
                    href="/login"
                    onClick={() => setMobileOpen(false)}
                    className="text-cream text-sm underline decoration-gold/80 underline-offset-4"
                  >
                    Sign in
                  </Link>
                )}
                </div>
              </div>
            </div>
          </>
      )}
    </>
  )
}
