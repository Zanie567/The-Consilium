'use client'

import { useState, useEffect } from 'react'
import { Menu, X } from 'lucide-react'
import { usePathname } from 'next/navigation'
import { EditorialSidebar } from './EditorialSidebar'

interface User {
  name?: string | null
  email?: string | null
  image?: string | null
  role: string
}

export function EditorialSidebarWrapper({ user, trashCount = 0 }: { user: User; trashCount?: number }) {
  const [mobileOpen, setMobileOpen] = useState(false)
  const pathname = usePathname()

  // Close sidebar on route change
  useEffect(() => {
    setMobileOpen(false)
  }, [pathname])

  // Prevent body scroll when mobile overlay is open
  useEffect(() => {
    document.body.style.overflow = mobileOpen ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [mobileOpen])

  return (
    <>
      {/* Phones: a menu button opens the navigation as a drawer. */}
      <button
        className="md:hidden fixed left-3 z-[80] w-10 h-10 flex items-center justify-center bg-paper border border-rule text-ink hover:border-ink"
        style={{ top: 'calc(0.75rem + var(--testing-banner-height, 0px))' }}
        onClick={() => setMobileOpen((o) => !o)}
        aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
        aria-expanded={mobileOpen}
      >
        {mobileOpen ? <X size={18} aria-hidden /> : <Menu size={18} aria-hidden />}
      </button>

      {/* Backdrop behind the open drawer. */}
      {mobileOpen && (
        <div className="md:hidden fixed inset-0 z-[70] bg-navy-dark/40" onClick={() => setMobileOpen(false)} aria-hidden />
      )}

      {/* From tablet width up the sidebar is always there; on phones it is the drawer. */}
      <div
        className={[
          'fixed top-[var(--testing-banner-height,0px)] bottom-0 left-0 z-[75] flex',
          'md:relative md:inset-auto md:z-auto md:shrink-0',
          mobileOpen ? 'flex' : 'hidden md:flex',
        ].join(' ')}
      >
        <EditorialSidebar
          user={user}
          trashCount={trashCount}
          onNavClick={() => setMobileOpen(false)}
        />
      </div>
    </>
  )
}
