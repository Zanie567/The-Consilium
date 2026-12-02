import type { Metadata } from 'next'
import Link from 'next/link'
import { GoogleFormEmbed } from '@/components/ui/GoogleFormEmbed'
import { ShelfLabel } from '@/components/pot-noodle/ShelfLabel'
import { AwaitingResults, PublishedIndex } from '@/components/pot-noodle/IndexResults'
import { ShareIndex } from '@/components/pot-noodle/ShareIndex'
import { canonicalAlternates, pageOpenGraph, pageTwitter } from '@/lib/seo'
import { INSTAGRAM_URL, SITE_URL } from '@/lib/constants'
import { googleFormEmbedUrl, isGoogleFormLink } from '@/lib/googleForms'
import { POT_NOODLE_INDEX as PNI, publishableResults } from '@/lib/potNoodleIndex'
import './pot-noodle.css'

const PATH = '/pot-noodle-index'
const TITLE = 'The Pot Noodle Index'
const DESCRIPTION =
  'How far does a student budget go? The Pot Noodle Index compares what students pay for everyday things in different cities and universities, from the weekly shop to a pint at the student bar. Add your prices and pass the form on.'

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: canonicalAlternates(PATH),
  openGraph: pageOpenGraph(PATH, { title: `${TITLE} | The Consilium`, description: DESCRIPTION }),
  twitter: pageTwitter({ title: TITLE, description: DESCRIPTION }),
}

// Static: everything on the page comes from src/lib/potNoodleIndex.ts, so it is built once and
// served from the CDN. Nothing here reads the database, cookies or the session.

const sectionTitle = 'section-heading text-balance'
const serif = { fontFamily: 'var(--font-serif)' }

const QUESTIONS = [
  { q: 'Where does a student budget go furthest?', a: 'How everyday costs compare between cities, universities and countries.' },
  { q: 'Which costs differ most?', a: 'Which everyday costs vary most from one place to another, and which hardly move at all.' },
  { q: 'How is it changing?', a: 'How those costs move over time, as more responses come in.' },
]

const STEPS = [
  { title: 'Work out what you spend', body: 'Your weekly shop, a pint at the student bar, the everyday costs of student life. A rough average is fine. You do not need to find the receipts.' },
  { title: 'Fill in the form', body: 'It takes about five minutes. Give prices in your local currency, and tell us which currency that is.' },
  { title: 'Pass it on', body: 'Send the form to friends and coursemates, wherever they study. Each response makes the index a little more reliable.' },
]

