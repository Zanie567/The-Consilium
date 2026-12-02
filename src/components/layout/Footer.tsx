import { getPublicationLinkedIn } from '@/lib/growthSettings'
import Link from 'next/link'
import { CONTACT_EMAIL, INSTAGRAM_URL, FEEDBACK_FORM_URL } from '@/lib/constants'

function InstagramIcon() {
  return (
    <svg
      aria-hidden
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="0.5" fill="currentColor" />
    </svg>
  )
}

function LinkedInIcon() {
  return (
    <svg
      aria-hidden
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
      <rect x="2" y="9" width="4" height="12" />
      <circle cx="4" cy="4" r="2" />
    </svg>
  )
}

const sectionLinks = [
  { href: '/category/news', label: 'News' },
  { href: '/category/opinion', label: 'Opinion' },
  { href: '/category/analysis', label: 'Analysis' },
  { href: '/category/interviews', label: 'Interviews' },
  { href: '/opinion-debate', label: 'Debate' },
  { href: '/pot-noodle-index', label: 'Pot Noodle Index' },
  { href: '/archive', label: 'Archive' },
]

const orgLinks = [
  { href: '/about', label: 'About Us' },
  { href: '/team', label: 'Our Team' },
  { href: '/contact', label: 'Contact' },
  { href: '/corrections', label: 'Corrections Policy' },
  { href: '/privacy', label: 'Privacy Policy' },
  { href: '/terms', label: 'Terms of Service' },
  { href: '/search', label: 'Search' },
]

export async function Footer() {
  const linkedinUrl = await getPublicationLinkedIn()
  const link = 'text-cream/85 hover:text-cream hover:underline underline-offset-4 decoration-gold/80'
  return (
    <footer className="on-navy bg-navy text-cream border-t border-gold/70">
      <div className="page-wrap py-12 lg:py-16">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <Link href="/" className="font-serif text-gold text-[1.75rem] font-semibold leading-none">
              The Consilium
            </Link>
            <p className="mt-4 max-w-sm text-cream/80 leading-relaxed">
              The student economics publication of the University of Edinburgh Economics Society:
              independent, rigorous and open to all.
            </p>
            <p className="mt-3 font-serif italic text-cream/70">Ratione et Consilio</p>
          </div>

          <nav aria-labelledby="footer-sections" className="md:col-span-3">
            <h2 id="footer-sections" className="text-[length:var(--step--1)] font-semibold text-cream/70">Sections</h2>
            <ul className="mt-3 space-y-2">
              {sectionLinks.map((item) => (
                <li key={item.href}><Link href={item.href} className={link}>{item.label}</Link></li>
              ))}
            </ul>
          </nav>

          <nav aria-labelledby="footer-organisation" className="md:col-span-4">
            <h2 id="footer-organisation" className="text-[length:var(--step--1)] font-semibold text-cream/70">Organisation</h2>
            <ul className="mt-3 space-y-2">
              {orgLinks.map((item) => (
                <li key={item.href}><Link href={item.href} className={link}>{item.label}</Link></li>
              ))}
            </ul>
          </nav>
        </div>

        <div className="mt-12 grid gap-6 border-t border-cream/20 pt-6 md:grid-cols-12">
          <div className="md:col-span-8 space-y-2 text-[length:var(--step--1)] text-cream/80">
            <p>
              <a href={`mailto:${CONTACT_EMAIL}`} className={link}>Email The Consilium</a>{' '}
              at {CONTACT_EMAIL}, or tell us what to improve through the{' '}
              <a href={FEEDBACK_FORM_URL} target="_blank" rel="noopener noreferrer" className={link}>
                feedback form<span className="sr-only"> (opens in a new tab)</span>
              </a>.
            </p>
            <p className="text-cream/70">
              &copy; {new Date().getFullYear()} The Consilium, University of Edinburgh Economics Society. Edinburgh, Scotland.
            </p>
          </div>
          <div className="md:col-span-4 flex items-center gap-4 md:justify-end">
            <a
              href={INSTAGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="text-cream/80 hover:text-cream"
              aria-label="Follow The Consilium on Instagram"
            >
              <InstagramIcon />
            </a>
            {linkedinUrl && (
              <a
                href={linkedinUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-cream/80 hover:text-cream"
                aria-label="Connect with The Consilium on LinkedIn"
              >
                <LinkedInIcon />
              </a>
            )}
          </div>
        </div>
      </div>
    </footer>
  )
}
