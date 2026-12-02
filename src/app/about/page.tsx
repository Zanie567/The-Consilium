import type { Metadata } from 'next'
import { canonicalAlternates } from '@/lib/seo'
import Link from 'next/link'

export const metadata: Metadata = {
  title: 'About',
  description:
    'Learn about The Consilium, the official publication of the University of Edinburgh Economics Society.',
  alternates: canonicalAlternates('/about'),
}

const sections = [
  {
    title: 'News',
    description:
      'Current economic events and policy developments, explained with clarity and depth.',
  },
  {
    title: 'Opinion',
    description:
      'Thoughtful commentary and argument from our writers on economic and political questions.',
  },
  {
    title: 'Analysis',
    description:
      'In-depth analytical pieces examining economic trends, data, and theoretical questions.',
  },
  {
    title: 'Interviews',
    description:
      'Conversations with economists, policymakers, academics, and practitioners.',
  },
]

const values = [
  {
    title: 'Intellectual Rigour',
    desc: 'We hold our work to the standards of academic economics, grounded in evidence and sound argument.',
  },
  {
    title: 'Editorial Independence',
    desc: 'The Consilium operates independently and is not subject to influence from external parties.',
  },
  {
    title: 'Diverse Perspectives',
    desc: 'We welcome a range of views across the political and methodological spectrum of economic thought.',
  },
  {
    title: 'Accessibility',
    desc: 'We strive to make complex economic ideas accessible without sacrificing accuracy or nuance.',
  },
]

export default function AboutPage() {
  return (
    <div className="bg-[var(--bg)]">
      <header className="page-wrap page-head">
        <h1 className="page-title">About</h1>
        <p className="standfirst mt-3 max-w-[40rem]">
          The official publication of the University of Edinburgh Economics Society
        </p>
      </header>

      <div className="page-wrap pt-10 pb-16">
        <div className="max-w-[40rem] space-y-14">
          <section aria-labelledby="mission">
            <h2 id="mission" className="section-heading">Our Mission</h2>
            <div className="mt-4 space-y-4 font-serif text-[length:var(--step-0)] leading-[1.5] text-[var(--fg)]">
              <p>
                The Consilium exists to provide a platform for rigorous economic thought at the
                University of Edinburgh. We believe that economics is not merely an academic
                discipline, but a lens through which to understand the forces that shape our world
                from global financial markets to local policy decisions.
              </p>
              <p>
                Founded by the University of Edinburgh Economics Society, we are committed to
                editorial independence, intellectual honesty, and the highest standards of
                analytical journalism. Our writers are students bringing fresh perspectives to The Consilium.
              </p>
              <p>
                The name <em>Consilium</em> is Latin for &ldquo;council&rdquo; or
                &ldquo;deliberation&rdquo;, and reflects our belief in the power of informed debate.
                We do not seek to impose a single viewpoint, but to illuminate the complexity of
                economic questions and foster thoughtful discourse.
              </p>
            </div>
          </section>

          <section aria-labelledby="publish" className="section-open">
            <h2 id="publish" className="section-heading">What We Publish</h2>
            <dl className="mt-4">
              {sections.map((section) => (
                <div key={section.title} className="grid gap-1 border-t border-[var(--rule)] py-4 first:border-t-0 sm:grid-cols-[10rem_1fr] sm:gap-6">
                  <dt className="font-serif text-[length:var(--step-1)] font-semibold text-[var(--fg)] leading-snug">{section.title}</dt>
                  <dd className="text-[var(--fg-muted)] leading-relaxed">{section.description}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section aria-labelledby="values" className="section-open">
            <h2 id="values" className="section-heading">Our Values</h2>
            <dl className="mt-4">
              {values.map((val) => (
                <div key={val.title} className="grid gap-1 border-t border-[var(--rule)] py-4 first:border-t-0 sm:grid-cols-[10rem_1fr] sm:gap-6">
                  <dt className="font-serif text-[length:var(--step-1)] font-semibold text-[var(--fg)] leading-snug">{val.title}</dt>
                  <dd className="text-[var(--fg-muted)] leading-relaxed">{val.desc}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section aria-labelledby="contribute" className="section-open">
            <h2 id="contribute" className="section-heading">Write for us</h2>
            <p className="mt-3 text-[var(--fg-muted)]">
              Interested in contributing to The Consilium, or want to get in touch?
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
              <Link href="/contact" className="button button--primary">Contact Us</Link>
              <Link href="/team" className="text-link">Meet the Team</Link>
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