export default function PotNoodleIndexPage() {
  const results = publishableResults(PNI.results)
  const formUrl = isGoogleFormLink(PNI.form.responderUrl) ? PNI.form.responderUrl : null
  const embedUrl = googleFormEmbedUrl(formUrl)
  const pageUrl = `${SITE_URL.replace(/\/$/, '')}${PATH}`

  return (
    <div className="pni-page bg-[var(--bg)]">
      {/* ── Hero ──────────────────────────────────────────────────────────── */}
      <section aria-labelledby="pni-title" className="on-navy pni-hero relative overflow-clip border-b border-gold/70 bg-navy text-cream">
        <div className="relative mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 px-4 pb-16 pt-12 sm:px-6 sm:pt-16 lg:grid-cols-12 lg:gap-8 lg:px-8 lg:pb-20 lg:pt-20">
          <div className="lg:col-span-7">
            <div>
              <p className="pni-status" data-status={results ? 'published' : PNI.status}>
                <span className="pni-status-dot" aria-hidden />
                {results ? 'Results published' : 'Collecting prices now'}
              </p>
              <h1 id="pni-title" className="mt-4 text-balance font-serif text-[length:var(--step-5)] font-semibold leading-[1.05] text-cream">
                The Pot Noodle Index
              </h1>
              <p className="mt-5 max-w-xl font-serif text-[length:var(--step-1)] leading-snug text-cream/85">
                How far does a student budget go? We are comparing what students pay for everyday things in different
                cities and universities, from the weekly shop to a pint at the student bar. The prices come from you.
              </p>
            </div>
            <div>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <a href="#take-part" className="inline-flex min-h-11 items-center bg-gold px-5 font-sans text-[length:var(--step--1)] font-semibold text-navy hover:bg-gold-light">
                  Add your prices
                </a>
                <a href="#about" className="inline-flex min-h-11 items-center px-1 font-sans text-[length:var(--step--1)] font-semibold text-cream underline decoration-gold/80 underline-offset-4 hover:decoration-2">
                  What we’re measuring
                </a>
              </div>
            </div>
          </div>
          <div className="flex justify-center lg:col-span-5 lg:justify-end">
            <ShelfLabel results={results} />
          </div>
        </div>
      </section>

      {/* ── What the index investigates ───────────────────────────────────── */}
      <section id="about" aria-labelledby="about-title" className="scroll-mt-20 mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:px-8 lg:py-24">
        <div className="grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <h2 id="about-title" className={sectionTitle} style={serif}>A cost-of-living index for students</h2>
            <p className="mt-5 max-w-md leading-relaxed text-[var(--fg-muted)]">
              Economists have long compared prices between places, and over time, by pricing the same everyday things. The
              best known example is <em>The Economist</em>’s Big Mac Index, started in 1986. The Pot Noodle Index applies the
              idea to what students actually spend. It is named after a student staple that needs nothing more than a kettle.
            </p>
          </div>
          <div className="lg:col-span-7">
            <ul className="pni-questions" aria-label="What we want to find out">
              {QUESTIONS.map((item) => (
                <li key={item.q}>
                  <h3 className="text-xl font-bold leading-snug text-[var(--fg)]" style={serif}>{item.q}</h3>
                  <p className="mt-1.5 leading-relaxed text-[var(--fg-muted)]">{item.a}</p>
                </li>
              ))}
            </ul>
            <p className="mt-6 text-sm leading-relaxed text-[var(--fg-muted)]">
              These are the questions the index is meant to answer. How many it can answer depends on how many responses we
              get, and from where.
            </p>
          </div>
        </div>
      </section>

      {/* ── Take part ─────────────────────────────────────────────────────── */}
      <section id="take-part" aria-labelledby="take-part-title" className="scroll-mt-20 border-y border-[var(--border)] bg-[var(--bg-subtle)]">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:px-8 lg:py-24">
          <div>
            <h2 id="take-part-title" className={sectionTitle} style={serif}>Add your prices</h2>
            <p className="mt-4 max-w-2xl leading-relaxed text-[var(--fg-muted)]">
              The Pot Noodle Index is collecting data now and will be updated once we have enough responses. Please fill in the
              form and share it with others.
            </p>
          </div>

          <ol className="pni-steps mt-10 grid gap-8 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title}>
                <span className="pni-step-number" aria-hidden>{i + 1}.</span>
                <h3 className="mt-1 text-[length:var(--step-1)] font-semibold text-[var(--fg)]" style={serif}>
                  <span className="sr-only">Step {i + 1}: </span>{s.title}
                </h3>
                <p className="mt-1.5 text-[0.95rem] leading-relaxed text-[var(--fg-muted)]">{s.body}</p>
              </li>
            ))}
          </ol>

          <div className="mt-12 grid gap-10 lg:grid-cols-12">
            <div className="lg:col-span-8">
              {formUrl ? (
                <GoogleFormEmbed
                  responderUrl={formUrl}
                  embedUrl={embedUrl}
                  title="The Pot Noodle Index submission form (Google Forms)"
                  label="The Pot Noodle Index · Google Forms"
                  intentHash="take-part"
                />
              ) : (
                <div className="pni-form-pending">
                  <p className="text-lg font-semibold text-[var(--fg)]" style={serif}>The form opens here soon</p>
                  <p className="mt-2 max-w-md text-sm leading-relaxed text-[var(--fg-muted)]">
                    We are finishing the form. Check back shortly, or{' '}
                    <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className="font-semibold text-[var(--fg)] underline decoration-[var(--accent)] underline-offset-4 hover:decoration-2">
                      follow The Consilium on Instagram<span className="sr-only"> (opens in a new tab)</span>
                    </a>{' '}
                    to hear when it opens.
                  </p>
                </div>
              )}
            </div>
            <aside className="lg:col-span-4" aria-label="Sharing and privacy">
              <h3 className="text-lg font-bold text-[var(--fg)]" style={serif}>Share the form</h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--fg-muted)]">
                The more places the responses come from, the more places the index can compare.
              </p>
              <div className="mt-4">
                <ShareIndex url={pageUrl} title={TITLE} text="How far does a student budget go? Add your prices to The Consilium’s Pot Noodle Index." />
              </div>
              <div className="mt-8 border-t border-[var(--border-strong)] pt-5 text-sm leading-relaxed text-[var(--fg-muted)]">
                <p>
                  Google Forms collects the responses and confirms each one inside the form. The form asks for your name and
                  email address. Please leave out anything personal it does not ask for.
                </p>
                <p className="mt-3">
                  How we handle your data is set out in our <Link href="/privacy" className="font-semibold text-[var(--fg)] underline decoration-[var(--accent)] underline-offset-4 hover:decoration-2">Privacy Policy</Link>.
                </p>
              </div>
            </aside>
          </div>
        </div>
      </section>

      {/* ── Results ───────────────────────────────────────────────────────── */}
      <section id="results" aria-labelledby="results-title" className="scroll-mt-20 mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:px-8 lg:py-24">
        <div className="grid items-start gap-12 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <h2 id="results-title" className={sectionTitle} style={serif}>The index</h2>
            <p className="mt-5 max-w-md leading-relaxed text-[var(--fg-muted)]">
              {results
                ? 'The latest verified figures, with the dates they cover and the method behind them.'
                : 'No figures yet. The index will appear here, and in The Consilium’s newsletter, once there are enough responses for the numbers to mean something.'}
            </p>
          </div>
          <div className="lg:col-span-7">{results ? <PublishedIndex results={results} /> : <AwaitingResults />}</div>
        </div>
      </section>

      {/* ── Method and updates ────────────────────────────────────────────── */}
      <section id="methodology" aria-labelledby="method-title" className="scroll-mt-20 border-t border-[var(--border)] bg-[var(--bg-subtle)]">
        <div className="mx-auto grid max-w-6xl gap-12 px-4 py-20 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-24">
          <div className="lg:col-span-5">
            <h2 id="method-title" className={sectionTitle} style={serif}>Method and updates</h2>
          </div>
          <div className="grid gap-10 sm:grid-cols-2 lg:col-span-7">
            <div>
              <h3 className="text-lg font-bold text-[var(--fg)]" style={serif}>The method</h3>
              {results ? (
                <ul className="pni-ticks mt-3 space-y-2 text-[0.95rem] text-[var(--fg-muted)]">
                  {results.methodology.map((line) => <li key={line}>{line}</li>)}
                </ul>
              ) : (
                <>
                  <p className="mt-3 text-[0.95rem] leading-relaxed text-[var(--fg-muted)]">
                    The full method will be published with the first results. It will set out:
                  </p>
                  <ul className="pni-ticks mt-3 space-y-2 text-[0.95rem] text-[var(--fg-muted)]">
                    <li>how responses are checked before they count</li>
                    <li>how prices given in different currencies are made comparable</li>
                    <li>how many responses a city or university needs before it is shown</li>
                    <li>how the index value is calculated</li>
                  </ul>
                </>
              )}
            </div>
            <div>
              <h3 className="text-lg font-bold text-[var(--fg)]" style={serif}>Updates</h3>
              <p className="mt-3 text-[0.95rem] leading-relaxed text-[var(--fg-muted)]">
                Each update will say when the data were collected and when this page last changed. Until then, this page shows
                no numbers.
              </p>
              <p className="mt-4 text-[0.95rem] leading-relaxed text-[var(--fg-muted)]">
                Questions or a correction?{' '}
                <Link href="/contact" className="font-semibold text-[var(--fg)] underline decoration-[var(--accent)] underline-offset-4 hover:decoration-2">Contact us</Link>.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
