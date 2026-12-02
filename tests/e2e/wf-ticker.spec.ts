import { test, expect, devices, type Browser, type BrowserContextOptions, type Page } from '@playwright/test'

/**
 * The homepage's economic data strip: the live readings, still and readable, never wider than the page.
 *
 * Until the editorial redesign this was a scrolling marquee (docs/design-review/DIRECTION.md: motion
 * only when something changes state; a marquee keyboard and touch readers could not pause fails
 * WCAG 2.2.2). The ticker's two API routes are mocked with fixed, fresh readings, so nothing depends
 * on a live market provider.
 *
 * Runs in the wf-chromium and wf-webkit projects; phone tests emulate the device in their own
 * context and run only in the matching engine (iPhone → WebKit, Pixel → Chromium).
 */
const QUOTES = [
  { label: 'FTSE 100', kind: 'index', value: 8123.4, changePercent: 0.37 },
  { label: 'S&P 500', kind: 'index', value: 5604.2, changePercent: -0.42 },
  { label: 'GBP/USD', kind: 'fx', value: 1.27121, changePercent: 0.1 },
]
const OBSERVATION = { label: 'FEDERAL RESERVE', value: 4.33, previousValue: 4.33, unit: '%' }
const EXPECTED_ITEMS = ['FTSE 100 8,123 ▲up 0.37%', 'S&P 500 5,604 ▼down 0.42%', 'GBP/USD 1.2712 ▲up', 'FEDERAL RESERVE 4.33% ▶unchanged']

const phone = (name: 'iPhone 14' | 'Pixel 7'): BrowserContextOptions => {
  const { defaultBrowserType: _engine, ...options } = devices[name]
  void _engine
  return options
}
const IPHONE = { device: phone('iPhone 14'), engine: 'webkit' }
const PIXEL = { device: phone('Pixel 7'), engine: 'chromium' }

const strip = (page: Page) => page.getByRole('region', { name: 'Economic data ticker' })

async function openHome(browser: Browser, options: BrowserContextOptions, dataDelayMs = 0) {
  const ctx = await browser.newContext({ reducedMotion: 'no-preference', ...options })
  const now = new Date()
  const asOf = now.toISOString()
  const observationDate = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
  const delayed = (json: unknown) => async (route: import('@playwright/test').Route) => {
    if (dataDelayMs) await new Promise((resolve) => setTimeout(resolve, dataDelayMs))
    await route.fulfill({ json })
  }
  await ctx.route('**/api/ticker/markets', delayed({ quotes: QUOTES.map((quote) => ({ ...quote, asOf })) }))
  await ctx.route('**/api/ticker/macro', delayed({ observations: [{ ...OBSERVATION, observationDate }] }))
  const page = await ctx.newPage()
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  return { ctx, page }
}

/** Only the mocked readings, in order, each exactly once, with the direction in words. */
async function expectOnlyApiData(page: Page) {
  const items = strip(page).getByRole('listitem')
  await expect(items).toHaveCount(EXPECTED_ITEMS.length)
  const shown = await items.evaluateAll((els) => els.map((el) => (el.textContent ?? '').replace(/\s+/g, ' ').trim()))
  expect(shown).toEqual(EXPECTED_ITEMS)
}

/**
 * What makes the page wider than the screen: empty when nothing does. On a failure it names the
 * outermost wide elements and any positioned element past the edge (an absolutely positioned
 * element escapes an overflow box that is not its containing block).
 */
const pageOverflow = (page: Page) =>
  page.evaluate(() => {
    const width = window.innerWidth
    if (document.documentElement.scrollWidth <= width) return []
    const right = (el: Element) => Math.round(el.getBoundingClientRect().right)
    const name = (el: Element) => `${el.tagName.toLowerCase()}.${[...el.classList].slice(0, 5).join('.')}`
    const wide = [...document.querySelectorAll('body *')].filter((el) =>
      right(el) > width && ((el.parentElement && right(el.parentElement) <= width) || getComputedStyle(el).position !== 'static'))
    return [
      `page is ${document.documentElement.scrollWidth}px wide at ${width}px`,
      ...wide.slice(0, 8).map((el) => `${name(el)} (${getComputedStyle(el).position}) right=${right(el)}`),
    ]
  })

for (const { name, target } of [
  { name: 'iPhone (mobile WebKit)', target: IPHONE },
  { name: 'Pixel (mobile Chromium)', target: PIXEL },
]) {
  test.describe(name, () => {
    test.beforeEach(({ browserName }) => test.skip(browserName !== target.engine, `${name} runs in ${target.engine}`))

    for (const width of [375, 390]) {
      test(`the strip scrolls sideways by hand, with no page overflow, at ${width}px`, async ({ browser }) => {
        const { ctx, page } = await openHome(browser, { ...target.device, viewport: { width, height: 800 } })
        await expectOnlyApiData(page)
        expect(await pageOverflow(page)).toEqual([])
        const box = (await strip(page).boundingBox())!
        expect(Math.round(box.x + box.width)).toBeLessThanOrEqual(width)
        const scroller = strip(page).locator('[data-ticker-scroller]')
        const overflows = await scroller.evaluate((el) => el.scrollWidth > el.clientWidth)
        if (overflows) expect(await scroller.evaluate((el) => { el.scrollLeft = 120; return el.scrollLeft })).toBeGreaterThan(0)
        await ctx.close()
      })
    }

    // The strip could only get in the way of touch scrolling by restricting touch-action.
    test('the strip leaves touch scrolling to the browser', async ({ browser }) => {
      const { ctx, page } = await openHome(browser, target.device)
      await expectOnlyApiData(page)
      const restricted = await strip(page).evaluate((root) =>
        [root, ...root.querySelectorAll('*')].map((el) => getComputedStyle(el).touchAction).filter((value) => value !== 'auto'))
      expect(restricted).toEqual([])
      await ctx.close()
    })
  })
}
