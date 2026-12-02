import { getPublicationLinkedIn } from '@/lib/growthSettings'
import { ContactForm } from '@/components/ui/ContactForm'
import type { Metadata } from 'next'
import { canonicalAlternates } from '@/lib/seo'
import { CONTACT_EMAIL, INSTAGRAM_URL } from '@/lib/constants'

export const metadata: Metadata = {
  title: 'Contact',
  description: 'Get in touch with The Consilium editorial team.',
  alternates: canonicalAlternates('/contact'),
}

export default async function ContactPage() {
  const linkedinUrl = await getPublicationLinkedIn()
  return (
    <div className="bg-[var(--bg)]">
      {/* Header */}
      <header className="page-wrap page-head">
        <h1 className="page-title">Contact</h1>
      </header>

      <div className="page-wrap py-10 lg:py-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          {/* Info column */}
          <div className="lg:col-span-4">
            <h2 className="font-serif text-[length:var(--step-2)] font-semibold leading-snug text-ink">
              We&apos;d love to hear from you
            </h2>
            <p className="mt-3 text-ui leading-relaxed text-muted">
              Whether you&apos;re interested in writing for us, have a story tip, or want to
              collaborate with the Edinburgh Economics Society, please reach out.
            </p>

            <dl className="mt-8 divide-y divide-rule border-y border-rule text-ui">
              <div className="py-3">
                <dt className="text-meta text-muted">Email</dt>
                <dd className="mt-0.5">
                  <a href={`mailto:${CONTACT_EMAIL}`} className="text-link">{CONTACT_EMAIL}</a>
                </dd>
              </div>
              <div className="py-3">
                <dt className="text-meta text-muted">Location</dt>
                <dd className="mt-0.5 text-ink">University of Edinburgh, Edinburgh, Scotland</dd>
              </div>
              <div className="py-3">
                <dt className="text-meta text-muted">Elsewhere</dt>
                <dd className="mt-0.5 flex flex-wrap gap-x-4">
                  <a
                    href={INSTAGRAM_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Follow The Consilium on Instagram"
                    className="text-link"
                  >
                    Instagram
                  </a>
                  {linkedinUrl && (
                    <a
                      href={linkedinUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="Connect with The Consilium on LinkedIn"
                      className="text-link"
                    >
                      LinkedIn
                    </a>
                  )}
                </dd>
              </div>
            </dl>
          </div>

          {/* Form column */}
          <div className="lg:col-span-7 lg:col-start-6">
            <ContactForm />
          </div>
        </div>
      </div>
    </div>
  )
}
