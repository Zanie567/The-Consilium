/**
 * Design-review screenshots: every public route at 1440px and 390px, light and dark.
 *
 * Not part of any normal run. Select it explicitly, with an output folder:
 *   DESIGN_REVIEW_OUT=design-review-output/after npm run test:e2e -- --project=design-review
 *   python3 -I docs/design-review/evidence/make-compare.py      (writes design-review-output/compare.html)
 *
 * It only reads (pages and the seeded test database); it writes nothing but PNGs.
 */
import fs from 'node:fs'
import path from 'node:path'
import { test, type Page } from '@playwright/test'
import { db, closeDb } from './helpers/workflow'

const OUT = process.env.DESIGN_REVIEW_OUT ?? ''
const VIEWPORTS = [
  { name: '1440', width: 1440, height: 900 },
  { name: '390', width: 390, height: 844 },
] as const
const THEMES = ['light', 'dark'] as const

test.skip(!OUT, 'DESIGN_REVIEW_OUT is not set')
test.describe.configure({ mode: 'serial' })
test.setTimeout(1_800_000)

async function routes(): Promise<{ name: string; path: string }[]> {
  const article = await db().article.findFirstOrThrow({
    where: { status: 'PUBLISHED', slug: 'housing-affordability-crisis-policy-responses' },
    select: { slug: true, authorId: true },
  }).catch(() => db().article.findFirstOrThrow({ where: { status: 'PUBLISHED' }, orderBy: { publishedAt: 'desc' }, select: { slug: true, authorId: true } }))
  const author = await db().user.findUniqueOrThrow({ where: { id: article.authorId }, select: { id: true, slug: true } })
  const tag = await db().tag.findFirst({ select: { slug: true } })
  const prediction = await db().predictionEvent.findFirst({ select: { id: true } }).catch(() => null)
  return [
    { name: 'home', path: '/' },
    { name: 'category-news', path: '/category/news' },
    { name: 'category-analysis', path: '/category/analysis' },
    { name: 'article', path: `/articles/${article.slug}` },
    { name: 'author', path: `/author/${author.slug ?? author.id}` },
    { name: 'about', path: '/about' },
    { name: 'team', path: '/team' },
    { name: 'pot-noodle-index', path: '/pot-noodle-index' },
    { name: 'search', path: '/search?q=inflation' },
    { name: 'search-empty', path: '/search' },
    { name: 'archive', path: '/archive' },
    { name: 'opinion-debate', path: '/opinion-debate' },
    ...(tag ? [{ name: 'tag', path: `/tag/${tag.slug}` }] : []),
    { name: 'predictions', path: '/predictions' },
    { name: 'predictions-leaderboard', path: '/predictions/leaderboard' },
    ...(prediction ? [{ name: 'prediction', path: `/predictions/${prediction.id}` }] : []),
    { name: 'contact', path: '/contact' },
    { name: 'corrections', path: '/corrections' },
    { name: 'privacy', path: '/privacy' },
    { name: 'terms', path: '/terms' },
    { name: 'login', path: '/login' },
    { name: 'signup', path: '/signup' },
    { name: 'newsletter-manage', path: '/newsletter/manage' },
    { name: '404', path: '/this-page-does-not-exist' },
  ]
}

/** Scroll the whole page so scroll-triggered reveals have run, then return to the top. */
async function settle(page: Page) {
  await page.evaluate(async () => {
    const step = Math.max(200, Math.floor(window.innerHeight * 0.6))
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
      window.scrollTo(0, y)
      await new Promise((r) => setTimeout(r, 60))
    }
    window.scrollTo(0, 0)
    // A reader who scrolls sees every scroll-revealed block; a full-page capture from the top would
    // otherwise show them still parked at opacity 0 (RevealOnScroll's "pending" state).
    for (const el of document.querySelectorAll('[data-reveal-state="pending"]')) el.removeAttribute('data-reveal-state')
  })
  await page.waitForTimeout(1200)
}

test('capture every public route', async ({ browser }) => {
  fs.mkdirSync(OUT, { recursive: true })
  const list = await routes()
  fs.writeFileSync(path.join(OUT, 'routes.json'), JSON.stringify(list, null, 2))
  for (const vp of VIEWPORTS) {
    for (const theme of THEMES) {
      const ctx = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        deviceScaleFactor: 1,
        colorScheme: theme,
        isMobile: vp.width < 768,
        hasTouch: vp.width < 768,
      })
      await ctx.addInitScript((t) => {
        localStorage.setItem('theme', t)
        localStorage.setItem('consilium_cookie_consent', 'declined')
        localStorage.setItem('consilium_install_dismissed', '1')
      }, theme)
      const page = await ctx.newPage()
      for (const r of list) {
        await page.goto(r.path, { waitUntil: 'networkidle' }).catch(() => page.goto(r.path))
        await page.evaluate(() => document.fonts.ready)
        await settle(page)
        await page.screenshot({ path: path.join(OUT, `${r.name}--${vp.name}--${theme}.png`), fullPage: true, animations: 'disabled' })
      }
      await ctx.close()
    }
  }
  await closeDb()
})
