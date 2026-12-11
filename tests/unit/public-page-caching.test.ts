/**
 * Contract for the public pages served from the CDN (ISR), introduced to cut Vercel Active CPU
 * (docs/operations/vercel-cpu-optimisation-2026-11.md). A cached page is identical for every visitor,
 * so these guards keep anything per-visitor out of it, keep the cache lifetimes consistent, and pin
 * the invalidation and routing the pages depend on.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { unstable_getResponseFromNextConfig } from 'next/experimental/testing/server'
import nextConfig from '../../next.config'
import { matchHas } from 'next/dist/shared/lib/router/utils/prepare-destination'
import { PUBLIC_PAGE_REVALIDATE_SECONDS } from '@/lib/articleQueries'
import { PUBLICATION_LINKEDIN_REVALIDATE_SECONDS } from '@/lib/growthSettings'

const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8')
// Comments explain the rules in plain words ("must not read the session"); check code only.
const code = (path: string) => read(path).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')

const CACHED_ROUTES = [
  'src/app/(home)/home-section/[category]/page.tsx',
  'src/app/articles/[slug]/page.tsx',
  'src/app/category/[slug]/page.tsx',
  'src/app/tag/[slug]/page.tsx',
  'src/app/team/[[...view]]/page.tsx',
  'src/app/archive/[[...view]]/page.tsx',
  'src/app/author/[slug]/page.tsx',
]
// Everything rendered into the cached pages that is not a client component.
const CACHED_SERVER_CODE = [
  ...CACHED_ROUTES,
  'src/components/home/HomeView.tsx',
  'src/components/archive/ArchiveView.tsx',
  'src/components/author/AuthorView.tsx',
  'src/lib/publicPageData.ts',
]

describe('CDN-cached public pages', () => {
  it.each(CACHED_ROUTES)('%s is ISR with the shared lifetime, rendered on demand (never at build time)', (path) => {
    const src = code(path)
    expect(src).toMatch(new RegExp(`export const revalidate = ${PUBLIC_PAGE_REVALIDATE_SECONDS}\\b`))
    expect(src).toMatch(/export function generateStaticParams\(\) \{\s*return \[\]\s*\}/)
    expect(src).not.toMatch(/export const dynamic\b/)
  })

  it.each(CACHED_SERVER_CODE)('%s never reads the session, cookies, headers or searchParams', (path) => {
    const src = code(path)
    for (const forbidden of [/next\/headers/, /getServerSession/, /\bcookies\(/, /\bheaders\(/, /searchParams/, /@\/lib\/auth'/, /connection\(/]) {
      expect(src, `${path} uses ${forbidden}`).not.toMatch(forbidden)
    }
  })

  it('the old per-request homepage route is gone (it would be prerendered at build time)', () => {
    expect(() => read('src/app/(home)/page.tsx')).toThrow()
  })

  it('data caches inside the cached pages live at least as long as the page', () => {
    // One day: editorial changes expire pages at once, so the timer is only a fallback.
    expect(PUBLIC_PAGE_REVALIDATE_SECONDS).toBe(86_400)
    // The footer is in every page; a shorter cache there would shorten every page's lifetime.
    expect(PUBLICATION_LINKEDIN_REVALIDATE_SECONDS).toBeGreaterThanOrEqual(PUBLIC_PAGE_REVALIDATE_SECONDS)
    expect(code('src/lib/glossary/data.ts')).toMatch(/tags: \[GLOSSARY_CACHE_TAG\], revalidate: PUBLIC_PAGE_REVALIDATE_SECONDS \}/)
    expect(code('src/components/archive/ArchiveView.tsx')).toMatch(/revalidate: PUBLIC_PAGE_REVALIDATE_SECONDS/)
    expect(code('src/app/category/[slug]/page.tsx')).toMatch(/revalidate: PUBLIC_PAGE_REVALIDATE_SECONDS, tags: \[ARTICLES_CACHE_TAG\]/)
    expect(code('src/components/home/HomeView.tsx')).toMatch(/PUBLIC_LIST_CACHE = \{ revalidate: PUBLIC_PAGE_REVALIDATE_SECONDS, tags: \[ARTICLES_CACHE_TAG\] \}/)
  })

  it('cached pages never swallow a database failure into cacheable output', () => {
    // A tag outage used to read as "no such tag" and 404. Cached, that would last an hour.
    expect(code('src/app/tag/[slug]/page.tsx')).not.toMatch(/\.catch\(/)
    expect(code('src/components/home/HomeView.tsx')).not.toMatch(/\.catch\(\(\) => (\[\]|null)\)/)
    expect(code('src/components/home/HomeView.tsx')).not.toMatch(/catch \{\s*return null/)
    // An author outage used to read as "no such author" and 404.
    expect(code('src/components/author/AuthorView.tsx')).not.toMatch(/\.catch\(|catch \{/)
    // The archive may show its "couldn't load" notice per request, never in a cached copy.
    expect(code('src/app/archive/[[...view]]/page.tsx')).toMatch(/<ArchiveView[^>]*\bcached\b/)
  })

  it('reader-specific controls get the viewer from the client session, not from the page', () => {
    expect(code('src/components/ui/CommentSection.tsx')).toMatch(/useSession\(\)/)
    expect(code('src/app/articles/[slug]/page.tsx')).toMatch(/<CommentSection articleId=\{article\.id\} \/>/)
    expect(code('src/components/home/HomeView.tsx')).toMatch(/<DebatePanel initialData=\{activeDebate\} personalise \/>/)
    // The anonymous debate view never carries a vote.
    expect(code('src/components/home/HomeView.tsx')).toMatch(/userSide: null/)
  })

  it('every article-visibility change expires the CDN copies, not only the tagged lists', () => {
    const src = code('src/lib/revalidateArticles.ts')
    expect(src).toMatch(/revalidateTag\(ARTICLES_CACHE_TAG, \{ expire: 0 \}\)/)
    expect(src).toMatch(/revalidatePath\('\/', 'layout'\)/)
    // Per-article settings shown on the cached page refresh it themselves.
    expect(code('src/app/api/editorial/articles/[id]/cover-metadata/route.ts')).toMatch(/revalidatePath\(`\/articles\/\$\{auth\.article\.slug\}`\)/)
    expect(code('src/app/api/editorial/articles/[id]/cover-framing/route.ts')).toMatch(/revalidatePath\(`\/articles\/\$\{access\.article\.slug\}`\)/)
    // Bylines (name, photo) on cached pages.
    for (const path of ['src/app/api/profile/account/route.ts', 'src/app/api/team-profile/route.ts']) {
      expect(code(path), path).toMatch(/await revalidateArticleLists\(\)/)
    }
  })
})

describe('homepage routing (next.config.ts rewrites)', () => {
  // Next's unstable_getResponseFromNextConfig drops parameters captured by `has` (Next 16.4.2), so
  // this applies the rewrites the way the real router does (server/lib/router-utils/resolve-routes.js:
  // matchHas, then its params are merged into the destination). The browser suite covers the live
  // tab navigation.
  async function rewrittenTo(url: string): Promise<string | null> {
    const parsed = new URL(url, 'https://theconsilium.co.uk')
    const query = Object.fromEntries(parsed.searchParams)
    const config = await nextConfig.rewrites!()
    const rules = Array.isArray(config) ? config : config.beforeFiles ?? []
    for (const rule of rules) {
      const pattern = new RegExp(`^${rule.source.replace(/:(\w+)/g, '(?<$1>[^/]+)')}$`)
      const path = pattern.exec(parsed.pathname)
      if (!path) continue
      const params = matchHas({ headers: {} } as never, query, rule.has, rule.missing)
      if (!params) continue
      const all: Record<string, unknown> = { ...path.groups, ...params }
      return rule.destination.replace(/:(\w+)/g, (_, key: string) => encodeURIComponent(String(all[key])))
    }
    return null
  }

  it.each([
    ['/', '/home-section/_'],
    ['/?category=', '/home-section/_'],
    ['/?category=news', '/home-section/news'],
    ['/?category=opinion&utm_source=x', '/home-section/opinion'],
  ])('%s is rendered by %s', async (url, target) => {
    expect(await rewrittenTo(url)).toBe(target)
  })

  it('leaves every other address alone', async () => {
    for (const url of ['/articles/x', '/category/news', '/about', '/team']) {
      expect(await rewrittenTo(url), url).toBeNull()
    }
    // Next's own matcher agrees for paths it can evaluate (no captured parameter involved).
    for (const url of ['/articles/x', '/about']) {
      const res = await unstable_getResponseFromNextConfig({ url: `https://theconsilium.co.uk${url}`, nextConfig })
      expect(res.headers.get('x-middleware-rewrite'), url).toBeNull()
    }
  })

  it.each([
    ['/archive?q=inflation', '/archive/filtered'],
    ['/archive?category=news', '/archive/filtered'],
    ['/archive?page=2', '/archive/filtered'],
    ['/archive?tag=trade&tag=tax', '/archive/filtered'],
    ['/author/jane?category=news', '/author/jane/filtered'],
  ])('%s is rendered per request by %s', async (url, target) => {
    expect(await rewrittenTo(url)).toBe(target)
  })

  it.each(['/archive', '/archive?q=', '/archive?utm_source=x', '/author/jane', '/author/jane?utm_source=x'])(
    '%s is served by the cached page',
    async (url) => {
      expect(await rewrittenTo(url)).toBeNull()
    },
  )

  it('the "All" view segment can never be a category slug', () => {
    expect(code('src/components/home/HomeView.tsx')).toMatch(/export const ALL_VIEW_SEGMENT = '_'/)
    expect(code('src/app/(home)/home-section/[category]/page.tsx')).toMatch(/category === ALL_VIEW_SEGMENT \? undefined/)
  })
})

describe('testing workspace', () => {
  it('testing-mode builds render the cached routes per request through their twins', async () => {
    const previous = process.env.TESTING_MODE_ENABLED
    process.env.TESTING_MODE_ENABLED = '1'
    try {
      const config = await nextConfig.rewrites!()
      const rules = Array.isArray(config) ? config : config.beforeFiles ?? []
      expect(rules.map((r) => [r.source, r.destination])).toEqual([
        ['/', '/testing-dynamic/home-section/:category'],
        ['/', '/testing-dynamic/home-section/_'],
        ['/archive', '/testing-dynamic/archive/filtered'],
        ['/archive', '/testing-dynamic/archive/filtered'],
        ['/archive', '/testing-dynamic/archive/filtered'],
        ['/archive', '/testing-dynamic/archive/filtered'],
        ['/author/:slug', '/testing-dynamic/author/:slug/filtered'],
        ['/articles/:slug', '/testing-dynamic/articles/:slug'],
        ['/category/:slug', '/testing-dynamic/category/:slug'],
        ['/tag/:slug', '/testing-dynamic/tag/:slug'],
        ['/team', '/testing-dynamic/team'],
        ['/archive', '/testing-dynamic/archive'],
        ['/author/:slug', '/testing-dynamic/author/:slug'],
      ])
    } finally {
      if (previous === undefined) delete process.env.TESTING_MODE_ENABLED
      else process.env.TESTING_MODE_ENABLED = previous
    }
    // Production builds never route there.
    const config = await nextConfig.rewrites!()
    const rules = Array.isArray(config) ? config : config.beforeFiles ?? []
    expect(rules.every((r) => !r.destination.startsWith('/testing-dynamic'))).toBe(true)
  })

  it('a filtered view and its unfiltered page are different routes in testing mode too', async () => {
    // Both of them rewriting to ONE route made Next's client router keep the old page when a filter
    // was clicked (the rewritten query is empty, so the page segment looked unchanged). The real
    // site never had this; the browser suite (wf-public-controls) caught it in testing mode.
    const previous = process.env.TESTING_MODE_ENABLED
    process.env.TESTING_MODE_ENABLED = '1'
    try {
      const config = await nextConfig.rewrites!()
      const rules = Array.isArray(config) ? config : config.beforeFiles ?? []
      const route = (path: string, query: Record<string, string>) => {
        for (const rule of rules) {
          const match = new RegExp(`^${rule.source.replace(/:(\w+)/g, '(?<$1>[^/]+)')}$`).exec(path)
          if (!match) continue
          const params = matchHas({ headers: {} } as never, query, rule.has, rule.missing)
          if (!params) continue
          const all: Record<string, unknown> = { ...match.groups, ...params }
          return rule.destination.replace(/:(\w+)/g, (_, key: string) => String(all[key]))
        }
        return null
      }
      for (const [path, query] of [
        ['/archive', { q: 'x' }], ['/archive', { category: 'news' }], ['/archive', { page: '2' }], ['/archive', { tag: 'trade' }],
        ['/author/jane', { category: 'news' }],
      ] as const) {
        const filtered = route(path, query)
        const plain = route(path, {})
        expect(filtered, `${path} ${JSON.stringify(query)}`).not.toBeNull()
        expect(plain, path).not.toBeNull()
        expect(filtered, `${path} must not share a route with its filtered view`).not.toBe(plain)
      }
    } finally {
      if (previous === undefined) delete process.env.TESTING_MODE_ENABLED
      else process.env.TESTING_MODE_ENABLED = previous
    }
  })

  it('the twins are per request, re-export the production page code, and 404 outside testing mode', () => {
    const layout = code('src/app/testing-dynamic/layout.tsx')
    expect(layout).toMatch(/export const dynamic = 'force-dynamic'/)
    expect(layout).toMatch(/if \(process\.env\.TESTING_MODE_ENABLED !== '1'\) notFound\(\)/)
    expect(code('src/app/testing-dynamic/articles/[slug]/page.tsx').trim()).toBe("export { default, generateMetadata } from '@/app/articles/[slug]/page'")
    expect(code('src/app/testing-dynamic/category/[slug]/page.tsx').trim()).toBe("export { default, generateMetadata } from '@/app/category/[slug]/page'")
    expect(code('src/app/testing-dynamic/tag/[slug]/page.tsx').trim()).toBe("export { default, generateMetadata } from '@/app/tag/[slug]/page'")
    expect(code('src/app/testing-dynamic/team/page.tsx').trim()).toBe("export { default, metadata } from '@/app/team/[[...view]]/page'")
    // These two re-export the per-request pages, which handle the filtered and unfiltered views alike.
    expect(code('src/app/testing-dynamic/archive/page.tsx').trim()).toBe("export { default, metadata } from '@/app/archive/[[...view]]/page'")
    expect(code('src/app/testing-dynamic/archive/filtered/page.tsx').trim()).toBe("export { default, generateMetadata } from '@/app/archive/filtered/page'")
    expect(code('src/app/testing-dynamic/author/[slug]/page.tsx').trim()).toBe("export { default, generateMetadata } from '@/app/author/[slug]/page'")
    expect(code('src/app/testing-dynamic/author/[slug]/filtered/page.tsx').trim()).toBe("export { default, generateMetadata } from '@/app/author/[slug]/filtered/page'")
    expect(code('src/app/testing-dynamic/home-section/[category]/page.tsx').trim()).toBe("export { default, metadata } from '@/app/(home)/home-section/[category]/page'")
  })

  it('the root layout repeats the workspace gate for pages the proxy no longer sees', () => {
    expect(code('src/app/layout.tsx')).toMatch(/if \(testWorkspace\) await \(await import\('@\/lib\/testingMode'\)\)\.requireTestingWorkspace\(\)/)
  })
})
